// New versions of the Mac app, from the releases on GitHub. Usually only the changed part is fetched (a few MB), the large
// tools are taken over from the copy that runs. Nothing is replaced before the new copy is complete and checked.
import AppKit
import CryptoKit
import WebKit

struct Stop: LocalizedError { let errorDescription: String?; init(_ t: String) { errorDescription = t } }
struct Release { let version: String, page: URL, small: Asset?, full: Asset? }
struct Asset { let url: URL, size: Int64, sum: String }

/// 0.10.0 is newer than 0.9.2. Anything that is not a plain version is never newer.
func newer(_ a: String, than b: String) -> Bool {
  let n = { (s: String) -> [Int]? in let p = s.split(separator: ".", omittingEmptySubsequences: false).map { Int($0) }; return p.count == 3 && p.allSatisfy { ($0 ?? -1) >= 0 } ? p.map { $0! } : nil }
  guard let x = n(a), let y = n(b) else { return false }; return y.lexicographicallyPrecedes(x)
}

final class Updater: NSObject, WKScriptMessageHandlerWithReply {
  let place = Bundle.main.bundleURL, room = support.appendingPathComponent("update"), files = FileManager.default
  let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "0.0.0"
  var next: URL { room.appendingPathComponent("next/Content Desk.app") }
  var before: URL { room.appendingPathComponent("before/Content Desk.app") }
  var ready: String?, offered: Release?, working = false, share = -1, checked: Date?, problem = "", restart = false
  let button = NSButton(title: "", target: nil, action: nil), bar = NSTitlebarAccessoryViewController(), work = DispatchQueue(label: "update")
  var byItself: Bool { get { !UserDefaults.standard.bool(forKey: "updatesOff") } set { UserDefaults.standard.set(!newValue, forKey: "updatesOff") } }

  /// The list of versions. Another one is only for tests, and only from this Mac.
  let feed: URL = {
    if let s = ProcessInfo.processInfo.environment["CONTENT_DESK_UPDATES"], let u = URL(string: s), u.host == "localhost" { return u }
    return URL(string: "https://api.github.com/repos/sonuprsd291/dbs-content-desk/releases/latest")!
  }()

  func begin(_ w: NSWindow) {
    button.bezelStyle = .rounded; button.controlSize = .small; button.target = self; button.action = #selector(pressed)
    let v = NSView(frame: NSRect(x: 0, y: 0, width: 230, height: 28)); button.frame = NSRect(x: 0, y: 2, width: 222, height: 24); button.autoresizingMask = [.minXMargin]; v.addSubview(button)
    bar.view = v; bar.layoutAttribute = .right; bar.isHidden = true; button.isHidden = bar.isHidden; w.addTitlebarAccessoryViewController(bar)
    let first = Double(ProcessInfo.processInfo.environment["CONTENT_DESK_UPDATES"] == nil ? 20 : 1)
    DispatchQueue.main.asyncAfter(deadline: .now() + first) { self.look() }
    Timer.scheduledTimer(withTimeInterval: 6 * 3600, repeats: true) { _ in self.look() }
  }
  func paint() {
    let t = working && share >= 0 ? "Getting the update, \(share)%" : ready != nil ? "Restart to update to \(ready!)" : offered != nil && !working ? "Version \(offered!.version) is out" : ""
    button.title = t; button.isEnabled = !working; bar.isHidden = t.isEmpty; button.isHidden = bar.isHidden
  }
  @objc func pressed() { if ready != nil { restart = true; NSApp.terminate(nil) } else if let r = offered { ask(r) } }

  // Looking
  @objc func now() { look(asked: true) }
  func look(asked: Bool = false, always: Bool = false, _ done: @escaping () -> Void = {}) {
    if let v = ready { if asked { offerRestart(v) }; return done() }
    if working || (!asked && !always && !byItself) { return done() }
    working = true; problem = ""
    work.async {
      var r: Release?, bad: Error?
      do { r = try self.latest() } catch { bad = error }
      let found = r.flatMap { newer($0.version, than: self.version) ? $0 : nil }
      DispatchQueue.main.async {
        self.checked = bad == nil ? Date() : self.checked; self.problem = bad?.localizedDescription ?? ""
        guard let found else {
          self.working = false; self.offered = nil; self.paint(); done()
          if asked { bad == nil ? self.tell("You have the newest version", "Content Desk \(self.version)") : self.tell("Could not look for a new version", self.problem) }; return
        }
        self.offered = found
        if self.cannot != nil || found.small == nil { self.working = false; self.paint(); done(); if asked { self.ask(found) }; return }
        self.fetch(found, full: false) { ok in done(); if asked { ok ? self.offerRestart(found.version) : self.ask(found) } }
      }
    }
  }
  func latest() throws -> Release {
    let (d, _) = try load(feed); guard let j = try JSONSerialization.jsonObject(with: d) as? [String: Any], let tag = j["tag_name"] as? String else { throw Stop("The list of versions could not be read.") }
    let v = tag.hasPrefix("v") ? String(tag.dropFirst()) : tag, list = j["assets"] as? [[String: Any]] ?? []
    func asset(_ n: String) -> Asset? {
      guard let a = list.first(where: { $0["name"] as? String == n }), let u = (a["browser_download_url"] as? String).flatMap(URL.init), let s = a["size"] as? Int64 ?? (a["size"] as? Int).map(Int64.init), let h = a["digest"] as? String, h.hasPrefix("sha256:"), u.scheme == "https" || u.host == "localhost" else { return nil }
      return Asset(url: u, size: s, sum: String(h.dropFirst(7)))
    }
    return Release(version: v, page: (j["html_url"] as? String).flatMap(URL.init).flatMap { $0.scheme == "https" ? $0 : nil } ?? URL(string: "https://github.com/sonuprsd291/dbs-content-desk/releases/latest")!, small: asset("Content-Desk-\(v)-update.zip"), full: asset("Content-Desk-\(v).dmg"))
  }
  func load(_ u: URL) throws -> (Data, URLResponse) {
    var out: (Data, URLResponse)?, bad: Error?; let s = DispatchSemaphore(value: 0)
    URLSession.shared.dataTask(with: URLRequest(url: u, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 20)) { d, r, e in if let d, let r { out = (d, r) }; bad = e; s.signal() }.resume(); s.wait()
    guard let out else { throw bad ?? Stop("No answer.") }
    if let c = (out.1 as? HTTPURLResponse)?.statusCode, c != 200 { throw Stop("GitHub answered with \(c). Try again later.") }; return out
  }

  /// Why this copy cannot be replaced, if so.
  var cannot: String? {
    let v = { (u: URL) in try? u.resourceValues(forKeys: [.volumeIdentifierKey]).volumeIdentifier as? NSObject }
    if place.path.contains("/AppTranslocation/") || !files.isWritableFile(atPath: place.deletingLastPathComponent().path) || !files.isWritableFile(atPath: place.path) || v(place) != v(support) { return "Drag Content Desk into the Applications folder and open it from there. Then it can update itself." }
    return nil
  }

  // Asking
  func tell(_ t: String, _ m: String = "") { let a = NSAlert(); a.messageText = t; a.informativeText = m; a.runModal() }
  func offerRestart(_ v: String) { if yes("Content Desk \(v) is ready", "It takes a few seconds. If you choose Later, it is put in place when you quit.", "Restart now") { restart = true; NSApp.terminate(nil) } }
  func yes(_ t: String, _ m: String, _ b: String) -> Bool { let a = NSAlert(); a.messageText = t; a.informativeText = m; a.addButton(withTitle: b); a.addButton(withTitle: "Later"); return a.runModal() == .alertFirstButtonReturn }
  func ask(_ r: Release) {
    guard cannot == nil, let f = r.full else { if yes("Content Desk \(r.version) is out", cannot ?? "Download it from its page.", "Open the page") { NSWorkspace.shared.open(r.page) }; return }
    if yes("Content Desk \(r.version) is out", "This one is a large download, \(ByteCountFormatter.string(fromByteCount: f.size, countStyle: .file)). You can go on working meanwhile.", "Download") { working = true; fetch(r, full: true) { ok in if !ok { self.tell("The update did not work", self.problem + "\nNothing was changed.") } } }
  }

  // Fetching. Runs beside the work, and ends with a complete, checked copy or with nothing.
  func fetch(_ r: Release, full: Bool, _ done: @escaping (Bool) -> Void) {
    share = 0; paint()
    work.async {
      var bad: Error?
      do { try self.make(r, full: full) } catch { bad = error; try? self.files.removeItem(at: self.next.deletingLastPathComponent()) }
      for x in ["got", "disk"] { try? self.files.removeItem(at: self.room.appendingPathComponent(x)) }
      DispatchQueue.main.async { self.working = false; self.share = -1; self.problem = bad?.localizedDescription ?? ""; if bad == nil { self.ready = r.version; self.offered = nil }; self.paint(); done(bad == nil) }
    }
  }
  func make(_ r: Release, full: Bool) throws {
    guard let a = full ? r.full : r.small else { throw Stop("The file of this version is missing.") }
    let dir = next.deletingLastPathComponent(), got = room.appendingPathComponent("got")
    try? files.removeItem(at: dir); try files.createDirectory(at: dir, withIntermediateDirectories: true)
    let need = full ? a.size + 2_000_000_000 : a.size * 5 + 200_000_000, free = try room.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey]).volumeAvailableCapacityForImportantUsage ?? need
    if free < need { throw Stop("There is too little free space on this Mac. The update needs \(ByteCountFormatter.string(fromByteCount: need, countStyle: .file)).") }
    try? files.removeItem(at: got); try Fetch(a, got) { p in DispatchQueue.main.async { if self.share != p { self.share = p; self.paint() } } }.run()
    guard try sum(got) == a.sum else { throw Stop("The file did not arrive as it was sent.") }
    if full {
      let disk = room.appendingPathComponent("disk"); try files.createDirectory(at: disk, withIntermediateDirectories: true)
      try run("/usr/bin/hdiutil", "attach", "-quiet", "-nobrowse", "-readonly", "-mountpoint", disk.path, got.path); defer { try? run("/usr/bin/hdiutil", "detach", "-quiet", "-force", disk.path) }
      try run("/usr/bin/ditto", disk.appendingPathComponent("Content Desk.app").path, next.path)
    } else {
      try run("/usr/bin/ditto", "-x", "-k", got.path, dir.path)
      let part = "Contents/Resources/app"
      for x in ["tools", "node_modules", "models"] { let from = place.appendingPathComponent("\(part)/\(x)"); if files.fileExists(atPath: from.path) { try files.copyItem(at: from, to: next.appendingPathComponent("\(part)/\(x)")) } } // takes no space on a Mac disk
    }
    // The seal names every file of the version with its sum, so this also finds a tool that is not the same any more.
    try run("/usr/bin/codesign", "--verify", "--strict", next.path)
    let i = NSDictionary(contentsOf: next.appendingPathComponent("Contents/Info.plist")), o = ProcessInfo.processInfo.operatingSystemVersion, m = (i?["LSMinimumSystemVersion"] as? String ?? "0").split(separator: ".").compactMap { Int($0) }
    guard i?["CFBundleIdentifier"] as? String == Bundle.main.bundleIdentifier, i?["CFBundleShortVersionString"] as? String == r.version else { throw Stop("The file holds another program or version.") }
    if [o.majorVersion, o.minorVersion].lexicographicallyPrecedes(m) { throw Stop("This version needs macOS \(m.map(String.init).joined(separator: ".")).") }
  }
  func sum(_ u: URL) throws -> String { let f = try FileHandle(forReadingFrom: u); defer { try? f.close() }; var h = SHA256(); while let d = try f.read(upToCount: 4 << 20), !d.isEmpty { h.update(data: d) }; return h.finalize().map { String(format: "%02x", $0) }.joined() }
  func run(_ p: String, _ a: String...) throws { let x = Process(); x.executableURL = URL(fileURLWithPath: p); x.arguments = a; x.standardOutput = FileHandle.nullDevice; x.standardError = FileHandle.nullDevice; try x.run(); x.waitUntilExit(); if x.terminationStatus != 0 { throw Stop("The new copy is not complete.") } }

  // Putting it in place: both copies change places in one step, as the app quits. There is never a moment without an app.
  func swap(_ other: URL) -> Bool { renamex_np(other.path, place.path, UInt32(RENAME_SWAP)) == 0 }
  func leaving(_ server: Process?) {
    if ready != nil, swap(next) { try? files.removeItem(at: before.deletingLastPathComponent()); try? files.moveItem(at: next.deletingLastPathComponent(), to: before.deletingLastPathComponent()) } else if !restart { return }
    if restart { open(server) }
  }
  func open(_ server: Process?) {
    let e = ProcessInfo.processInfo.environment.filter { $0.key == "PORT" || $0.key.hasPrefix("CONTENT_") }.flatMap { ["--env", "\($0.key)=\($0.value)"] }
    let x = Process(); x.executableURL = URL(fileURLWithPath: "/bin/sh") // waits until this copy and its server are gone, then opens the new one
    x.arguments = ["-c", "for p in $1 $2; do i=0; while kill -0 $p 2>/dev/null && [ $i -lt 100 ]; do sleep 0.2; i=$((i+1)); done; done; a=$3; shift 3; exec /usr/bin/open -n \"$@\" \"$a\"", "sh", "\(ProcessInfo.processInfo.processIdentifier)", "\(server?.processIdentifier ?? 0 > 0 ? server!.processIdentifier : ProcessInfo.processInfo.processIdentifier)", place.path] + e
    try? x.run()
  }
  /// The new copy works, so the one before it can go.
  func works() { let d = before.deletingLastPathComponent(); work.async { try? self.files.removeItem(at: d) } }
  /// The new copy does not start: the one before it comes back.
  func fails(_ why: String) -> Bool {
    guard files.fileExists(atPath: before.path) else { return false }
    let a = NSAlert(); a.messageText = "Version \(version) does not start"; a.informativeText = "The version before it still works. Your work is safe."; NSLog("%@", why); a.addButton(withTitle: "Go back"); a.addButton(withTitle: "Not now")
    guard a.runModal() == .alertFirstButtonReturn, swap(before) else { return false }
    byItself = false; try? files.removeItem(at: before.deletingLastPathComponent()); ready = nil; restart = true; NSApp.terminate(nil); return true
  }

  // Settings asks here
  func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage, replyHandler re: @escaping (Any?, String?) -> Void) {
    guard m.frameInfo.isMainFrame, m.frameInfo.securityOrigin.host == "localhost", let what = m.body as? String else { return re(nil, "Not allowed") }
    let state = { re(["version": self.version, "byItself": self.byItself, "ready": self.ready ?? "", "out": self.offered?.version ?? "", "problem": self.problem, "checked": self.checked.map { $0.timeIntervalSince1970 * 1000 } ?? 0] as [String: Any], nil) }
    switch what {
    case "on", "off": byItself = what == "on"; state()
    case "check": look(always: true) { state() }
    case "go": state(); DispatchQueue.main.async { self.pressed() }
    default: state()
    }
  }
}

/// One download that tells how far it is.
final class Fetch: NSObject, URLSessionDownloadDelegate {
  let a: Asset, to: URL, say: (Int) -> Void, end = DispatchSemaphore(value: 0); var bad: Error?
  init(_ a: Asset, _ to: URL, _ say: @escaping (Int) -> Void) { self.a = a; self.to = to; self.say = say }
  func run() throws {
    let c = URLSessionConfiguration.ephemeral; c.timeoutIntervalForRequest = 60; let s = URLSession(configuration: c, delegate: self, delegateQueue: nil); s.downloadTask(with: a.url).resume(); end.wait(); s.finishTasksAndInvalidate(); if let bad { throw bad }
  }
  func urlSession(_ s: URLSession, downloadTask t: URLSessionDownloadTask, didWriteData: Int64, totalBytesWritten n: Int64, totalBytesExpectedToWrite: Int64) { if n > a.size { t.cancel() } else { say(Int(n * 100 / max(1, a.size))) } }
  func urlSession(_ s: URLSession, downloadTask t: URLSessionDownloadTask, didFinishDownloadingTo u: URL) {
    if (t.response as? HTTPURLResponse)?.statusCode != 200 { bad = Stop("The file could not be downloaded."); return }
    do { try FileManager.default.moveItem(at: u, to: to) } catch { bad = error }
  }
  func urlSession(_ s: URLSession, task: URLSessionTask, didCompleteWithError e: Error?) { bad = bad ?? e; end.signal() }
}
