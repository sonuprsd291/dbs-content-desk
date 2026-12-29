// The Mac app: a window for Content Desk, and the program behind it. Built by mac/build.sh.
import AppKit
import WebKit
import UserNotifications

let support = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("Content Desk")
let pointer = support.appendingPathComponent("data folder.txt")

@main
final class Desk: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate, WKScriptMessageHandlerWithReply, UNUserNotificationCenterDelegate {
  static let me = Desk()
  static func main() { let a = NSApplication.shared; a.delegate = me; a.setActivationPolicy(.regular); a.run() }

  let updates = Updater()
  let port = ProcessInfo.processInfo.environment["PORT"] ?? "4310"
  lazy var home = URL(string: "http://localhost:\(port)/")!
  var window: NSWindow!, web: WKWebView!, server: Process?, popups: [WKWebView] = [], saved: [WKDownload: URL] = [:], quitting = false, awake: NSObjectProtocol?, news = 0

  /// Where the work is kept: a folder the person chose, or the usual place for Mac apps.
  var data: URL {
    if let e = ProcessInfo.processInfo.environment["CONTENT_DESK_HOME"] { return URL(fileURLWithPath: e) }
    if let s = try? String(contentsOf: pointer, encoding: .utf8).trimmingCharacters(in: .whitespacesAndNewlines), !s.isEmpty, FileManager.default.fileExists(atPath: s) { return URL(fileURLWithPath: s) }
    return support.appendingPathComponent("data")
  }

  func applicationDidFinishLaunching(_ n: Notification) {
    try? FileManager.default.createDirectory(at: support, withIntermediateDirectories: true)
    menu()
    let c = WKWebViewConfiguration(); c.mediaTypesRequiringUserActionForPlayback = []; c.preferences.isElementFullscreenEnabled = true
    c.userContentController.addScriptMessageHandler(updates, contentWorld: .page, name: "updates"); c.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "mac"); c.preferences.inactiveSchedulingPolicy = .none
    web = WKWebView(frame: .zero, configuration: c); web.navigationDelegate = self; web.uiDelegate = self; web.allowsBackForwardNavigationGestures = true
    window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1280, height: 840), styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView], backing: .buffered, defer: false)
    window.title = "Content Desk"; window.titleVisibility = .hidden; window.titlebarAppearsTransparent = true; web.setValue(false, forKey: "drawsBackground") // no white flash before the page is there
    window.backgroundColor = NSColor(name: nil) { $0.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua ? NSColor(srgbRed: 0.055, green: 0.063, blue: 0.078, alpha: 1) : NSColor(srgbRed: 0.949, green: 0.957, blue: 0.969, alpha: 1) }
    if let d = UserDefaults.standard.string(forKey: "theme") { wear(d) }
    window.minSize = NSSize(width: 390, height: 600); window.contentView = web; window.delegate = self; window.isReleasedWhenClosed = false
    window.center(); window.setFrameAutosaveName("main"); window.makeKeyAndOrderFront(nil); NSApp.activate(ignoringOtherApps: true); updates.begin(window)
    say("Opening Content Desk", ""); DispatchQueue.main.asyncAfter(deadline: .now() + 3) { if self.web.url?.host != "localhost", self.server?.isRunning == true { self.say("Opening Content Desk", "Your Mac checks a new version once. This can take a minute.") } }
    UNUserNotificationCenter.current().delegate = self
    open()
  }

  func say(_ t: String, _ more: String = "") {
    let esc = { (s: String) in s.replacingOccurrences(of: "&", with: "&amp;").replacingOccurrences(of: "<", with: "&lt;") }
    web.loadHTMLString("<meta name=color-scheme content='light dark'><body style='font:17px -apple-system;display:grid;place-content:center;justify-items:center;height:90vh;text-align:center;gap:8px;-webkit-user-select:none;cursor:default'><svg width=64 height=64 viewBox='0 0 64 64' style='background:#003DFB;border-radius:16px;margin-bottom:10px'><path fill='#fff' d='M29.5 14v10.2a8 8 0 0 0 0 15.600V50a18.2 18.2 0 0 1 0-36zM34.500 14a18.2 18.2 0 0 1 0 36z'/></svg><b>\(esc(t))</b><span style='opacity:.7;font-size:14px;white-space:pre-wrap;max-width:60ch'>\(esc(more))</span>", baseURL: nil)
  }

  /// Uses a Content Desk that is already running, or starts its own.
  func open() {
    look { mine, busy in
      if mine { self.web.load(URLRequest(url: self.home)); self.updates.works(); return }
      if busy { self.say("Another program uses the place of Content Desk", "Close the program on port \(self.port), then open Content Desk again."); return }
      do { try self.start() } catch { self.say("Content Desk could not start", error.localizedDescription); return }
      self.wait(360) // the first start of a new copy can take half a minute
    }
  }
  func wait(_ left: Int) {
    look { mine, _ in
      if mine { self.web.load(URLRequest(url: self.home)); self.updates.works(); return }
      if left == 0 || self.server?.isRunning != true { if self.updates.fails(self.lastLines()) { return }; self.say("Content Desk could not start", self.lastLines()); return }
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) { self.wait(left - 1) }
    }
  }
  /// Is Content Desk there, or another program?
  func look(_ done: @escaping (Bool, Bool) -> Void) {
    var q = URLRequest(url: home, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 2); q.httpMethod = "GET"
    URLSession.shared.dataTask(with: q) { d, r, _ in
      let t = d.flatMap { String(data: $0, encoding: .utf8) } ?? ""
      DispatchQueue.main.async { done(r != nil && t.contains("<title>Content Desk"), r != nil) }
    }.resume()
  }
  func start() throws {
    let app = Bundle.main.resourceURL!.appendingPathComponent("app"), log = support.appendingPathComponent("app.log")
    try FileManager.default.createDirectory(at: data, withIntermediateDirectories: true)
    FileManager.default.createFile(atPath: log.path, contents: nil)
    let p = Process(), out = try FileHandle(forWritingTo: log); p.executableURL = app.appendingPathComponent("tools/bin/node"); p.arguments = ["src/server.ts"]; p.currentDirectoryURL = app
    var env = ProcessInfo.processInfo.environment; env["CONTENT_DESK_HOME"] = data.path; env["PORT"] = port; env["PATH"] = "\(app.path)/tools/bin:/usr/bin:/bin:/usr/sbin:/sbin"; env["NODE_OPTIONS"] = "--use-bundled-ca" /* the packed Node would look for internet certificates in Homebrew */; env["LANG"] = env["LANG"] ?? "en_US.UTF-8"
    p.environment = env; p.standardOutput = out; p.standardError = out
    p.terminationHandler = { _ in DispatchQueue.main.async { if !self.quitting && self.web.url?.host == "localhost" { self.say("Content Desk stopped", "Choose File, then Open again.\n" + self.lastLines()) } } }
    try p.run(); server = p
  }
  func lastLines() -> String { ((try? String(contentsOf: support.appendingPathComponent("app.log"), encoding: .utf8)) ?? "").split(separator: "\n").suffix(4).joined(separator: "\n") }

  // Leaving
  func applicationShouldTerminateAfterLastWindowClosed(_ a: NSApplication) -> Bool { false }
  func applicationShouldHandleReopen(_ a: NSApplication, hasVisibleWindows v: Bool) -> Bool { window.makeKeyAndOrderFront(nil); return true }
  func applicationShouldTerminate(_ a: NSApplication) -> NSApplication.TerminateReply {
    guard let s = server, s.isRunning else { return .terminateNow }
    var q = URLRequest(url: home.appendingPathComponent("api/busy")); q.timeoutInterval = 2
    URLSession.shared.dataTask(with: q) { d, _, _ in
      let busy = d.flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: Any] }?["busy"] as? Bool ?? false
      DispatchQueue.main.async {
        if busy { let b = NSAlert(); b.messageText = "Something is still being made"; b.informativeText = "If you quit now, it stops and you start it again later."; b.addButton(withTitle: "Keep working"); b.addButton(withTitle: "Quit"); if b.runModal() == .alertFirstButtonReturn { self.updates.restart = false; a.reply(toApplicationShouldTerminate: false); return } }
        self.quitting = true; s.terminate(); a.reply(toApplicationShouldTerminate: true)
      }
    }.resume()
    return .terminateLater
  }

  func applicationWillTerminate(_ n: Notification) { updates.leaving(server) }

  // Links: Content Desk stays in the window, everything else opens in the usual browser.
  func ours(_ u: URL?) -> Bool { guard let u else { return true }; return u.scheme == "about" || u.scheme == "blob" || u.scheme == "data" || (["localhost", "127.0.0.1"].contains(u.host ?? "") && u.port == Int(port)) }
  func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, preferences p: WKWebpagePreferences, decisionHandler d: @escaping (WKNavigationActionPolicy, WKWebpagePreferences) -> Void) {
    if a.shouldPerformDownload { d(.download, p); return }
    if ours(a.request.url) { d(.allow, p); return }
    if let u = a.request.url, ["http", "https", "mailto", "tel"].contains(u.scheme ?? "") { NSWorkspace.shared.open(u) }
    popups.removeAll { $0 == w }; d(.cancel, p)
  }
  func webView(_ w: WKWebView, decidePolicyFor r: WKNavigationResponse, decisionHandler d: @escaping (WKNavigationResponsePolicy) -> Void) {
    let file = (r.response as? HTTPURLResponse)?.value(forHTTPHeaderField: "content-disposition")?.hasPrefix("attachment") ?? false
    d(file || !r.canShowMIMEType ? .download : .allow)
  }
  func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures f: WKWindowFeatures) -> WKWebView? {
    if let u = a.request.url, !u.absoluteString.isEmpty, u.scheme != "about" { NSWorkspace.shared.open(u); return nil }
    let p = WKWebView(frame: .zero, configuration: c); p.navigationDelegate = self; p.uiDelegate = self; popups.append(p); return p // an empty page that gets its address a moment later
  }
  func webViewDidClose(_ w: WKWebView) { popups.removeAll { $0 == w } }
  func webViewWebContentProcessDidTerminate(_ w: WKWebView) { w.reload() }

  // Downloads go to the Downloads folder and are shown there.
  func webView(_ w: WKWebView, navigationAction a: WKNavigationAction, didBecome d: WKDownload) { d.delegate = self }
  func webView(_ w: WKWebView, navigationResponse r: WKNavigationResponse, didBecome d: WKDownload) { d.delegate = self }
  func download(_ d: WKDownload, decideDestinationUsing r: URLResponse, suggestedFilename n: String, completionHandler done: @escaping (URL?) -> Void) {
    let dir = FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask)[0], base = (n as NSString).deletingPathExtension, ext = (n as NSString).pathExtension
    var u = dir.appendingPathComponent(n), i = 2
    while FileManager.default.fileExists(atPath: u.path) { u = dir.appendingPathComponent("\(base) \(i)" + (ext.isEmpty ? "" : ".\(ext)")); i += 1 }
    saved[d] = u; done(u)
  }
  func downloadDidFinish(_ d: WKDownload) { if let u = saved.removeValue(forKey: d) { NSWorkspace.shared.activateFileViewerSelecting([u]) } }
  func download(_ d: WKDownload, didFailWithError e: Error, resumeData: Data?) { saved[d] = nil; tell("The file was not saved", e.localizedDescription) }

  // Questions, files, camera and microphone
  func tell(_ t: String, _ m: String = "") { let a = NSAlert(); a.messageText = t; a.informativeText = m; a.runModal() }
  func webView(_ w: WKWebView, runJavaScriptAlertPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler d: @escaping () -> Void) { tell(m); d() }
  func webView(_ w: WKWebView, runJavaScriptConfirmPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler d: @escaping (Bool) -> Void) {
    let a = NSAlert(); a.messageText = m; a.addButton(withTitle: "OK"); a.addButton(withTitle: "Cancel"); d(a.runModal() == .alertFirstButtonReturn)
  }
  func webView(_ w: WKWebView, runOpenPanelWith p: WKOpenPanelParameters, initiatedByFrame f: WKFrameInfo, completionHandler d: @escaping ([URL]?) -> Void) {
    let o = NSOpenPanel(); o.allowsMultipleSelection = p.allowsMultipleSelection; o.canChooseDirectories = p.allowsDirectories; o.canChooseFiles = true
    o.beginSheetModal(for: window) { d($0 == .OK ? o.urls : nil) }
  }
  func webView(_ w: WKWebView, requestMediaCapturePermissionFor o: WKSecurityOrigin, initiatedByFrame f: WKFrameInfo, type: WKMediaCaptureType, decisionHandler d: @escaping (WKPermissionDecision) -> Void) { d(ours(home) && o.host == "localhost" ? .grant : .deny) }

  // What the page asks the Mac for: a folder, a notice, staying awake, light or dark
  func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage, replyHandler re: @escaping (Any?, String?) -> Void) {
    guard m.frameInfo.isMainFrame, ours(m.frameInfo.request.url), m.frameInfo.securityOrigin.host == "localhost", let b = m.body as? [String: Any], let what = b["what"] as? String else { return re(nil, "Not allowed") }
    let text = String((b["text"] as? String ?? "").prefix(300))
    switch what {
    case "folder":
      let o = NSOpenPanel(); o.canChooseDirectories = true; o.canChooseFiles = false; o.canCreateDirectories = true; o.prompt = "Choose"; o.message = text
      o.beginSheetModal(for: window) { re($0 == .OK ? o.url?.path ?? "" : "", nil) }
    case "busy": // a video that is being made keeps the Mac from falling asleep
      if b["on"] as? Bool == true { if awake == nil { awake = ProcessInfo.processInfo.beginActivity(options: .userInitiated, reason: "Making content") } } else if let a = awake { ProcessInfo.processInfo.endActivity(a); awake = nil }
      re(nil, nil)
    case "done": if !NSApp.isActive { notice(text, b["go"] as? String ?? "") }; re(nil, nil)
    case "theme": UserDefaults.standard.set(text, forKey: "theme"); wear(text); re(nil, nil)
    default: re(nil, "Unknown")
    }
  }
  func wear(_ t: String) { window.appearance = t == "dark" ? NSAppearance(named: .darkAqua) : t == "light" ? NSAppearance(named: .aqua) : nil }
  /// Something is ready while the person works in another app.
  func notice(_ text: String, _ go: String) {
    news += 1; NSApp.dockTile.badgeLabel = "\(news)"; NSApp.requestUserAttention(.informationalRequest)
    let n = UNMutableNotificationContent(); n.title = "Content Desk"; n.body = text; n.sound = .default; n.userInfo = ["go": go]
    let c = UNUserNotificationCenter.current(); c.requestAuthorization(options: [.alert, .sound]) { ok, _ in if ok { c.add(UNNotificationRequest(identifier: UUID().uuidString, content: n, trigger: nil)) } }
  }
  func userNotificationCenter(_ c: UNUserNotificationCenter, didReceive r: UNNotificationResponse, withCompletionHandler d: @escaping () -> Void) {
    let go = r.notification.request.content.userInfo["go"] as? String ?? ""
    DispatchQueue.main.async { NSApp.activate(ignoringOtherApps: true); self.window.makeKeyAndOrderFront(nil); if !go.isEmpty { self.page("go", go) }; d() }
  }
  func applicationDidBecomeActive(_ n: Notification) { news = 0; NSApp.dockTile.badgeLabel = nil }
  /// Tells the page what was chosen in the menu.
  func page(_ what: String, _ to: String = "") {
    window.makeKeyAndOrderFront(nil)
    web.callAsyncJavaScript("dispatchEvent(new CustomEvent('desk', { detail: { what, to } }))", arguments: ["what": what, "to": to], in: nil, in: .page)
  }

  // The menu
  static let places = [("Home", "today"), ("Ideas", "ideas"), ("Content", "content"), ("Calendar", "plan"), ("Results", "results"), ("Learn", "learn"), ("Brand", "brand")]
  @objc func goTo(_ i: NSMenuItem) { if let p = Desk.places.first(where: { $0.0 == i.title }) { page("go", p.1) } }
  @objc func newContent() { page("new") }
  @objc func settings() { page("settings") }
  @objc func lightDark() { page("theme") }
  @objc func bigger() { web.pageZoom = min(2, web.pageZoom + 0.1) }
  @objc func smaller() { web.pageZoom = max(0.7, web.pageZoom - 0.1) }
  @objc func usual() { web.pageZoom = 1 }
  @objc func before() { web.goBack() }
  @objc func after() { web.goForward() }
  @objc func again() { if server?.isRunning == true || web.url?.host == "localhost" { web.reload() } else { say("Opening Content Desk"); open() } }
  @objc func inBrowser() { NSWorkspace.shared.open(home) }
  @objc func showData() { NSWorkspace.shared.open(data) }
  @objc func otherData() {
    let o = NSOpenPanel(); o.canChooseDirectories = true; o.canChooseFiles = false; o.canCreateDirectories = true; o.prompt = "Use this folder"; o.message = "Choose the folder where Content Desk keeps its work."
    guard o.runModal() == .OK, let u = o.url else { return }
    do { try u.path.write(to: pointer, atomically: true, encoding: .utf8); tell("Quit and open Content Desk again", "It then uses \(u.path). Nothing was moved or deleted.") } catch { tell("That folder was not saved", error.localizedDescription) }
  }
  func menu() {
    let bar = NSMenu()
    func add(_ title: String, _ items: [(String, Selector?, String)]) {
      let m = NSMenu(title: title), top = NSMenuItem(); top.submenu = m; bar.addItem(top)
      for (t, s, k) in items { if t.isEmpty { m.addItem(.separator()); continue }; let i = m.addItem(withTitle: t, action: s, keyEquivalent: k); if k == "Z" || k == "F" { i.keyEquivalentModifierMask = k == "F" ? [.command, .control] : [.command, .shift]; i.keyEquivalent = k.lowercased() }; if let s { if responds(to: s) { i.target = self } else if updates.responds(to: s) { i.target = updates } } }
    }
    add("Content Desk", [("About Content Desk", #selector(NSApplication.orderFrontStandardAboutPanel(_:)), ""), ("Check for updates…", #selector(Updater.now), ""), ("", nil, ""), ("Settings…", #selector(settings), ","), ("", nil, ""), ("Hide Content Desk", #selector(NSApplication.hide(_:)), "h"), ("Quit Content Desk", #selector(NSApplication.terminate(_:)), "q")])
    add("File", [("New content", #selector(newContent), "n"), ("", nil, ""), ("Open in the browser", #selector(inBrowser), "b"), ("", nil, ""), ("Show the data folder", #selector(showData), ""), ("Use another data folder…", #selector(otherData), ""), ("", nil, ""), ("Close window", #selector(NSWindow.performClose(_:)), "w")])
    add("Edit", [("Undo", Selector(("undo:")), "z"), ("Redo", Selector(("redo:")), "Z"), ("", nil, ""), ("Cut", #selector(NSText.cut(_:)), "x"), ("Copy", #selector(NSText.copy(_:)), "c"), ("Paste", #selector(NSText.paste(_:)), "v"), ("Select all", #selector(NSText.selectAll(_:)), "a")])
    add("View", [("Light or dark", #selector(lightDark), ""), ("", nil, ""), ("Bigger", #selector(bigger), "+"), ("Smaller", #selector(smaller), "-"), ("Usual size", #selector(usual), "0"), ("", nil, ""), ("Reload", #selector(again), "r"), ("Full screen", #selector(NSWindow.toggleFullScreen(_:)), "F")])
    add("Go", Desk.places.enumerated().map { ($1.0, #selector(goTo(_:)), "\($0 + 1)") } + [("", nil, ""), ("Back", #selector(before), "["), ("Forward", #selector(after), "]")])
    add("Window", [("Minimise", #selector(NSWindow.performMiniaturize(_:)), "m")])
    NSApp.windowsMenu = bar.items.last?.submenu; NSApp.mainMenu = bar
  }
}
