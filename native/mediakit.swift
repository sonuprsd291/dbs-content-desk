// Small macOS helper: on-device speech to text, and text images for captions and carousels.
// Usage: mediakit locales | install <locale> | transcribe <audio> <locale> | render <spec.json>
import AppKit
import AVFoundation
import CoreText
import Foundation
import ImageIO
import PDFKit
import Speech

struct Fail: Error, CustomStringConvertible { let description: String; init(_ d: String) { description = d } }

func printJSON(_ v: Any) throws {
  FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject: v))
}

// MARK: speech

func same(_ a: Locale, _ id: String) -> Bool {
  a.identifier.replacingOccurrences(of: "-", with: "_") == id.replacingOccurrences(of: "-", with: "_")
}

func makeTranscriber(_ id: String) async throws -> SpeechTranscriber {
  guard let loc = await SpeechTranscriber.supportedLocales.first(where: { same($0, id) }) else {
    throw Fail("LOCALE_UNSUPPORTED")
  }
  return SpeechTranscriber(locale: loc, transcriptionOptions: [], reportingOptions: [], attributeOptions: [.audioTimeRange])
}

func transcribe(_ path: String, _ id: String) async throws {
  let t = try await makeTranscriber(id)
  guard await SpeechTranscriber.installedLocales.contains(where: { same($0, id) }) else { throw Fail("LOCALE_NOT_INSTALLED") }
  let file = try AVAudioFile(forReading: URL(fileURLWithPath: path))
  let analyzer = SpeechAnalyzer(modules: [t])
  let collect = Task { () throws -> [[String: Any]] in
    var out: [[String: Any]] = []
    for try await r in t.results {
      for run in r.text.runs {
        let s = String(r.text[run.range].characters)
        guard let tr = run.audioTimeRange else {
          if var last = out.last { last["t"] = (last["t"] as! String) + s; out[out.count - 1] = last }
          continue
        }
        out.append(["t": s, "s": tr.start.seconds, "e": tr.end.seconds])
      }
    }
    return out
  }
  if let last = try await analyzer.analyzeSequence(from: file) {
    try await analyzer.finalizeAndFinish(through: last)
  } else {
    await analyzer.cancelAndFinishNow()
  }
  try printJSON(["words": try await collect.value])
}

// MARK: images

struct Layer: Decodable {
  var type: String            // rect | text
  var x: Double, y: Double, w: Double, h: Double   // top-left origin
  var color: String
  var alpha: Double?
  var radius: Double?
  var text: String?
  var size: Double?
  var minSize: Double?
  var weight: Double?
  var align: String?          // left | center
  var valign: String?         // top | middle | bottom
  var box: String?            // rounded box colour behind the text
  var boxAlpha: Double?
  var pad: Double?
  var color2: String?         // rect: fades from color (top) to color2 (bottom)
  var alpha2: Double?
  var underline: String?      // text: short accent line below the words
  var hi: String?             // text: colour for one key word
  var hiWord: String?
  var file: String?           // image
  var fit: String?            // cover | contain
}
struct Img: Decodable { var out: String; var w: Int; var h: Int; var bg: String?; var bg2: String?; var layers: [Layer] }
struct Spec: Decodable { var font: String; var images: [Img] }

func cg(_ hex: String, _ a: Double = 1) -> CGColor {
  let v = UInt32(hex.replacingOccurrences(of: "#", with: ""), radix: 16) ?? 0
  return CGColor(srgbRed: Double((v >> 16) & 255) / 255, green: Double((v >> 8) & 255) / 255, blue: Double(v & 255) / 255, alpha: a)
}

func drawText(_ c: CGContext, _ l: Layer, _ base: CTFontDescriptor?, _ H: Double) {
  let pad = l.pad ?? 0
  let maxW = l.w - pad * 2, maxH = l.h - pad * 2
  var size = l.size ?? 48
  let minSize = l.minSize ?? 24
  let wght = [2003265652: l.weight ?? 700] as CFDictionary
  func fitted(_ fs: CTFramesetter, _ w: Double) -> CGSize {
    CTFramesetterSuggestFrameSizeWithConstraints(fs, CFRange(), nil, CGSize(width: w, height: 100000), nil)
  }
  func build(_ size: Double) -> (CTFramesetter, CGSize, NSAttributedString) {
    let font: CTFont
    if let base {
      let d = CTFontDescriptorCreateCopyWithAttributes(base, [kCTFontVariationAttribute: wght] as CFDictionary)
      font = CTFontCreateWithFontDescriptor(d, size, nil)
    } else { font = NSFont.systemFont(ofSize: size, weight: .bold) }
    let p = NSMutableParagraphStyle()
    p.alignment = l.align == "center" ? .center : l.align == "right" ? .right : .left
    p.lineHeightMultiple = 1.04
    p.lineBreakMode = .byWordWrapping
    let s = NSAttributedString(string: l.text ?? "", attributes: [
      .font: font as NSFont, .paragraphStyle: p,
      NSAttributedString.Key(kCTForegroundColorAttributeName as String): cg(l.color, l.alpha ?? 1),
    ])
    let m = NSMutableAttributedString(attributedString: s)
    if let hi = l.hi, let word = l.hiWord {
      let at = (s.string as NSString).range(of: word)
      if at.location != NSNotFound { m.addAttribute(NSAttributedString.Key(kCTForegroundColorAttributeName as String), value: cg(hi), range: at) }
    }
    let fs = CTFramesetterCreateWithAttributedString(m)
    return (fs, fitted(fs, maxW), s)
  }
  func widest(_ s: NSAttributedString) -> Double {
    s.string.split(whereSeparator: \.isWhitespace).map { w in
      Double(NSAttributedString(string: String(w), attributes: s.attributes(at: 0, effectiveRange: nil)).size().width)
    }.max() ?? 0
  }
  guard !(l.text ?? "").isEmpty else { return }
  var r = build(size)
  while (r.1.height > maxH || widest(r.2) > maxW) && size > minSize { size -= 2; r = build(size) }
  // Even out the lines, so no word is left alone on the last one.
  var wrapW = maxW
  let least = max(widest(r.2) + 2, maxW * 0.45)
  while wrapW - 12 >= least, fitted(r.0, wrapW - 12).height <= r.1.height + 0.5 { wrapW -= 12 }
  r.1 = fitted(r.0, wrapW)
  let tw = ceil(r.1.width) + 2, th = min(ceil(r.1.height) + 2, maxH)
  let top: Double
  switch l.valign ?? "top" {
  case "middle": top = l.y + (l.h - th) / 2
  case "bottom": top = l.y + l.h - pad - th
  default: top = l.y + pad
  }
  if let box = l.box {
    let bx = l.align == "center" ? l.x + (l.w - tw) / 2 - pad : l.x
    let rect = CGRect(x: bx, y: H - (top + th + pad * 0.7), width: tw + pad * 2, height: th + pad * 1.4)
    c.setFillColor(cg(box, l.boxAlpha ?? 1))
    c.addPath(CGPath(roundedRect: rect, cornerWidth: l.radius ?? 0, cornerHeight: l.radius ?? 0, transform: nil))
    c.fillPath()
  }
  let frame = CTFramesetterCreateFrame(r.0, CFRange(), CGPath(rect: CGRect(x: l.align == "center" ? l.x + (l.w - wrapW) / 2 : l.align == "right" ? l.x + l.w - pad - wrapW : l.x + pad, y: H - (top + th), width: wrapW, height: th), transform: nil), nil)
  CTFrameDraw(frame, c)
  if let u = l.underline {
    c.setFillColor(cg(u))
    c.addPath(CGPath(roundedRect: CGRect(x: l.x + pad, y: H - (top + th) - 34, width: 110, height: 10), cornerWidth: 5, cornerHeight: 5, transform: nil))
    c.fillPath()
  }
}

func loadImage(_ path: String, _ maxSide: Int) throws -> CGImage {
  guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: path) as CFURL, nil),
    let im = CGImageSourceCreateThumbnailAtIndex(src, 0, [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: maxSide] as CFDictionary)
  else { throw Fail("BAD_IMAGE") }
  return im
}
func canvas(_ w: Int, _ h: Int) throws -> CGContext {
  guard let c = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
    space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { throw Fail("NO_CONTEXT") }
  return c
}
func save(_ im: CGImage, _ out: String, jpeg: Bool = false) throws {
  let rep = NSBitmapImageRep(cgImage: im)
  guard let d = rep.representation(using: jpeg ? .jpeg : .png, properties: jpeg ? [.compressionFactor: 0.8] : [:]) else { throw Fail("NO_PNG") }
  try d.write(to: URL(fileURLWithPath: out))
}
func drawImage(_ c: CGContext, _ l: Layer, _ H: Double) throws {
  guard let f = l.file else { return }
  let im = try loadImage(f, 2400), box = CGRect(x: l.x, y: H - l.y - l.h, width: l.w, height: l.h)
  let iw = Double(im.width), ih = Double(im.height)
  let k = l.fit == "contain" ? min(l.w / iw, l.h / ih) : max(l.w / iw, l.h / ih)
  let w = iw * k, h = ih * k
  c.saveGState()
  c.interpolationQuality = .high
  let r = min(l.radius ?? 0, l.w / 2, l.h / 2)
  c.addPath(CGPath(roundedRect: box, cornerWidth: r, cornerHeight: r, transform: nil)); c.clip()
  let x = l.fit == "contain" ? (l.align == "center" ? box.midX - w / 2 : box.minX) : box.midX - w / 2
  c.draw(im, in: CGRect(x: x, y: box.midY - h / 2, width: w, height: h))
  c.restoreGState()
}

/// A logo of any kind becomes one PNG without empty edges. Also returns its main colours.
func logo(_ path: String, _ out: String) throws {
  guard let ns = NSImage(contentsOfFile: path), ns.size.width > 0, ns.size.height > 0 else { throw Fail("BAD_IMAGE") }
  let k = 1600 / max(ns.size.width, ns.size.height), w = max(1, Int(ns.size.width * k)), h = max(1, Int(ns.size.height * k))
  let c = try canvas(w, h)
  NSGraphicsContext.current = NSGraphicsContext(cgContext: c, flipped: false)
  ns.draw(in: CGRect(x: 0, y: 0, width: w, height: h))
  let px = c.data!.bindMemory(to: UInt8.self, capacity: w * h * 4)
  // A solid white (or other plain) edge counts as empty, the same as a see-through one.
  let plain = px[3] > 250 ? (Int(px[0]), Int(px[1]), Int(px[2])) : nil
  func empty(_ i: Int) -> Bool {
    if px[i + 3] <= 10 { return true }
    guard let p = plain else { return false }
    return abs(Int(px[i]) - p.0) + abs(Int(px[i + 1]) - p.1) + abs(Int(px[i + 2]) - p.2) < 24
  }
  var x0 = w, x1 = -1, y0 = h, y1 = -1
  var n: [Int: (Int, Int, Int, Int)] = [:]
  for y in 0..<h { for x in 0..<w {
    let i = (y * w + x) * 4, a = px[i + 3]
    if !empty(i) { x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y) }
    if a > 250 && !empty(i) {
      let r = Int(px[i]), g = Int(px[i + 1]), b = Int(px[i + 2]), key = (r >> 5) << 6 | (g >> 5) << 3 | (b >> 5)
      let o = n[key] ?? (0, 0, 0, 0); n[key] = (o.0 + 1, o.1 + r, o.2 + g, o.3 + b)
    }
  } }
  guard x1 >= x0, let cut = c.makeImage()?.cropping(to: CGRect(x: x0, y: y0, width: x1 - x0 + 1, height: y1 - y0 + 1)) else { throw Fail("EMPTY_IMAGE") }
  try save(cut, out)
  let total = n.values.reduce(0) { $0 + $1.0 }
  let colors = n.values.filter { $0.0 * 50 > total }.sorted { $0.0 > $1.0 }.prefix(5).map { String(format: "#%02X%02X%02X", $0.1 / $0.0, $0.2 / $0.0, $0.3 / $0.0) }
  try printJSON(["w": cut.width, "h": cut.height, "colors": Array(colors), "solid": plain != nil])
}

func render(_ path: String) throws {
  let spec = try JSONDecoder().decode(Spec.self, from: Data(contentsOf: URL(fileURLWithPath: path)))
  let descs = CTFontManagerCreateFontDescriptorsFromURL(URL(fileURLWithPath: spec.font) as CFURL) as? [CTFontDescriptor]
  for im in spec.images {
    guard let c = CGContext(data: nil, width: im.w, height: im.h, bitsPerComponent: 8, bytesPerRow: 0,
      space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { throw Fail("NO_CONTEXT") }
    let H = Double(im.h)
    if let bg = im.bg { c.setFillColor(cg(bg)); c.fill(CGRect(x: 0, y: 0, width: im.w, height: im.h)) }
    if let bg = im.bg, let bg2 = im.bg2, let g = CGGradient(colorsSpace: nil, colors: [cg(bg), cg(bg2)] as CFArray, locations: [0, 1]) {
      c.drawLinearGradient(g, start: CGPoint(x: 0, y: H), end: CGPoint(x: Double(im.w), y: 0), options: [])
    }
    for l in im.layers {
      if l.type == "image" { try drawImage(c, l, H) }
      else if l.type == "rect", let c2 = l.color2, let g = CGGradient(colorsSpace: nil, colors: [cg(l.color, l.alpha ?? 1), cg(c2, l.alpha2 ?? 1)] as CFArray, locations: [0, 1]) {
        c.saveGState(); c.clip(to: CGRect(x: l.x, y: H - l.y - l.h, width: l.w, height: l.h))
        c.drawLinearGradient(g, start: CGPoint(x: 0, y: H - l.y), end: CGPoint(x: 0, y: H - l.y - l.h), options: []); c.restoreGState()
      } else if l.type == "rect" {
        c.setFillColor(cg(l.color, l.alpha ?? 1))
        let r = min(l.radius ?? 0, l.w / 2, l.h / 2)
        c.addPath(CGPath(roundedRect: CGRect(x: l.x, y: H - l.y - l.h, width: l.w, height: l.h), cornerWidth: r, cornerHeight: r, transform: nil))
        c.fillPath()
      } else { drawText(c, l, descs?.first, H) }
    }
    let rep = NSBitmapImageRep(cgImage: c.makeImage()!)
    guard let png = rep.representation(using: .png, properties: [:]) else { throw Fail("NO_PNG") }
    try png.write(to: URL(fileURLWithPath: im.out))
  }
}

@main struct Main {
  static func main() async {
    let a = CommandLine.arguments
    do {
      switch a.count > 1 ? a[1] : "" {
      case "locales":
        let n = { (l: Locale) in l.identifier.replacingOccurrences(of: "-", with: "_") }
        try printJSON(["supported": await SpeechTranscriber.supportedLocales.map(n), "installed": await SpeechTranscriber.installedLocales.map(n)])
      case "install" where a.count == 3:
        let t = try await makeTranscriber(a[2])
        if let req = try await AssetInventory.assetInstallationRequest(supporting: [t]) { try await req.downloadAndInstall() }
        try printJSON(["ok": true])
      case "transcribe" where a.count == 4: try await transcribe(a[2], a[3])
      case "render" where a.count == 3: try render(a[2])
      case "logo" where a.count == 4: try logo(a[2], a[3])
      case "thumb" where a.count == 4: try save(try loadImage(a[2], 400), a[3], jpeg: true)
      case "pdftext" where a.count == 3:
        guard let d = PDFDocument(url: URL(fileURLWithPath: a[2])) else { throw Fail("BAD_PDF") }
        try printJSON(["text": d.string ?? "", "pages": d.pageCount])
      default: throw Fail("USAGE")
      }
    } catch {
      FileHandle.standardError.write("\(error)".data(using: .utf8)!)
      exit(1)
    }
  }
}
