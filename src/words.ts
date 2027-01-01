// When every word of a voice is really said. The Mac's own speech reader listens, free and in a second or two,
// so captions, faces and pictures change exactly at the word and never run ahead of the voice or behind it.
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { Word } from "./cut.ts";
import { MODEL } from "./hear.ts";
import { ff, sh, transcribe } from "./media.ts";
import { pickLocale } from "./pipeline.ts";
import { joined, pauses, type Gap } from "./voice.ts";

const HINDI: Record<string, string> = { क: "k", ख: "k", ग: "g", घ: "g", ङ: "n", च: "c", छ: "c", ज: "j", झ: "j", ञ: "n", ट: "t", ठ: "t", ड: "d", ढ: "d", ण: "n", त: "t", थ: "t", द: "d", ध: "d", न: "n", प: "p", फ: "f", ब: "b", भ: "b", म: "m", य: "y", र: "r", ल: "l", व: "v", श: "s", ष: "s", स: "s", ह: "h", "ं": "n", "ँ": "n" };
const plain = (w: string) => w.toLowerCase().replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966)).replace(/[^\p{L}\p{N}\p{M}]/gu, "");
/** How a word sounds, by its consonants only, the same for Roman and Hindi letters: enquiry and inquiry, kharcha and खर्चा. */
export function sound(w: string) {
  const t = plain(w).normalize("NFC"); if (/^\d+$/.test(t)) return t;
  const s = /[\u0900-\u097f]/.test(t) ? t.replace(/[डढ]\u093c|\u095c|\u095d/g, "र").replace(/./gu, (c) => HINDI[c] ?? (/\d/.test(c) ? c : ""))
    : t.replace(/ph/g, "f").replace(/([kgcjtdbs])h/g, "$1").replace(/ck/g, "k").replace(/c(?=[eiy])/g, "s").replace(/g(?=[eiy])/g, "j").replace(/tion|sion/g, "sn").replace(/c(?!h)/g, (c, i, all) => (w.toLowerCase().includes("ch") && all[i] === "c" ? "c" : "k")).replace(/q/g, "k").replace(/x/g, "ks").replace(/z/g, "j").replace(/w/g, "v").replace(/(?<=.)y/g, "").replace(/[aeiou]/g, "");
  return s.replace(/(.)\1+/gu, "$1");
}
const far = (a: string, b: string) => { let row = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; } return row[b.length]; };
type W = { t: string; k: string };
export type Sounded = W;
export const sounded = (t: string): W => ({ t: plain(t), k: sound(t) });
/** Over zero: the same word, also when it is spelled in another way or in Hindi letters. */
export const alike = (a: W, b: W) => same(a, b);
const same = (a: W, b: W) => { if (a.t && a.t === b.t) return 1; if (!a.k || !b.k) return -0.7; if (a.k === b.k) return 0.9; const n = Math.max(a.k.length, b.k.length), r = 1 - far(a.k, b.k) / n; return n >= 3 && r >= 0.6 ? r * 0.8 : -0.7; };

type Line = { s: number; e: number; text: string };
/** Puts what was heard next to what was written and gives every written word its time. null when too little of it fits. */
export function timed<T extends Line>(lines: T[], heard: Word[], gaps: Gap[], length: number): (T & { words: Word[] })[] | null {
  const own = lines.flatMap((l, n) => l.text.split(/\s+/).filter(Boolean).map((t) => ({ raw: t, n, t: plain(t), k: sound(t) }))), ear = heard.map((w) => ({ ...w, t: plain(w.t), k: sound(w.t) })).filter((w) => w.t);
  if (!own.length || !ear.length) return null;
  const N = own.length, M = ear.length, best = Array.from({ length: N + 1 }, () => new Float32Array(M + 1)), way = Array.from({ length: N + 1 }, () => new Uint8Array(M + 1)), SKIP = -0.35;
  for (let i = 1; i <= N; i++) { best[i][0] = i * SKIP; way[i][0] = 1; } for (let j = 1; j <= M; j++) { best[0][j] = j * SKIP; way[0][j] = 2; }
  for (let i = 1; i <= N; i++) for (let j = 1; j <= M; j++) { const d = best[i - 1][j - 1] + same(own[i - 1], ear[j - 1]), u = best[i - 1][j] + SKIP, l = best[i][j - 1] + SKIP; const top = Math.max(d, u, l); best[i][j] = top; way[i][j] = top === d ? 0 : top === u ? 1 : 2; }
  const at: ({ s: number; e: number } | null)[] = Array(N).fill(null); let i = N, j = M, hit = 0;
  while (i > 0 || j > 0) { const w = way[i][j]; if (w === 0) { if (same(own[i - 1], ear[j - 1]) > 0) { at[i - 1] = { s: ear[j - 1].s, e: ear[j - 1].e }; hit++; } i--; j--; } else if (w === 1) i--; else j--; }
  if (hit / N < 0.55) return null;
  // A word that seems to begin in a pause begins where the pause ends.
  const quiet = gaps.filter((g) => g.e - g.s >= 0.1), after = (t: number) => { const g = quiet.find((g) => t >= g.s - 0.06 && t < g.e); return g ? Math.min(length, g.e) : t; }, before = (t: number, s: number) => { const g = quiet.find((g) => g.s > s + 0.04 && g.s < t && g.e >= t - 0.06); return g ? g.s : t; };
  for (const x of at) if (x) { x.s = after(x.s); x.e = Math.max(x.s + 0.04, before(x.e, x.s)); }
  // Words that were not recognised share the time between their neighbours, by length and without the pauses.
  for (let a = 0; a < N; a++) if (!at[a]) {
    let z = a; while (z < N && !at[z]) z++; const from = a ? at[a - 1]!.e : 0, to = z < N ? at[z]!.s : length, free: [number, number][] = []; let p = from;
    for (const g of quiet) { if (g.e <= from || g.s >= to) continue; if (g.s > p) free.push([p, g.s]); p = Math.max(p, g.e); } if (p < to) free.push([p, to]); if (!free.length) free.push([from, Math.max(from, to)]);
    const room = free.reduce((x, [m, n]) => x + n - m, 0), all = own.slice(a, z).reduce((x, w) => x + w.raw.length + 1, 0), spot = (x: number) => { let left = x * room; for (const [m, n] of free) { if (left < n - m + 1e-6) return m + left; left -= n - m; } return free.at(-1)![1]; }; let run = 0;
    for (let q = a; q < z; q++) { const s = spot(run / all); run += own[q].raw.length + 1; at[q] = { s, e: Math.max(s, spot(run / all) - 0.001) }; } a = z - 1;
  }
  let last = 0; for (const x of at) { x!.s = Math.max(last, x!.s); x!.e = Math.max(x!.s, x!.e); last = x!.s; }
  const out = lines.map((l, n) => { const w = own.flatMap((x, q) => (x.n === n ? [{ t: x.raw, s: at[q]!.s, e: at[q]!.e }] : [])); return w.length ? { ...l, s: w[0].s, e: Math.max(w[0].s + 0.1, w.at(-1)!.e), words: w } : { ...l, words: [] as Word[] }; });
  // A line ends where the sound ends, and the next one starts where it comes back. A soft last sound belongs to the word before it.
  out.forEach((a, n) => {
    const b = out[n + 1], w = a.words.at(-1), from = w ? w.s + 0.05 : a.e, to = b ? b.words[0]?.s ?? b.s : length;
    // After the very last line only a real silence counts: a short gap with sound behind it stands before the last word, not after it.
    const g = gaps.filter((g) => g.s >= from && g.s < to + 0.02 && (b || g.e >= length - 0.12 || g.e - g.s >= 0.45)).sort((x, y) => Math.min(y.e, to + 0.1) - y.s - (Math.min(x.e, to + 0.1) - x.s))[0]; a.e = g ? g.s : Math.max(from, to); if (w) w.e = a.e;
    if (b && g) { b.s = Math.max(g.e, Math.min(b.s, g.e)); if (b.words[0]) { b.words[0].s = b.s; b.words[0].e = Math.max(b.words[0].e, b.s + 0.04); } } else if (b) b.s = Math.max(a.e, b.s);
  });
  return out;
}
/** What Whisper hears, with a time for each word. For a language the Mac has no speech reader for. */
async function whisper(file: string, language: string): Promise<Word[]> {
  if (!existsSync(MODEL)) return []; const dir = await mkdtemp(path.join(os.tmpdir(), "ch-words-")), wav = path.join(dir, "a.wav");
  try {
    await ff("-i", file, "-vn", "-ac", "1", "-ar", "16000", wav); await sh("whisper-cli", ["-m", MODEL, "-l", language === "english" ? "en" : "hi", "-np", "-ml", "1", "-sow", "-oj", "-of", path.join(dir, "a"), wav], 5 * 60_000);
    return JSON.parse(await readFile(path.join(dir, "a.json"), "utf8")).transcription.map((x: any) => ({ t: x.text, s: x.offsets.from / 1000, e: x.offsets.to / 1000 })).filter((x: Word) => /[\p{L}\p{N}]/u.test(x.t));
  } finally { await rm(dir, { recursive: true, force: true }); }
}
/** Gives the lines of a voice their real times and the time of every word. Lines stay as they are when nothing can be heard. */
export async function exact<T extends Line>(file: string, lines: T[], language: string, length: number): Promise<(T & { words: Word[] })[]> {
  const gaps = joined(await pauses(file)), was = lines.map((l) => ({ ...l, words: [] as Word[] })); // without real times, captions share the line by word length
  for (const listen of [async () => { const loc = await pickLocale(language); return loc.id ? transcribe(file, loc.id) : []; }, () => whisper(file, language)]) {
    try { const out = timed(lines, await listen(), gaps, length); if (out) return out; } catch (e: any) { console.error("Word times:", e?.message ?? e); }
  }
  return was;
}
