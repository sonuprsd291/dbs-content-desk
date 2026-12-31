import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { ROOT } from "./db.ts";
import { goOn, signalNow } from "./stop.ts";
import { BROWSER } from "./toolpath.ts";
import { mapTime, toSegments, total, type Line, type Word } from "./cut.ts";
import { bright, endCard, keyWord, type Brand } from "./design.ts";

const exec = promisify(execFile);
if (BROWSER) process.env.HYPERFRAMES_BROWSER_PATH ||= BROWSER;
const KIT = path.join(ROOT, "bin", "mediakit");
const FONT = path.join(ROOT, "public", "fonts", "PlusJakartaSans.ttf");
const W = 1080, H = 1920;

export async function sh(cmd: string, args: string[], timeout = 15 * 60_000) {
  goOn();
  try {
    return (await exec(cmd, args, { maxBuffer: 64e6, timeout, signal: signalNow() })).stdout;
  } catch (e: any) {
    goOn();
    throw new Error(String(e.stderr || e.message).trim().split("\n").slice(-3).join(" ").slice(0, 400));
  }
}
export const kit = (...a: string[]) => sh(KIT, a);
export const ff = (...a: string[]) => sh("ffmpeg", ["-hide_banner", "-v", "error", "-y", ...a]);

export const kitReady = () => existsSync(KIT);
export const locales = async () => JSON.parse(await sh(KIT, ["locales"])) as { supported: string[]; installed: string[] };
export const installLocale = (id: string) => sh(KIT, ["install", id], 30 * 60_000);

export async function probe(file: string) {
  const j = JSON.parse(await sh("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", file]));
  const v = j.streams.find((s: any) => s.codec_type === "video" && !s.disposition?.attached_pic);
  const a = j.streams.find((s: any) => s.codec_type === "audio");
  return { video: !!v, audio: !!a, hdr: ["arib-std-b67", "smpte2084"].includes(v?.color_transfer), duration: Number(j.format.duration) || 0 };
}

/** One clean, steady copy to cut from. Browser recordings often have no length and uneven frames. */
export async function normalise(src: string, out: string) {
  const p = await probe(src).catch(() => { throw new Error("We could not open this file. It may be damaged or not a video. Choose another one."); });
  if (!p.video && !p.audio) throw new Error("This file has no video or sound we can read.");
  let input = src, tmp = "";
  if (p.hdr) {
    // iPhone HDR would look grey after a plain convert, so Apple's own converter handles the colours.
    tmp = out + ".sdr.mov";
    await sh("avconvert", ["--source", src, "--output", tmp, "--preset", "Preset1920x1080", "--replace"]);
    input = tmp;
  }
  const args = ["-i", input];
  if (!p.audio) args.push("-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo");
  if (p.video) args.push("-map", "0:v:0", "-vf", `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,fps=30`, "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-pix_fmt", "yuv420p");
  args.push("-map", p.audio ? "0:a:0" : "1:a:0", "-af", "aresample=async=1:first_pts=0", "-ar", "48000", "-ac", "2", "-c:a", "aac", "-b:a", "192k");
  if (!p.audio) args.push("-shortest");
  try { await ff(...args, "-movflags", "+faststart", out); } finally { if (tmp) await rm(tmp, { force: true }); }
  const n = await probe(out);
  return { video: p.video, audio: p.audio, duration: n.duration };
}

/** Only these parts of a clip, joined without a click in the sound. */
export async function keepParts(src: string, out: string, keep: { s: number; e: number }[]) {
  const g = keep.map((k, i) => `[0:v]trim=${k.s.toFixed(6)}:${k.e.toFixed(6)},setpts=PTS-STARTPTS[v${i}];[0:a]atrim=${k.s.toFixed(6)}:${k.e.toFixed(6)},asetpts=PTS-STARTPTS,afade=t=in:d=0.012,afade=t=out:st=${Math.max(0, k.e - k.s - 0.012).toFixed(3)}:d=0.012[a${i}]`);
  await ff("-i", src, "-filter_complex", `${g.join(";")};${keep.map((_, i) => `[v${i}][a${i}]`).join("")}concat=n=${keep.length}:v=1:a=1[v][a]`, "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out);
}
export async function transcribe(file: string, locale: string): Promise<Word[]> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "ch-"));
  try {
    const wav = path.join(dir, "a.wav");
    await ff("-i", file, "-vn", "-ac", "1", "-ar", "16000", wav);
    return JSON.parse(await sh(KIT, ["transcribe", wav, locale])).words;
  } finally { await rm(dir, { recursive: true, force: true }); }
}

export const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** Black or white text, whichever is easier to read on the colour. */
export const inkOn = (hex: string) => (1.05 / (lum(hex) + 0.05) >= (lum(hex) + 0.05) / 0.05 ? "#FFFFFF" : "#0E131A");

const renderImages = async (dir: string, images: object[], font = "") => {
  const spec = path.join(dir, "spec.json");
  await writeFile(spec, JSON.stringify({ font: font && existsSync(font) ? font : FONT, images }));
  await sh(KIT, ["render", spec]);
};
export async function drawImages(images: object[], font = "") {
  const dir = await mkdtemp(path.join(os.tmpdir(), "ch-"));
  try { await renderImages(dir, images, font); } finally { await rm(dir, { recursive: true, force: true }); }
}

const CAP = { h: 460, y: 1060 }; // caption band, clear of the app buttons at the bottom of a reel

export async function renderReel(o: { src: string; video: boolean; duration: number; lines: Line[]; title: string; brand: Brand; cta: string; cutPauses: boolean; out: string; cover: string }) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "ch-"));
  try {
    const on = o.lines.filter((l) => !l.off);
    let segs = o.cutPauses && on.length ? toSegments(o.lines, o.duration) : [{ s: 0, e: o.duration }];
    if (!o.cutPauses && o.lines.some((l) => l.off)) segs = keepAround(o.lines, o.duration);
    const len = total(segs);
    if (len < 0.5) throw new Error("Nothing is left in this reel. Turn at least one line back on.");
    const color = o.brand.main, ink = inkOn(color), BOX = "#0B0F14", key = bright(BOX, o.brand.accent, color);

    // Caption images with exact times
    const timed = on.map((l) => ({ s: mapTime(l.s, segs), e: mapTime(l.e + 0.15, segs), text: l.text.trim() })).filter((x) => x.text && x.e > x.s);
    const images: object[] = [{ out: path.join(dir, "blank.png"), w: W, h: CAP.h, layers: [] }];
    const capText = (text: string) => ({ type: "text", x: 70, y: 0, w: W - 140, h: CAP.h, text, size: o.video ? 74 : 84, minSize: 40, weight: 800, color: "#FFFFFF", align: "center", valign: "middle", ...(o.video ? { box: BOX, boxAlpha: 0.82, radius: 26, pad: 30, hi: key, hiWord: keyWord(text) } : { color: ink, pad: 10 }) });
    timed.forEach((x, i) => images.push({ out: path.join(dir, `c${i}.png`), w: W, h: CAP.h, layers: [capText(x.text)] }));
    images.push({ out: path.join(dir, "title.png"), w: W, h: 560, layers: o.title ? [{ type: "text", x: 70, y: 0, w: W - 140, h: 560, text: o.title, size: 88, minSize: 46, weight: 800, align: "center", valign: "middle", color: ink, ...(o.video ? { box: color, radius: 30, pad: 36 } : { pad: 6 }) }] : [] });
    if (!o.video) images.push({ out: path.join(dir, "bg.png"), w: W, h: H, bg: color, layers: [{ type: "text", x: 70, y: 1590, w: W - 140, h: 80, text: o.brand.name, size: 38, weight: 600, color: ink, alpha: 0.8, align: "center" }] });
    // A spoken reel closes on the brand and one clear ask. A person's own clip stays exactly as they cut it.
    const END = o.cutPauses && o.cta ? 1.6 : 0;
    if (END) images.push(endCard(o.brand, o.cta, path.join(dir, "end.png")));
    await renderImages(dir, images, o.brand.font);

    let list = "ffconcat version 1.0\n", at = 0;
    const add = (f: string, d: number) => { if (d > 0.001) list += `file '${f}'\nduration ${d.toFixed(4)}\n`; };
    timed.forEach((x, i) => {
      const end = Math.min(i + 1 < timed.length ? Math.max(timed[i + 1].s, x.s) : len, x.e + (i + 1 < timed.length && timed[i + 1].s - x.e < 0.3 ? 0.3 : 0));
      add("blank.png", x.s - at);
      add(`c${i}.png`, end - Math.max(at, x.s));
      at = Math.max(at, end);
    });
    add("blank.png", len - at + 0.2);
    list += "file 'blank.png'\n";
    await writeFile(path.join(dir, "caps.txt"), list);

    const args = ["-i", o.src, "-f", "concat", "-safe", "0", "-i", path.join(dir, "caps.txt"), "-loop", "1", "-framerate", "30", "-i", path.join(dir, "title.png")];
    if (!o.video) args.push("-loop", "1", "-framerate", "30", "-i", path.join(dir, "bg.png"));
    if (END) args.push("-loop", "1", "-framerate", "30", "-t", String(END), "-i", path.join(dir, "end.png"));
    const g: string[] = [];
    const n = segs.length;
    if (n > 1) g.push(`[0:a]asplit=${n}${segs.map((_, i) => `[as${i}]`).join("")}`);
    if (o.video && n > 1) g.push(`[0:v]split=${n}${segs.map((_, i) => `[vs${i}]`).join("")}`);
    segs.forEach((s, i) => {
      const d = s.e - s.s;
      // Tiny fades stop clicks where two parts join.
      g.push(`${n > 1 ? `[as${i}]` : "[0:a]"}atrim=${s.s}:${s.e},asetpts=PTS-STARTPTS,afade=t=in:d=0.012,afade=t=out:st=${Math.max(0, d - 0.012).toFixed(4)}:d=0.012[a${i}]`);
      if (o.video) g.push(`${n > 1 ? `[vs${i}]` : "[0:v]"}trim=${s.s}:${s.e},setpts=PTS-STARTPTS[v${i}]`);
    });
    if (o.video) g.push(`${segs.map((_, i) => `[v${i}][a${i}]`).join("")}concat=n=${n}:v=1:a=1[base][ac]`, "[ac]loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[aout]");
    else g.push(`${segs.map((_, i) => `[a${i}]`).join("")}concat=n=${n}:v=0:a=1[ac]`, "[ac]loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,asplit[aout][aw]", `[aw]showwaves=s=860x180:mode=cline:draw=full:rate=30:colors=${ink.replace("#", "0x")}[wave]`, "[3:v]scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[bg]", `[bg][wave]overlay=110:850:shortest=1[base]`);
    g.push("[1:v]fps=30,format=rgba[caps]", `[base][caps]overlay=0:${CAP.y}:eof_action=pass[wc]`, "[2:v]format=rgba[ti]", `[wc][ti]overlay=0:240${o.video ? ":enable='lt(t,3.2)'" : ""}[main]`);
    if (END) g.push(`[main]trim=0:${len.toFixed(3)},setpts=PTS-STARTPTS,format=yuv420p,setsar=1,fps=30[m1]`, `[${o.video ? 3 : 4}:v]scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1,fps=30[m2]`, "[m1][m2]concat=n=2:v=1:a=0[vout]", `[aout]atrim=0:${len.toFixed(3)},apad=pad_dur=${END}[aend]`);
    // What the pictures themselves say about their colours wins over what the encoder is told, so it is set on the last picture.
    g.push(`${END ? "[vout]" : "[main]"}setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709[vtag]`);
    const vmap = "[vtag]", amap = END ? "[aend]" : "[aout]", all = len + END;
    await ff(...args, "-filter_complex", g.join(";"), "-map", vmap, "-map", amap, "-t", all.toFixed(3), "-r", "30",
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", o.out);
    await ff("-ss", String(Math.min(1, len / 2)), "-i", o.out, "-frames:v", "1", "-q:v", "3", o.cover);
    return all;
  } finally { await rm(dir, { recursive: true, force: true }); }
}

/** For the user's own clips: keep everything except lines they removed. */
function keepAround(lines: Line[], duration: number) {
  const segs: { s: number; e: number }[] = [];
  let at = 0;
  for (const l of lines.filter((x) => x.off)) { if (l.s - at > 0.1) segs.push({ s: at, e: l.s }); at = l.e; }
  if (duration - at > 0.1) segs.push({ s: at, e: duration });
  return segs;
}

/** Speech-to-text invents words in silence, so a silent clip is never sent to it. */
export const hasSound = async (f: string) => { const out = await sh("ffmpeg", ["-hide_banner", "-v", "error", "-i", f, "-vn", "-af", "astats=metadata=1:reset=0,ametadata=print:key=lavfi.astats.Overall.Peak_level:file=-", "-f", "null", "-"]); return Number(/.*Peak_level=(\S+)\s*$/.exec(out.trim())?.[1] ?? 0) > -45; };
