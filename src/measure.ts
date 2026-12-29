import { mkdtemp, readFile, rm } from "node:fs/promises";
import "./toolpath.ts";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import os from "node:os";
import path from "node:path";
import { probe, sh } from "./media.ts";

/** Facts read from the video file itself. Nothing here is a guess or an opinion. */
export type Facts = {
  length: number; wide: boolean; cuts: number[]; firstCut: number | null; shot: number; longest: number;
  sound: boolean; loud: number | null; quiet: number; bed: number | null; beat: number | null; cutsOnBeat: number | null; hits: number[];
};
const r1 = (x: number) => Math.round(x * 10) / 10;
const RATE = 8000, HOP = 80; // one sound level every 10 ms

/** Cut times from how much the picture changes between two frames. Cuts closer than 0.25 s count once. */
export function cutTimes(log: string, much = 0.22): number[] {
  const out: number[] = [];
  for (const m of log.matchAll(/pts_time:([\d.]+)\s+lavfi\.scene_score=([\d.]+)/g)) { const t = Number(m[1]); if (Number(m[2]) > much && t > 0.1 && (!out.length || t - out.at(-1)! >= 0.25)) out.push(t); }
  return out;
}
export function levels(pcm: Float32Array): number[] {
  const out: number[] = [];
  for (let i = 0; i + HOP <= pcm.length; i += HOP) { let s = 0; for (let j = i; j < i + HOP; j++) s += pcm[j] * pcm[j]; out.push(10 * Math.log10(s / HOP + 1e-10)); }
  return out;
}
/** Keeps drums and bass, drops most of the voice, so a beat under speech can still be found. */
export function lowPass(x: Float32Array): Float32Array { const k = Math.exp((-2 * Math.PI * 110) / RATE); let o = x; for (let n = 0; n < 3; n++) { const y = new Float32Array(o.length); let v = 0; for (let i = 0; i < o.length; i++) { v = (1 - k) * o[i] + k * v; y[i] = v; } o = y; } return o; }
const at = (s: number[], q: number) => (s.length ? [...s].sort((a, b) => a - b)[Math.min(s.length - 1, Math.floor(s.length * q))] : -100);

/** Beats a minute, only when the pulse is clear. Speech alone gives no steady pulse and returns null. */
export function tempo(lv: number[]): { bpm: number; phase: number } | null {
  const on = lv.map((x, i) => (i ? Math.max(0, Math.max(x, -60) - Math.max(lv[i - 1], -60)) : 0)), mean = on.reduce((a, b) => a + b, 0) / (on.length || 1), z = on.map((x) => x - mean);
  if (z.length < 800) return null;
  const power = z.reduce((a, b) => a + b * b, 0) || 1;
  const score = (lag: number) => { let s = 0; for (let i = lag; i < z.length; i++) s += z[i] * z[i - lag]; return s / power; };
  let best = 0, top = 0;
  for (let lag = 33; lag <= 100; lag++) { const s = score(lag) + 0.5 * score(lag * 2); if (s > top) { top = s; best = lag; } }
  if (top < 0.24) return null;
  let phase = 0, high = -1;
  for (let p = 0; p < best; p++) { let s = 0; for (let i = p; i < z.length; i += best) s += z[i]; if (s > high) { high = s; phase = p; } }
  return { bpm: Math.round(6000 / best), phase: phase / 100 };
}

/** Reads the file once: facts, a sheet of frames, and a picture of the sound. */
export async function measure(file: string, sheet = "", wave = ""): Promise<Facts> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "ch-m-"));
  try {
    const p = await probe(file), len = p.duration;
    if (!p.video) throw new Error("This file has no picture.");
    const size = JSON.parse(await sh("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "json", file])).streams[0];
    const log = path.join(dir, "cuts.txt"), raw = path.join(dir, "a.f32"), n = 20;
    // Five frames from the first three seconds, because that is where people decide. The rest evenly.
    const early = Math.min(3, len), every = Math.max(0.2, (len - early) / (n - 5));
    const g = ["[0:v]scale=270:480:force_original_aspect_ratio=decrease,split=2[a][b]", `[a]select='gte(scene,0)',metadata=print:key=lavfi.scene_score:file=${log}[cut]`,
      `[b]select='if(lt(t,${early}),isnan(prev_selected_t)+gte(t-prev_selected_t,0.7),gte(t-prev_selected_t,${every.toFixed(3)}))',pad=270:480:(ow-iw)/2:(oh-ih)/2:black,tile=${n / 2}x2[sheet]`];
    const args = ["-hide_banner", "-nostats", "-y", "-i", file, "-filter_complex", ""];
    const maps = ["-map", "[cut]", "-f", "null", "-", "-map", "[sheet]", "-frames:v", "1", "-q:v", "4", "-fps_mode", "vfr", sheet || path.join(dir, "s.jpg")];
    if (p.audio) {
      g.push(`[0:a]asplit=${wave ? 3 : 2}[x][y]${wave ? "[z]" : ""}`, "[x]ebur128[loud]", `[y]aresample=${RATE},aformat=sample_fmts=flt:channel_layouts=mono[pcm]`);
      maps.push("-map", "[loud]", "-f", "null", "-", "-map", "[pcm]", "-f", "f32le", raw);
      if (wave) { g.push("[z]aformat=channel_layouts=mono,showspectrumpic=s=1200x300:legend=0:scale=log:fscale=log:start=40:stop=12000:color=viridis[pic]"); maps.push("-map", "[pic]", "-frames:v", "1", wave); }
    }
    args[args.length - 1] = g.join(";");
    const said = (await promisify(execFile)("ffmpeg", [...args, ...maps], { maxBuffer: 64e6, timeout: 5 * 60_000 }).catch((e) => { throw new Error(String(e.stderr || e.message).trim().split("\n").slice(-2).join(" ").slice(0, 300)); })).stderr;
    const cuts = cutTimes(await readFile(log, "utf8").catch(() => "")).filter((t) => t < len - 0.1).map(r1);
    const marks = [0, ...cuts, len], shots = marks.slice(1).map((x, i) => x - marks[i]);
    const f: Facts = { length: r1(len), wide: size.width > size.height, cuts, firstCut: cuts[0] ?? null, shot: r1(len / shots.length), longest: r1(Math.max(...shots)), sound: p.audio, loud: null, quiet: 0, bed: null, beat: null, cutsOnBeat: null, hits: [] };
    if (!p.audio) return f;
    const b = await readFile(raw), pcm = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length - (b.length % 4)))), lv = levels(pcm);
    if (at(lv, 0.95) < -55) { f.sound = false; return f; }
    const i = /Integrated loudness:\s+I:\s+(-?[\d.]+) LUFS/.exec(said); f.loud = i ? Number(i[1]) : null;
    // The bed is what is still there in the quietest moments, compared with the loud ones (voice).
    f.bed = Math.round(at(lv, 0.9) - at(lv, 0.06));
    const still = at(lv, 0.9) - 35;
    f.quiet = Math.round((lv.filter((x) => x < still).length / lv.length) * 100);
    // Speech has a rhythm too, so a beat counts only when the drums and the whole sound agree on it.
    const t = tempo(levels(lowPass(pcm))), t2 = tempo(lv);
    if (t && t2 && Math.abs(t.bpm - t2.bpm) <= 3) { f.beat = t.bpm; const step = 60 / t.bpm; if (cuts.length >= 3) f.cutsOnBeat = Math.round((cuts.filter((c) => { const d = (((c - t.phase) % step) + step) % step; return Math.min(d, step - d) < 0.09; }).length / cuts.length) * 100); }
    // Sudden loud hits: sound effects, drops, claps.
    const top = at(lv, 0.97);
    for (let k = 12; k < lv.length; k++) if (lv[k] > top && lv[k] - Math.max(...lv.slice(k - 12, k - 2)) > 14 && (!f.hits.length || k / 100 - f.hits.at(-1)! > 0.6)) f.hits.push(r1(k / 100));
    return f;
  } finally { await rm(dir, { recursive: true, force: true }); }
}
