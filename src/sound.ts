// The sound of a brand: a quiet tune under the voice and small effects, all calculated here. It costs nothing and belongs to nobody else.
// Each world has its own instruments, beat and scale. The brand's own number sets key, speed and melody, so two brands never sound alike.
import { writeFile } from "node:fs/promises";

export const RATE = 48_000;
export type Stereo = { l: Float32Array; r: Float32Array };
export type Mood = { t: number; mood: string };
export type Effect = "tick" | "pop" | "thud" | "whoosh" | "pen";
/** How loud the tune is under the voice, and how loud the brand's own closing notes are. The voice itself is at -14. */
export const BED = -23, SIGN = -18;
const TAU = Math.PI * 2, blank = (s: number): Stereo => ({ l: new Float32Array(Math.ceil(s * RATE)), r: new Float32Array(Math.ceil(s * RATE)) });
/** Always the same numbers for the same seed, so a video that is made again sounds the same. */
export const dice = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);

// ---------- instruments ----------
type Out = { s: Stereo; rnd: () => number };
type Partial_ = [times: number, loud: number, dies: number];
/** Something that is struck and rings: bars, bells, bowls, drops. bend moves the pitch while it dies. */
function ring(o: Out, at: number, f: number, vel: number, parts: Partial_[], pan = 0, attack = 0.0015, bend = 0) {
  const from = Math.max(0, Math.round(at * RATE)), gl = Math.sqrt((1 - pan) / 2), gr = Math.sqrt((1 + pan) / 2), up = Math.max(1, attack * RATE);
  for (const [m, a, d] of parts) {
    if (f * m > 15_000) continue; const n = Math.min(o.s.l.length - from, Math.ceil((6.5 / d) * RATE)), fall = Math.exp(-d / RATE); let ph = 0, env = a * vel;
    if (!bend) { const w = (TAU * f * m) / RATE, k = 2 * Math.cos(w); let y1 = 0, y2 = -Math.sin(w); for (let i = 0; i < n; i++) { const y = i ? k * y1 - y2 : 0; y2 = i ? y1 : y2; y1 = y; const v = y * env * (i < up ? i / up : 1); env *= fall; o.s.l[from + i] += v * gl; o.s.r[from + i] += v * gr; } }
    else for (let i = 0; i < n; i++) { ph += (TAU * f * m * (1 + bend * Math.exp((-i / RATE) * 22))) / RATE; const v = Math.sin(ph) * env * (i < up ? i / up : 1); env *= fall; o.s.l[from + i] += v * gl; o.s.r[from + i] += v * gr; }
  }
}
/** A plucked string: a short noise that runs around in a loop as long as the string. soft makes it darker, hold makes it ring longer. */
function pluck(o: Out, at: number, f: number, vel: number, soft: number, hold: number, pan = 0) {
  const from = Math.max(0, Math.round(at * RATE)), P = RATE / f - 0.5, N = Math.max(2, Math.floor(P)), c = (1 - (P - N)) / (1 + (P - N)), buf = new Float32Array(N), gl = Math.sqrt((1 - pan) / 2), gr = Math.sqrt((1 + pan) / 2); let lp = 0, mean = 0;
  for (let i = 0; i < N; i++) { lp += (o.rnd() * 2 - 1 - lp) * (1 - soft * 0.86); buf[i] = lp; mean += lp / N; } let top = 0; for (let i = 0; i < N; i++) { buf[i] -= mean; top = Math.max(top, Math.abs(buf[i])); }
  const keep = Math.exp(-6.9 / (hold * f)), n = Math.min(o.s.l.length - from, Math.ceil(hold * 1.1 * RATE)); let prev = 0, a1 = 0, a2 = 0;
  for (let i = 0; i < n; i++) { const k = i % N, x = buf[k], y = (x + prev) * 0.5 * keep, z = c * y + a1 - c * a2; prev = x; a1 = y; a2 = z; buf[k] = z; const v = (x / (top || 1)) * vel * Math.min(1, i / 40) * (i > n - 2400 ? (n - i) / 2400 : 1); o.s.l[from + i] += v * gl; o.s.r[from + i] += v * gr; }
}
/** Long soft tones, two for each note a little apart. bright sets how many overtones are heard. */
function pad(o: Out, at: number, dur: number, f: number, vel: number, bright = 0.35, attack = 0.7) {
  const from = Math.max(0, Math.round(at * RATE)), n = Math.min(o.s.l.length - from, Math.ceil((dur + 0.9) * RATE));
  for (const [det, side] of [[0.9985, 0], [1.0016, 1]] as const) for (let h = 1; h <= 5; h++) {
    if (f * h > 6000) break; const a = (vel * bright ** (h - 1)) / h, w = (TAU * f * h * det) / RATE, k = 2 * Math.cos(w), ch = side ? o.s.r : o.s.l, other = side ? o.s.l : o.s.r; let y1 = Math.sin(-w), y2 = Math.sin(-2 * w);
    for (let i = 0; i < n; i++) { const y = k * y1 - y2; y2 = y1; y1 = y; const t = i / RATE, e = Math.min(1, t / attack) * Math.min(1, Math.max(0, (dur + 0.9 - t) / 0.9)), v = y * a * e * e; ch[from + i] += v; other[from + i] += v * 0.35; }
  }
}
/** A wooden flute with breath in it. */
function flute(o: Out, at: number, dur: number, f: number, vel: number, pan = 0.15) {
  const from = Math.max(0, Math.round(at * RATE)), n = Math.min(o.s.l.length - from, Math.ceil((dur + 0.25) * RATE)), gl = Math.sqrt((1 - pan) / 2), gr = Math.sqrt((1 + pan) / 2); let ph = 0, b1 = 0, b2 = 0; const q = (TAU * f * 2) / RATE;
  for (let i = 0; i < n; i++) { const t = i / RATE, e = Math.min(1, t / 0.13) * Math.min(1, Math.max(0, (dur + 0.25 - t) / 0.25)); ph += (TAU * f * (1 + 0.0045 * Math.min(1, t / 0.5) * Math.sin(TAU * 4.8 * t) - 0.02 * Math.exp(-t * 26))) / RATE; const x = o.rnd() * 2 - 1; b1 += q * (x - b1 * 0.35 - b2); b2 += q * b1; const v = (Math.sin(ph) + 0.22 * Math.sin(2 * ph) + 0.07 * Math.sin(3 * ph) + b1 * 0.035) * vel * e; o.s.l[from + i] += v * gl; o.s.r[from + i] += v * gr; }
}
/** Noise through a filter: shakers, paper, cloth, leaves, air. low and high are the edges of what is heard; to slides the upper edge. */
function hiss(o: Out, at: number, dur: number, vel: number, low: number, high: number, shape: (x: number) => number = (x) => Math.exp(-x * 6), to = high, pan = 0) {
  const from = Math.max(0, Math.round(at * RATE)), n = Math.min(o.s.l.length - from, Math.ceil(dur * RATE)), gl = Math.sqrt((1 - pan) / 2), gr = Math.sqrt((1 + pan) / 2), kl = 1 - Math.exp((-TAU * low) / RATE); let a = 0, b = 0, c = 0;
  for (let i = 0; i < n; i++) { const x = i / n, kh = 1 - Math.exp((-TAU * (high + (to - high) * x)) / RATE), w = o.rnd() * 2 - 1; a += (w - a) * kh; b += (a - b) * kh; c += (b - c) * kl; const v = (b - c) * vel * shape(x) * Math.min(1, i / 60); o.s.l[from + i] += v * gl; o.s.r[from + i] += v * gr; }
}
const BAR: Partial_[] = [[1, 1, 6], [3.93, 0.28, 17], [9.4, 0.06, 40]], THUMB: Partial_[] = [[1, 1, 4.2], [2.0, 0.1, 7], [5.42, 0.16, 22], [8.9, 0.04, 40]], GLASS: Partial_[] = [[1, 1, 1.7], [2.76, 0.32, 2.8], [5.4, 0.13, 5], [8.93, 0.05, 9]], KEYS: Partial_[] = [[1, 1, 3.4], [2, 0.42, 5], [3, 0.2, 7.5], [4, 0.1, 11], [5, 0.05, 15]], CHIP: Partial_[] = [[1, 1, 9], [3, 0.3, 13], [5, 0.15, 18], [7, 0.07, 24]], LOW: Partial_[] = [[1, 1, 3.2], [2, 0.22, 6], [3, 0.06, 10]], SUB: Partial_[] = [[1, 1, 1.4], [2, 0.12, 3]];
const kick = (o: Out, t: number, v: number) => ring(o, t, 52, v, [[1, 1, 15]], 0, 0.002, 1.3), block = (o: Out, t: number, v: number, f = 920, pan = 0.25) => ring(o, t, f, v, [[1, 1, 60], [2.42, 0.4, 90]], pan), shake = (o: Out, t: number, v: number, pan = -0.3) => hiss(o, t, 0.075, v, 5200, 11_000, (x) => Math.sin(Math.PI * Math.min(1, x * 1.6)) * (1 - x), 11_000, pan);
const open_ = (o: Out, t: number, v: number, f = 78) => ring(o, t, f, v, [[1, 1, 7], [1.98, 0.2, 12]], -0.1, 0.002, 0.22), rim_ = (o: Out, t: number, v: number, f = 392) => { ring(o, t, f, v, [[1, 1, 17], [2.02, 0.55, 22], [3.01, 0.3, 30]], 0.12); hiss(o, t, 0.012, v * 0.5, 1800, 7000); };

/** A room around it, so nothing sounds dry. */
function room(s: Stereo, wet: number, size: number) {
  if (!wet) return; const n = s.l.length, run = (from: Float32Array, spread: number) => {
    const out = new Float32Array(n); for (const d of [1557, 1617, 1491, 1422]) { const D = d + spread, b = new Float32Array(D); let lp = 0; for (let i = 0, k = 0; i < n; i++) { const y = b[k]; lp += (y - lp) * 0.62; b[k] = from[i] * 0.25 + lp * size; if (++k === D) k = 0; out[i] += y; } }
    for (const d of [225, 556]) { const D = d + spread, b = new Float32Array(D); for (let i = 0, k = 0; i < n; i++) { const y = b[k], x = out[i]; out[i] = y - x; b[k] = x + y * 0.5; if (++k === D) k = 0; } } return out; };
  const L = run(s.l, 0), R = run(s.r, 23); for (let i = 0; i < n; i++) { s.l[i] += L[i] * wet; s.r[i] += R[i] * wet; }
}

// ---------- the tune of each world ----------
/** Chords as steps from the key note. */
const MAJ = { I: [0, 4, 7], ii: [2, 5, 9], iii: [4, 7, 11], IV: [5, 9, 12], V: [7, 11, 14], vi: [9, 12, 16], sus: [7, 12, 14], add: [0, 7, 14] }, MIN = { i: [0, 3, 7], III: [3, 7, 10], iv: [5, 8, 12], v: [7, 10, 14], VI: [8, 12, 15], VII: [10, 14, 17], i7: [0, 7, 10, 15], VI7: [8, 15, 19, 24], iv9: [5, 12, 15, 19], III7: [3, 10, 14, 19] };
type Song = { bpm: [number, number]; key: number; beats: number; scale: number[]; wet: number; size: number; chords: { neutral: number[][][]; problem: number[][][]; answer: number[][][] }; bar: (x: BarOf) => void; last: (o: Out, t: number, n: (i: number) => number, motif: number[]) => void };
type BarOf = { o: Out; t: number; b: number; key: number; chord: number[]; mood: string; n: number; kind: number; r: () => number; tune: number[]; scale: number[] };
const up = (key: number, c: number[], i: number) => key + c[((i % c.length) + c.length) % c.length] + 12 * Math.floor(i / c.length), step = (key: number, scale: number[], i: number) => key + scale[((i % scale.length) + scale.length) % scale.length] + 12 * Math.floor(i / scale.length);
const M = MAJ, m = MIN, FIVE = [0, 2, 4, 7, 9], MINOR5 = [0, 3, 5, 7, 10];
const SONGS: Record<string, Song> = {
  // Soft toys: a bouncing marimba.
  toy: { bpm: [100, 110], key: 60, beats: 4, scale: FIVE, wet: 0.16, size: 0.72, chords: { neutral: [[M.I, M.vi, M.IV, M.V], [M.I, M.iii, M.IV, M.sus]], problem: [[M.vi, M.iii, M.IV, M.iii], [M.vi, M.IV, M.ii, M.iii]], answer: [[M.IV, M.V, M.I, M.vi], [M.I, M.V, M.vi, M.IV]] },
    bar: ({ o, t, b, key, chord, mood, n, kind, r }) => { chord.forEach((k, i) => pad(o, t, b * 4, hz(key - (i ? 0 : 12) + k), i ? 0.04 : 0.08, 0.2, 0.3)); const low = mood === "problem", walk = [[0, 2, 1, 2, 3, 2, 1, 2], [0, 1, 2, 3, 2, 1, 2, 1], [0, 3, 2, 1, 0, 2, 3, 2]][kind];
      for (let i = 0; i < 8; i += low ? 2 : 1) if (low || i % 8 !== 7 || n % 2) ring(o, t + i * b * 0.5, hz(up(key + (low ? 0 : 12), chord, walk[i])), (i % 4 ? 0.2 : 0.3) * (0.85 + r() * 0.3), BAR, i % 2 ? 0.3 : -0.25);
      ring(o, t, hz(key - 24 + chord[0]), 0.5, LOW); ring(o, t + 2 * b, hz(key - 24 + (low ? chord[0] : chord[2] - (chord[2] > 11 ? 12 : 0))), 0.36, LOW); if (!low && n > 0) { for (let i = 0; i < 4; i++) shake(o, t + (i + 0.5) * b, 0.13); kick(o, t, 0.4); kick(o, t + 2 * b, 0.3); if (n % 4 === 3) block(o, t + 3.5 * b, 0.12, 1180); } },
    last: (o, t, n, q) => { q.forEach((x, i) => ring(o, t + i * 0.13, hz(n(x) + 12), 0.42, BAR, i % 2 ? 0.3 : -0.3)); ring(o, t + q.length * 0.13, hz(n(0) - 12), 0.4, LOW); [0, 4, 7].forEach((k) => pad(o, t + 0.1, 1.5, hz(n(0) + k), 0.07, 0.2, 0.15)); } },
  // Modern studio: warm electric piano, a soft beat with finger snaps and a round low note.
  studio: { bpm: [94, 104], key: 58, beats: 4, scale: FIVE, wet: 0.2, size: 0.74, chords: { neutral: [[[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 12, 14, 17]], [[5, 9, 12, 16], [4, 7, 11, 14], [2, 5, 9, 12], [7, 11, 14, 17]]], problem: [[[9, 12, 16, 19], [5, 9, 12, 16]], [[2, 5, 9, 12], [9, 12, 16, 19]]], answer: [[[5, 9, 12, 16], [7, 11, 14, 17], [0, 4, 7, 11], [9, 12, 16, 19]], [[0, 4, 7, 11], [5, 9, 12, 16], [2, 5, 9, 12], [7, 11, 14, 17]]] },
    bar: ({ o, t, b, key, chord, mood, n, kind, r, tune, scale }) => { const low = mood === "problem", at = low ? [0] : [[0, 1.5, 2.5], [0, 2.5], [0, 0.75, 2.5]][kind], bass = hz(key - 24 + (chord[0] > 6 ? chord[0] - 12 : chord[0])); pad(o, t, b * 4, hz(key - 12 + chord[0]), 0.06, 0.25, 0.5);
      at.forEach((i, j) => chord.forEach((k, q) => ring(o, t + i * b + q * 0.012, hz(key + k), (j ? 0.09 : 0.15) * (0.85 + r() * 0.3), KEYS, (q - 1.5) * 0.25, 0.004))); ring(o, t, bass, 0.42, LOW, 0, 0.006); if (!low) ring(o, t + 2.5 * b, bass, 0.26, LOW, 0, 0.006);
      if (!low && n > 0) { kick(o, t, 0.42); kick(o, t + 2 * b, 0.3); for (const i of [1, 3]) hiss(o, t + i * b, 0.06, 0.2, 1500, 5200, (x) => Math.exp(-x * 7), 5200, 0.12); for (let i = 0; i < 8; i++) shake(o, t + i * b * 0.5 + (i % 2 ? b * 0.05 : 0), i % 2 ? 0.07 : 0.04); if (n % 2) [2.5, 3, 3.5].forEach((i, k) => { if (r() < 0.75) ring(o, t + i * b, hz(step(key + 12, scale, tune[(n * 3 + k) % tune.length])), 0.12, KEYS, 0.3, 0.003); }); } },
    last: (o, t, n, q) => { [0, 4, 7, 11].forEach((k, i) => ring(o, t + i * 0.02, hz(n(0) + k), 0.2, KEYS, (i - 1.5) * 0.25, 0.004)); q.forEach((x, i) => ring(o, t + 0.12 + i * 0.15, hz(n(x) + 12), 0.3, KEYS, i % 2 ? 0.25 : -0.25, 0.003)); ring(o, t, hz(n(0) - 12), 0.45, LOW); pad(o, t + 0.1, 1.5, hz(n(0)), 0.07, 0.25, 0.15); } },
  // Folded paper: plucked short strings, a brush of paper and a wooden block.
  fold: { bpm: [108, 118], key: 62, beats: 4, scale: [0, 2, 4, 5, 7, 9, 11], wet: 0.12, size: 0.66, chords: { neutral: [[M.I, M.ii, M.V, M.I], [M.I, M.IV, M.ii, M.V]], problem: [[M.vi, M.ii, M.iii, M.vi], [M.ii, M.vi, M.IV, M.iii]], answer: [[M.I, M.IV, M.I, M.V], [M.IV, M.I, M.ii, M.V]] },
    bar: ({ o, t, b, key, chord, mood, n, kind, r, tune, scale }) => { const low = mood === "problem", s = 0.72, h = 0.34; chord.forEach((k, i) => pad(o, t, b * 4, hz(key - (i ? 0 : 12) + k), i ? 0.035 : 0.06, 0.62, 0.22)); pluck(o, t, hz(key - 12 + chord[0]), 0.5, s, 0.6); pluck(o, t + 2 * b, hz(key - 12 + chord[2] - (chord[2] > 11 ? 12 : 0)), 0.42, s, 0.55);
      for (const i of low ? [1, 3] : [1, 3, ...(kind === 1 ? [3.5] : kind === 2 ? [1.5] : [])]) for (const k of [0, 1, 2]) pluck(o, t + i * b + k * 0.008, hz(up(key, chord, k)), 0.17, s, h, (k - 1) * 0.35);
      if (!low && n % 2) [2, 2.5, 3, 3.5].forEach((i, k) => { if (r() < 0.8) pluck(o, t + i * b, hz(step(key + 12, scale, tune[(n * 2 + k) % tune.length])), 0.26, 0.45, 0.42, 0.25); }); for (let i = 0; i < 8; i++) hiss(o, t + i * b * 0.5, 0.05, i % 2 ? 0.05 : 0.09, 1800, 6500, (x) => (1 - x) ** 2, 6500, -0.2); if (!low) for (const i of [1, 3]) block(o, t + i * b, 0.13, 760 + 90 * kind); },
    last: (o, t, n, q) => { q.forEach((x, i) => pluck(o, t + i * 0.115, hz(n(x) + 12), 0.55, 0.5, 0.5, i % 2 ? 0.25 : -0.25)); [0, 4, 7].forEach((k) => { pluck(o, t + q.length * 0.115 + 0.02, hz(n(0) + k), 0.4, 0.6, 1.2); pad(o, t + 0.1, 1.5, hz(n(0) + k), 0.055, 0.62, 0.12); }); } },
  // Cloth dolls: a slow harp in threes.
  stitch: { bpm: [92, 104], key: 57, beats: 3, scale: FIVE, wet: 0.24, size: 0.78, chords: { neutral: [[M.I, M.vi, M.IV, M.I], [M.I, M.IV, M.I, M.V]], problem: [[M.vi, M.IV, M.vi, M.iii], [M.ii, M.vi, M.ii, M.iii]], answer: [[M.IV, M.I, M.V, M.I], [M.I, M.V, M.IV, M.I]] },
    bar: ({ o, t, b, key, chord, mood, n, kind, r, tune, scale }) => { const low = mood === "problem", w = [[0, 1, 2, 3, 2, 1], [0, 2, 1, 3, 2, 3], [0, 1, 3, 2, 3, 1]][kind]; pad(o, t, b * 3, hz(key - 12 + chord[0]), 0.09, 0.3, 0.5); pluck(o, t, hz(key - 12 + chord[0]), 0.42, 0.8, 2.2); for (let i = 0; i < 6; i += low ? 2 : 1) pluck(o, t + i * b * 0.5 + r() * 0.006, hz(up(key, chord, w[i])), (i ? 0.2 : 0.28) * (0.85 + r() * 0.3), 0.7, 1.5, (i - 2.5) * 0.14); if (!low && n % 4 === 2) ring(o, t + b, hz(step(key + 24, scale, tune[n % tune.length])), 0.1, THUMB, 0.35); },
    last: (o, t, n, q) => { [0, 4, 7, 12, 16].forEach((k, i) => pluck(o, t + i * 0.06, hz(n(0) + k), 0.4, 0.65, 2.4, (i - 2) * 0.2)); q.forEach((x, i) => ring(o, t + 0.34 + i * 0.19, hz(n(x) + 12), 0.26, THUMB, 0.2)); } },
  // Glass and gold: wide slow chords and single bells.
  glass: { bpm: [62, 72], key: 57, beats: 4, scale: MINOR5, wet: 0.42, size: 0.88, chords: { neutral: [[m.i7, m.VI7, m.III7, m.iv9], [m.i7, m.iv9, m.VI7, m.i7]], problem: [[m.i7, m.iv9], [m.iv9, m.i7]], answer: [[m.VI7, m.III7, m.VI7, m.i7], [m.III7, m.VI7, m.iv9, m.III7]] },
    bar: ({ o, t, b, key, chord, mood, n, kind, tune, scale }) => { chord.forEach((k, i) => pad(o, t + i * 0.05, b * 4, hz(key - (i ? 0 : 12) + k), i ? 0.055 : 0.1, 0.34, 1.1)); ring(o, t, hz(key - 24 + chord[0]), 0.5, SUB, 0, 0.03); const bells = mood === "problem" ? [2] : [[0.5, 2, 3.25], [1, 2.5], [0, 1.5, 3]][kind]; bells.forEach((i, k) => ring(o, t + i * b, hz(step(key + 24, scale, tune[(n * 3 + k) % tune.length])), 0.12, GLASS, k % 2 ? 0.5 : -0.45, 0.004)); if (mood === "problem") for (const i of [0, 0.4, 2, 2.4]) ring(o, t + i * b, 58, 0.16, [[1, 1, 12]], 0, 0.006); },
    last: (o, t, n, q) => { [0, 7, 14, 19].forEach((k) => pad(o, t, 1.6, hz(n(0) + k - 12), 0.09, 0.35, 0.12)); q.forEach((x, i) => ring(o, t + 0.05 + i * 0.21, hz(n(x) + 24), 0.24, GLASS, i % 2 ? 0.4 : -0.4, 0.003)); } },
  // Little machines: quick steps on small keys over a pulsing low note.
  parts: { bpm: [116, 126], key: 57, beats: 4, scale: MINOR5, wet: 0.14, size: 0.68, chords: { neutral: [[m.i, m.i, m.VI, m.VII], [m.i, m.III, m.VII, m.iv]], problem: [[m.i, m.i, m.iv, m.i], [m.iv, m.iv, m.i, m.v]], answer: [[m.VI, m.VII, m.i, m.III], [m.III, m.VII, m.VI, m.VII]] },
    bar: ({ o, t, b, key, chord, mood, n, kind, r }) => { const low = mood === "problem", w = [[0, 2, 4, 1, 3, 2, 4, 3], [0, 3, 1, 4, 2, 4, 1, 3], [4, 3, 2, 1, 0, 1, 2, 3]][kind]; for (let i = 0; i < 16; i += low ? 2 : 1) if (i % 4 === 0 || r() > 0.22) ring(o, t + i * b * 0.25, hz(up(key + 12, chord, w[i % 8])), (i % 4 ? 0.1 : 0.16) * (0.8 + r() * 0.4), CHIP, i % 2 ? 0.45 : -0.45); for (let i = 0; i < 8; i++) ring(o, t + i * b * 0.5, hz(key - 24 + chord[0]), i % 2 ? 0.2 : 0.36, [[1, 1, 8], [2, 0.3, 12]]); if (!low) { for (let i = 0; i < 4; i++) { if (n > 0) kick(o, t + i * b, 0.34); hiss(o, t + (i + 0.5) * b, 0.04, 0.09, 7000, 14_000, (x) => (1 - x) ** 3); } if (n % 2) hiss(o, t + 3 * b, 0.09, 0.12, 1500, 7000, (x) => (1 - x) ** 2, 7000, 0.1); } },
    last: (o, t, n, q) => { q.forEach((x, i) => ring(o, t + i * 0.09, hz(n(x) + 12), 0.34, CHIP, i % 2 ? 0.3 : -0.3)); ring(o, t + q.length * 0.09, hz(n(0) + 24), 0.24, KEYS); ring(o, t, hz(n(0) - 12), 0.5, LOW); [0, 7].forEach((k) => pad(o, t, 1.6, hz(n(0) + k), 0.06, 0.7, 0.03)); } },
  // Lacquered wood: struck strings over a drone, with two small drums.
  wood: { bpm: [90, 100], key: 62, beats: 4, scale: FIVE, wet: 0.2, size: 0.76, chords: { neutral: [[M.add, M.add, M.IV, M.add]], problem: [[M.vi, M.vi, M.ii, M.vi]], answer: [[M.I, M.IV, M.V, M.I]] },
    bar: ({ o, t, b, key, chord, mood, n, kind, r, tune, scale }) => { const low = mood === "problem"; for (const k of [0, 7]) pad(o, t, b * 4, hz(key - 12 + (low ? chord[0] - 12 : 0) + k), 0.05, 0.55, 0.35); for (const [i, k] of [[0, 0], [1, 7], [2, 12], [3, 12]]) pluck(o, t + i * b, hz(key - 24 + (low ? chord[0] : 0) + k), 0.2, 0.55, 2.6, (i - 1.5) * 0.2); const beat = low ? [0, 4] : [[0, 1.5, 2, 3, 4, 5, 6, 7], [0, 2, 3, 4, 6, 7], [0, 1, 2, 4, 5, 6.5]][kind]; for (const i of beat) i % 4 === 0 || i === 5 ? open_(o, t + i * b * 0.5, i ? 0.32 : 0.46, hz(key - 24)) : rim_(o, t + i * b * 0.5, 0.13 + r() * 0.05, hz(key + 5));
      for (let i = 0; i < 8; i++) { if (low ? i % 4 : r() < (i % 2 ? 0.5 : 0.15)) continue; const x = hz(step(key + 12, scale, tune[(n * 5 + i) % tune.length] - (low ? 3 : 0))), v = i % 4 ? 0.2 : 0.3; pluck(o, t + i * b * 0.5, x, v, 0.18, 1.1, 0.2); pluck(o, t + i * b * 0.5 + 0.004, x * 1.002, v * 0.7, 0.18, 1.1, -0.2); } },
    last: (o, t, n, q) => { q.forEach((x, i) => { pluck(o, t + i * 0.14, hz(n(x) + 12), 0.42, 0.18, 1.5, 0.2); pluck(o, t + i * 0.14 + 0.004, hz(n(x) + 12) * 1.002, 0.3, 0.18, 1.5, -0.2); }); open_(o, t, 0.5, hz(n(0) - 24)); open_(o, t + q.length * 0.14, 0.55, hz(n(0) - 24)); pluck(o, t + q.length * 0.14, hz(n(0) - 12), 0.4, 0.5, 2.6); [0, 7].forEach((k) => pad(o, t, 1.6, hz(n(0) - 12 + k), 0.07, 0.55, 0.12)); } },
  // Plants: a thumb piano, a breath of flute and leaves.
  grown: { bpm: [74, 84], key: 60, beats: 4, scale: FIVE, wet: 0.28, size: 0.8, chords: { neutral: [[M.I, M.IV, M.I, M.vi], [M.add, M.vi, M.IV, M.sus]], problem: [[M.vi, M.ii, M.vi, M.iii], [M.ii, M.vi, M.ii, M.vi]], answer: [[M.IV, M.I, M.V, M.I], [M.I, M.V, M.IV, M.I]] },
    bar: ({ o, t, b, key, chord, mood, n, kind, r, tune, scale }) => { const low = mood === "problem", w = [[0, 2, 1, 3, 2, 4, 3, 1], [0, 1, 3, 2, 4, 3, 2, 1], [0, 3, 2, 4, 1, 3, 2, 0]][kind]; pad(o, t, b * 4, hz(key - 12 + chord[0]), 0.075, 0.28, 0.9); for (let i = 0; i < 8; i += low ? 4 : 1) if (i === 0 || r() > 0.3) ring(o, t + i * b * 0.5 + r() * 0.008, hz(up(key, chord, w[i])), (i % 4 ? 0.2 : 0.28) * (0.8 + r() * 0.4), THUMB, i % 2 ? 0.35 : -0.3); if (!low) for (let i = 0; i < 4; i++) hiss(o, t + (i + 0.5) * b, 0.16, 0.05, 2600, 7000, (x) => Math.sin(Math.PI * x) ** 2, 7000, i % 2 ? 0.4 : -0.4);
      if (n % 4 === 1) flute(o, t + b, b * 2.6, hz(step(key + 12, scale, tune[n % tune.length])), 0.07); if (n % 4 === 2) flute(o, t, b * 2.2, hz(step(key + 12, scale, tune[(n + 3) % tune.length] - 1)), 0.06); },
    last: (o, t, n, q) => { q.forEach((x, i) => ring(o, t + i * 0.16, hz(n(x) + 12), 0.4, THUMB, i % 2 ? 0.3 : -0.3)); flute(o, t + 0.2, 1.5, hz(n(4) + 12), 0.08); pad(o, t, 1.5, hz(n(0) - 12), 0.12, 0.3, 0.1); } },
};
/** The few notes that end every video of this brand. */
export function motif(seed: number) { const r = dice(seed * 7919 + 17), shapes = [[0, 2, 4], [4, 2, 5], [2, 4, 5, 7], [0, 4, 2, 5], [5, 4, 7], [0, 2, 1, 5], [4, 5, 2, 7], [2, 0, 4, 5], [0, 5, 4, 7], [7, 4, 5]]; return shapes[Math.floor(r() * shapes.length)]; }
/** The time between two beats of a brand's tune in a video of this length. A bar always ends with the last word. */
export function stepOf(world: string, kind: number, seed: number, length: number) { const s = SONGS[world] ?? SONGS.toy, bpm = s.bpm[0] + (s.bpm[1] - s.bpm[0]) * dice(seed * 104729 + kind * 31 + 5)(), want = (60 / bpm) * s.beats; return length / Math.max(1, Math.round(length / want)) / s.beats; }
/** The tune under one video. It changes with the story at the next bar, stops with the last word and closes with the brand's own notes. */
export function tune(world: string, kind: number, seed: number, length: number, end: number, moods: Mood[] = [], sign = true): Stereo {
  const s = SONGS[world] ?? SONGS.toy, r = dice(seed * 104729 + kind * 31 + 5), o: Out = { s: blank(length + end), rnd: dice(seed + 99) }, bpm = s.bpm[0] + (s.bpm[1] - s.bpm[0]) * r(), key = s.key + Math.floor(r() * 7) - 3, set = Math.floor(r() * 4), line = Array.from({ length: 16 }, () => 0); let at = 2 + Math.floor(r() * 3);
  for (let i = 0; i < line.length; i++) { at = Math.min(7, Math.max(0, at + [-2, -1, -1, 1, 1, 2][Math.floor(r() * 6)])); line[i] = at; }
  // The beat is stretched by a few hundredths, so that a bar ends exactly with the last word.
  const want = (60 / bpm) * s.beats, bars = Math.max(1, Math.round(length / want)), b = length / bars / s.beats, moodAt = (t: number) => moods.findLast((x) => x.t <= t + b * s.beats * 0.5)?.mood ?? "neutral"; let since = 0, was = "";
  for (let n = 0; n < bars; n++) { const t = n * b * s.beats, now = moodAt(t), mood = now === "problem" || now === "answer" ? now : "neutral"; if (mood !== was) since = 0; was = mood; const all = s.chords[mood], chords = all[set % all.length]; s.bar({ o, t, b, key, chord: chords[since++ % chords.length], mood, n, kind: kind % 3, r, tune: line, scale: s.scale }); }
  // What still rings is let go before the closing notes.
  // Without them it rings out slowly while the closing card stands still.
  const cut = Math.round((length + (sign ? 0.05 : Math.max(0.05, end - 0.3))) * RATE), fade = (sign ? 0.35 : Math.max(0.35, end - 0.3)) * RATE; for (let i = Math.max(0, cut - fade); i < o.s.l.length; i++) { const k = Math.max(0, Math.min(1, (cut - i) / fade)); o.s.l[i] *= k; o.s.r[i] *= k; }
  room(o.s, s.wet, s.size); level(o.s, BED, length);
  if (sign && end > 0.6) { const c: Out = { s: blank(end), rnd: o.rnd }, at = Math.round(length * RATE); s.last(c, 0.04, (i) => step(key, s.scale, i), motif(seed)); room(c.s, s.wet, s.size); level(c.s, SIGN, end); for (let i = 0; i < c.s.l.length && at + i < o.s.l.length; i++) { o.s.l[at + i] += c.s.l[i]; o.s.r[at + i] += c.s.r[i]; } }
  const out = o.s, n = out.l.length, tail = Math.min(n, 0.5 * RATE); for (let i = 0; i < tail; i++) { const k = i / tail; out.l[n - 1 - i] *= k; out.r[n - 1 - i] *= k; } return out;
}
/** How loud a piece is for the ear (in LUFS): low notes count less and bright ones more, and silence is left out. */
export function loudness(s: Stereo, seconds = s.l.length / RATE, from = 0) {
  const a = Math.floor(from * RATE), z = Math.min(s.l.length, Math.ceil((from + seconds) * RATE)), block = Math.round(0.1 * RATE), sums = new Float64Array(Math.max(1, Math.ceil((z - a) / block)));
  for (const c of [s.l, s.r]) { let x1 = 0, x2 = 0, y1 = 0, y2 = 0, u1 = 0, u2 = 0;
    for (let i = a; i < z; i++) { const x = c[i], y = 1.53512485958697 * x - 2.69169618940638 * x1 + 1.19839281085285 * x2 + 1.69065929318241 * y1 - 0.73248077421585 * y2, u = y - 2 * y1 + y2 + 1.99004745483398 * u1 - 0.99007225036621 * u2; x2 = x1; x1 = x; y2 = y1; y1 = y; u2 = u1; u1 = u; sums[Math.floor((i - a) / block)] += u * u; } }
  const four = Array.from({ length: Math.max(1, sums.length - 3) }, (_, i) => (sums[i] + (sums[i + 1] ?? 0) + (sums[i + 2] ?? 0) + (sums[i + 3] ?? 0)) / (Math.min(4, sums.length - i) * block)), db = (x: number) => -0.691 + 10 * Math.log10(x || 1e-12), mean = (x: number[]) => x.reduce((p, q) => p + q, 0) / (x.length || 1);
  const heard = four.filter((x) => db(x) > -70), gate = db(mean(heard)) - 10; return db(mean(heard.filter((x) => db(x) > gate)));
}
/** Sets how loud a piece is for the ear, without ever going over the top. */
function level(s: Stereo, lufs: number, seconds: number, from = 0) { let top = 0; const a = Math.floor(from * RATE), z = Math.min(s.l.length, Math.ceil((from + seconds) * RATE)); for (let i = a; i < z; i++) top = Math.max(top, Math.abs(s.l[i]), Math.abs(s.r[i])); if (!top) return; const k = Math.min(10 ** ((lufs - loudness(s, seconds, from)) / 20), 0.7 / top); for (let i = 0; i < s.l.length; i++) { s.l[i] *= k; s.r[i] *= k; } }

// ---------- the small effects ----------
type Fx = Record<Effect, (o: Out, t: number, f: number) => void>;
const swell = (x: number) => Math.sin(Math.PI * Math.min(1, x * 1.15)) ** 2, burst = (k: number) => (x: number) => Math.exp(-x * k);
/** f is a note of the brand's own key, so effects never clash with its tune. */
const EFFECTS: Record<string, Fx> = {
  toy: { tick: (o, t, f) => ring(o, t, f * 4, 0.16, [[1, 1, 95], [1.6, 0.5, 140]]), pop: (o, t, f) => ring(o, t, f * 1.5, 0.24, [[1, 1, 26]], 0, 0.002, -0.45), thud: (o, t) => { ring(o, t, 60, 0.5, [[1, 1, 13]], 0, 0.002, 0.9); ring(o, t, 820, 0.05, [[1, 1, 90]]); }, whoosh: (o, t) => hiss(o, t - 0.06, 0.34, 0.34, 350, 1200, swell, 5200), pen: (o, t) => hiss(o, t, 0.36, 0.14, 2600, 7800, (x) => Math.abs(Math.sin(x * 19)) * (1 - x)) },
  studio: { tick: (o, t) => { hiss(o, t, 0.012, 0.5, 2200, 8000, burst(4)); ring(o, t, 1480, 0.07, [[1, 1, 130]]); }, pop: (o, t, f) => { ring(o, t, f * 2, 0.16, KEYS, -0.1, 0.002); ring(o, t + 0.05, f * 3, 0.1, KEYS, 0.15, 0.002); }, thud: (o, t) => { ring(o, t, 74, 0.55, [[1, 1, 11]], 0, 0.003, 0.6); hiss(o, t, 0.05, 0.22, 150, 1800, burst(6)); }, whoosh: (o, t) => hiss(o, t - 0.1, 0.44, 0.26, 700, 2200, swell, 6800), pen: (o, t) => hiss(o, t, 0.34, 0.13, 2200, 6400, (x) => Math.abs(Math.sin(x * 17)) * (1 - x * 0.5)) },
  fold: { tick: (o, t) => { hiss(o, t, 0.022, 0.5, 2400, 9000, burst(5)); ring(o, t, 2300, 0.05, [[1, 1, 160]]); }, pop: (o, t, f) => { hiss(o, t, 0.05, 0.42, 900, 6200, burst(6)); hiss(o, t + 0.045, 0.04, 0.26, 1500, 8000, burst(6)); ring(o, t, f, 0.12, [[1, 1, 45]]); }, thud: (o, t) => { hiss(o, t, 0.1, 0.7, 120, 1500, burst(7)); ring(o, t, 128, 0.36, [[1, 1, 32]]); }, whoosh: (o, t) => { hiss(o, t - 0.05, 0.3, 0.42, 700, 2200, (x) => swell(x) * (0.55 + 0.45 * Math.abs(Math.sin(x * 23))), 8200); hiss(o, t + 0.2, 0.05, 0.36, 900, 5200, burst(6)); }, pen: (o, t) => { for (let i = 0; i < 5; i++) hiss(o, t + i * 0.065, 0.05, 0.16, 1800, 7000, (x) => Math.sin(Math.PI * x)); } },
  stitch: { tick: (o, t) => ring(o, t, 2700, 0.1, [[1, 1, 170], [1.5, 0.4, 220]]), pop: (o, t, f) => { ring(o, t, f * 0.75, 0.26, [[1, 1, 17], [2, 0.12, 30]], 0, 0.012, -0.2); hiss(o, t, 0.09, 0.2, 200, 1700, burst(4)); }, thud: (o, t) => { ring(o, t, 66, 0.48, [[1, 1, 12]], 0, 0.008, 0.25); hiss(o, t, 0.16, 0.32, 80, 620, burst(4)); }, whoosh: (o, t) => hiss(o, t - 0.08, 0.42, 0.42, 200, 900, swell, 2300), pen: (o, t) => hiss(o, t, 0.34, 0.24, 1200, 4600, (x) => (0.5 + 0.5 * Math.sin(x * 88)) * (1 - x * 0.6)) },
  glass: { tick: (o, t, f) => ring(o, t, f * 8, 0.07, [[1, 1, 26], [1.51, 0.5, 34]], 0.3, 0.001), pop: (o, t, f) => ring(o, t, f * 4, 0.13, [[1, 1, 7], [2.76, 0.4, 11], [5.4, 0.15, 18]], -0.2, 0.002), thud: (o, t, f) => ring(o, t, f / 4, 0.5, [[1, 1, 3.4], [2.02, 0.3, 5], [3.4, 0.08, 8]], 0, 0.012), whoosh: (o, t) => hiss(o, t - 0.12, 0.62, 0.16, 3000, 6000, swell, 13_000), pen: (o, t, f) => { for (let i = 0; i < 5; i++) ring(o, t + i * 0.06, f * [4, 5, 6, 8, 10][i], 0.05, [[1, 1, 14]], (i - 2) * 0.3); } },
  parts: { tick: (o, t) => { hiss(o, t, 0.008, 0.6, 1500, 9000, burst(3)); hiss(o, t + 0.035, 0.007, 0.32, 1200, 7000, burst(3)); }, pop: (o, t, f) => { ring(o, t, f * 2, 0.13, CHIP); ring(o, t + 0.055, f * 3, 0.13, CHIP); }, thud: (o, t) => { hiss(o, t, 0.05, 0.6, 200, 2600, burst(6)); ring(o, t, 104, 0.45, [[1, 1, 20], [2.7, 0.2, 40]], 0, 0.001, 0.3); }, whoosh: (o, t, f) => { ring(o, t - 0.05, f, 0.1, [[1, 1, 9], [2, 0.5, 9], [3, 0.3, 9]], 0, 0.06, -0.55); hiss(o, t - 0.04, 0.26, 0.2, 1500, 3000, swell, 9500); }, pen: (o, t, f) => { for (let i = 0; i < 6; i++) ring(o, t + i * 0.045, f * [4, 6, 5, 8, 6, 9][i], 0.05, [[1, 1, 60], [3, 0.3, 80]], i % 2 ? 0.3 : -0.3); } },
  wood: { tick: (o, t) => ring(o, t, 1750, 0.17, [[1, 1, 110], [2.6, 0.4, 150]]), pop: (o, t, f) => ring(o, t, f * 2, 0.3, [[1, 1, 42], [2.42, 0.45, 62], [4.1, 0.15, 90]]), thud: (o, t) => { open_(o, t, 0.62, 70); ring(o, t, 510, 0.12, [[1, 1, 70]]); }, whoosh: (o, t) => { for (let i = 0; i < 7; i++) ring(o, t + i * 0.034, 900 + 170 * ((i * 5) % 7), 0.075, [[1, 1, 90], [2.5, 0.4, 120]], (i - 3) * 0.16); hiss(o, t - 0.04, 0.3, 0.14, 500, 1800, swell, 3600); }, pen: (o, t) => { for (let i = 0; i < 6; i++) ring(o, t + i * 0.05, 1300 + 60 * i, 0.08, [[1, 1, 120]]); } },
  grown: { tick: (o, t) => ring(o, t, 1250, 0.13, [[1, 1, 120]], 0, 0.001, -0.2), pop: (o, t, f) => ring(o, t, f * 2.6, 0.24, [[1, 1, 30]], 0.1, 0.002, -0.62), thud: (o, t) => { ring(o, t, 62, 0.5, [[1, 1, 13]], 0, 0.006, 0.4); hiss(o, t, 0.12, 0.26, 100, 900, burst(5)); }, whoosh: (o, t) => hiss(o, t - 0.1, 0.52, 0.26, 1800, 4200, (x) => swell(x) * (0.5 + 0.5 * Math.abs(Math.sin(x * 14 + Math.sin(x * 31)))), 7600), pen: (o, t) => hiss(o, t, 0.4, 0.15, 2400, 6800, (x) => Math.abs(Math.sin(x * 11 + Math.sin(x * 29))) * (1 - x)) },
};
/** How loud each small sound is at its loudest moment, the same in every world. */
const HEARD: Record<Effect, number> = { tick: -35, pop: -29, thud: -23, whoosh: -30, pen: -34 };
const loudest = (s: Stereo) => { let top = -99; for (let t = 0; t + 0.4 <= s.l.length / RATE; t += 0.1) top = Math.max(top, loudness(s, 0.4, t)); return top; };
/** The first moment that can be heard: a tenth of the loudest. */
const onset = (s: Stereo) => { let top = 0; for (const x of s.l) top = Math.max(top, Math.abs(x)); return Math.max(0, s.l.findIndex((x) => Math.abs(x) > top * 0.1)); };
/** All effects of one video in one track. */
/** contact: every sound starts exactly when its thing appears. Without it, a whoosh swells up a little before. */
export function effects(world: string, kind: number, seed: number, hits: { t: number; kind: Effect }[], length: number, contact = false): Stereo {
  const s = SONGS[world] ?? SONGS.toy, r = dice(seed * 104729 + kind * 31 + 5); r(); const key = s.key + Math.floor(r() * 7) - 3, all = blank(length), rnd = dice(seed + 7), fx = EFFECTS[world] ?? EFFECTS.toy, gain: Partial<Record<Effect, number>> = {}, LEAD = 0.2;
  hits.forEach((h, i) => {
    if (h.t >= length) return; const o: Out = { s: blank(1.8), rnd }; fx[h.kind](o, LEAD, hz(step(key, s.scale, i % 3))); const k = (gain[h.kind] ??= 10 ** ((HEARD[h.kind] - loudest(o.s)) / 20)), at = Math.round(h.t * RATE) - (contact ? onset(o.s) : Math.round(LEAD * RATE));
    for (let n = Math.max(0, -at); n < o.s.l.length && at + n < all.l.length; n++) { all.l[at + n] += o.s.l[n] * k; all.r[at + n] += o.s.r[n] * k; }
  });
  room(all, s.wet * 0.45, s.size * 0.9); for (let i = 0; i < all.l.length; i++) { all.l[i] = Math.max(-0.9, Math.min(0.9, all.l[i])); all.r[i] = Math.max(-0.9, Math.min(0.9, all.r[i])); } return all;
}
export async function wav(file: string, s: Stereo) {
  const n = s.l.length, b = Buffer.alloc(44 + n * 4); b.write("RIFF", 0); b.writeUInt32LE(36 + n * 4, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 4, 40);
  const d = new Int16Array(b.buffer, b.byteOffset + 44, n * 2); for (let i = 0; i < n; i++) { d[i * 2] = Math.max(-32767, Math.min(32767, Math.round(s.l[i] * 32767))); d[i * 2 + 1] = Math.max(-32767, Math.min(32767, Math.round(s.r[i] * 32767))); } await writeFile(file, b);
}
export const TUNES = Object.keys(SONGS);
