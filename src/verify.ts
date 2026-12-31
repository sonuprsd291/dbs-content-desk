// Looks at the finished file itself, the way a phone will play it, and says in plain words what is wrong with it.
// Everything is measured on this Mac. Nothing here trusts what the encoder was asked to do.
import { execFile } from "node:child_process";
import { open, rename, rm } from "node:fs/promises";
import { ff, sh } from "./media.ts";

export type Code = "frames" | "stutter" | "colour" | "loud" | "sound" | "start" | "length" | "still";
/** encode: only the file is written again. make: the video has to be drawn again. */
export type Problem = { code: Code; where: string; why: string; fix: "encode" | "make" };
export type Report = { ok: boolean; problems: Problem[]; at: string; /** The person looked at these and wants to keep them. */ kept?: Code[] };
export type Facts = {
  fps: number; /** Length of the picture, of the sound and of the file, in seconds. */ video: number; audio: number; file: number;
  /** When each picture is shown, in order. */ times: number[]; decoded: number;
  pix: string; field: string; range: string; space: string; transfer: string; primaries: string;
  hasAudio: boolean; rate: number; lufs: number; peak: number; /** The index of the file is at its start. */ fast: boolean;
  /** Part of the picture that still changes in the last second. Null: not looked at. */ moves: number | null;
};

/** A picture counts as changed where it differs by more than this, out of 255. */
const STEP = 16;
/** Compression alone changes fewer points than this between two equal pictures. */
export const STILL = 0.001;
export const HOLD = 1;
const clock = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;

/** What is wrong with a file, from what was measured. Pure, so every rule can be tested. */
export function judge(f: Facts): Problem[] {
  const out: Problem[] = [], add = (code: Code, where: string, why: string, fix: Problem["fix"] = "encode") => out.push({ code, where, why, fix }), one = 1 / f.fps, want = Math.round(f.video * f.fps);
  if (Math.abs(f.decoded - want) > 1) add("frames", "The whole video", `It has ${f.decoded} pictures and should have ${want}. Some are missing or doubled.`, "make");
  const bad = f.times.slice(1).flatMap((t, i) => (Math.abs(t - f.times[i] - one) > one * 0.15 ? [f.times[i]] : []));
  if (bad.length) add("stutter", bad.slice(0, 5).map(clock).join(", ") + (bad.length > 5 ? ` and ${bad.length - 5} more` : ""), "The movement stutters here. A picture is missing, doubled or late.", "make");
  const tags = [f.space, f.transfer, f.primaries].every((x) => x === "bt709") && f.range === "tv";
  if (f.pix !== "yuv420p" || !tags || f.field !== "progressive") add("colour", "The whole video", f.pix !== "yuv420p" ? "Some phones cannot play this kind of picture." : f.field !== "progressive" ? "The picture is stored in half lines, which look torn on a phone." : "The file does not say which colours it uses, so they can look pale or too strong.");
  if (!f.hasAudio) add("sound", "The whole video", "The file has no sound.", "make");
  else {
    if (f.video - f.audio > 0.05) add("sound", clock(f.audio), `The sound ends ${(f.video - f.audio).toFixed(1)} seconds before the picture.`);
    else if (f.rate !== 48_000) add("sound", "The whole video", "The sound is stored in a way that Instagram has to convert.");
    if (f.lufs < -15 || f.lufs > -13) add("loud", "The whole video", f.lufs <= -70 ? "Nothing can be heard." : f.lufs < -15 ? "It is quieter than other Reels." : "It is louder than other Reels, so the app that plays it turns it down.", f.lufs <= -70 ? "make" : "encode");
    else if (f.peak > -1) add("loud", "The loudest moment", "The sound can crackle on a phone.");
  }
  if (!f.fast) add("start", "The start", "It starts slowly on the internet, because the whole file has to load first.");
  if (Math.abs(f.file - Math.max(f.video, f.audio)) > one + 0.001 || (f.hasAudio && f.audio - f.video > one + 0.001)) add("length", "The end", "The picture, the sound and the file do not have the same length.");
  if (f.moves !== null && f.moves > STILL) add("still", `The last ${HOLD} second`, "The closing card still moves when the video ends, so it is harder to read.", "make");
  return out;
}

/** What ffmpeg writes about a file. It reports measurements as messages, not as output. */
const said = (args: string[]) => new Promise<string>((ok, no) => execFile("ffmpeg", ["-hide_banner", "-nostats", ...args], { maxBuffer: 64e6, timeout: 10 * 60_000 }, (e, _, err) => (e ? no(new Error(String(err).trim().split("\n").slice(-2).join(" ").slice(0, 300))) : ok(String(err)))));
/** How loud the finished sound is for the ear, and its highest point between two samples. */
export async function loudOf(file: string) {
  const t = (await said(["-i", file, "-map", "0:a:0", "-af", "ebur128=peak=true:framelog=quiet", "-f", "null", "-"])).split("Summary:").at(-1)!, n = (r: RegExp) => { const x = r.exec(t)?.[1]; return x === undefined || /inf|nan/.test(x) ? -99 : Number(x); };
  return { lufs: n(/\bI:\s+(\S+) LUFS/), peak: n(/\bPeak:\s+(\S+) dBFS/) };
}
/** The part of the points that differ between two small grey pictures. */
export const changed = (a: Uint8Array, b: Uint8Array) => { let n = 0; const all = Math.min(a.length, b.length); for (let i = 0; i < all; i++) if (Math.abs(a[i] - b[i]) > STEP) n++; return all ? n / all : 1; };
export const SMALL = { w: 192, h: 340 };
/** Small grey pictures of a part of the video, one after another. */
export async function greys(file: string, fps = 0, from = 0) {
  const { w, h } = SMALL, one = w * h, raw = await new Promise<Buffer>((ok, no) => execFile("ffmpeg", ["-v", "error", ...(from > 0 ? ["-ss", from.toFixed(3)] : []), "-i", file, "-an", "-vf", `${fps ? `fps=${fps},` : ""}scale=${w}:${h}:flags=area,format=gray`, "-f", "rawvideo", "-"], { encoding: "buffer", maxBuffer: 1e9, timeout: 10 * 60_000 }, (e, o) => (e ? no(e) : ok(o))));
  return Array.from({ length: Math.floor(raw.length / one) }, (_, i) => raw.subarray(i * one, (i + 1) * one));
}
/** The boxes of an mp4 in order. The index has to come before the pictures and the sound. */
async function indexFirst(file: string) {
  const f = await open(file); try { const size = (await f.stat()).size, b = Buffer.alloc(16);
    for (let at = 0; at + 8 <= size;) { await f.read(b, 0, 16, at); const name = b.toString("latin1", 4, 8), n = b.readUInt32BE(0), len = n === 1 ? Number(b.readBigUInt64BE(8)) : n; if (name === "moov") return true; if (name === "mdat" || len < 8) return false; at += len; }
    return false; } finally { await f.close(); }
}
export async function measure(file: string, still: boolean): Promise<Facts> {
  // The slow looks at the file do not need each other, so they run side by side.
  const quick = sh("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,pix_fmt,field_order,color_range,color_space,color_transfer,color_primaries,r_frame_rate,duration,sample_rate:format=duration", "-of", "json", file]), counted = sh("ffprobe", ["-v", "error", "-threads", "4", "-select_streams", "v:0", "-count_frames", "-show_entries", "stream=nb_read_frames", "-of", "csv=p=0", file]), loud = loudOf(file).catch(() => null); counted.catch(() => {});
  const j = JSON.parse(await quick);
  const v = j.streams.find((x: any) => x.codec_type === "video"), a = j.streams.find((x: any) => x.codec_type === "audio"); if (!v) throw new Error("The finished video has no picture.");
  const [p, q] = String(v.r_frame_rate).split("/").map(Number), fps = p / (q || 1);
  const times = (await sh("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "packet=pts_time", "-of", "csv=p=0", file])).split("\n").map((x) => parseFloat(x)).filter(Number.isFinite).sort((x, y) => x - y);
  const heard = a ? await loud : { lufs: -99, peak: -99 }; if (!heard) throw new Error("The sound of the finished video could not be measured."); const { lufs, peak } = heard, video = Number(v.duration); let moves: number | null = null;
  if (still && video > HOLD + 0.5) { const end = await greys(file, 0, Math.max(0, video - HOLD - 0.5)), last = end.at(-1), back = end.at(-1 - Math.round(HOLD * fps)); moves = last && back ? changed(last, back) : 1; }
  return { fps, video, audio: Number(a?.duration ?? 0), file: Number(j.format.duration), times, decoded: parseInt(await counted, 10), pix: v.pix_fmt, field: v.field_order ?? "", range: v.color_range ?? "", space: v.color_space ?? "", transfer: v.color_transfer ?? "", primaries: v.color_primaries ?? "", hasAudio: !!a, rate: Number(a?.sample_rate ?? 0), lufs, peak, fast: await indexFirst(file), moves };
}
/** still: this video ends on a closing card, which has to stand still. */
export async function verify(file: string, still = true): Promise<Report> {
  const problems = judge(await measure(file, still)); return { ok: !problems.length, problems, at: new Date().toISOString() };
}

const TAGS = ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"];
/** Writes only the file again: colours, loudness, length and the index at the start. The pictures stay as they were drawn. */
export async function encodeAgain(file: string, codes: Code[]) {
  const f = await measure(file, false), tmp = `${file}.fixing.mp4`, picture = codes.includes("colour"), sound = f.hasAudio && codes.some((x) => ["loud", "sound", "length"].includes(x));
  // An untagged file is taken as HD colour, which is what every picture here is drawn in.
  const seen = `setparams=range=${f.range === "pc" ? "pc" : "tv"}:color_primaries=bt709:color_trc=bt709:colorspace=bt709`, need = -14 - f.lufs, quiet = f.lufs <= -70;
  const filter = `${quiet || !codes.includes("loud") ? "" : `volume=${need.toFixed(2)}dB,`}aresample=192000,alimiter=limit=0.8:level=false:attack=2:release=60,aresample=48000,apad,atrim=0:${f.video.toFixed(4)}`;
  try {
    await ff("-i", file, "-map", "0:v:0", ...(f.hasAudio ? ["-map", "0:a:0"] : []),
      ...(picture ? ["-vf", `${f.field && f.field !== "progressive" ? "yadif," : ""}${seen},scale=out_range=tv:out_color_matrix=bt709,format=yuv420p`, "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-bf", "2", ...TAGS] : ["-c:v", "copy"]),
      ...(sound ? ["-af", filter, "-c:a", "aac", "-b:a", "192k", "-ar", "48000"] : f.hasAudio ? ["-c:a", "copy"] : []), "-movflags", "+faststart", tmp);
    await rename(tmp, file);
  } finally { await rm(tmp, { force: true }); }
}
