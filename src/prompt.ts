// Filming with the phone: the script line by line for the teleprompter, a checklist for every scene, and which take was the best.
import type { Word } from "./cut.ts";
import { all, one } from "./db.ts";
import { type Clip, linesOf, videoOf, voiceStart } from "./video.ts";
import { ROLE } from "./voice.ts";
import { alike, type Sounded, sounded } from "./words.ts";
import type { Shot, Shots } from "./write.ts";

/** How much of a line has to be heard before it counts as said. */
const FIT = 0.6;
const cut = (t: string): Sounded[] => t.split(/\s+/).map(sounded).filter((w) => w.t);
/** Every time a line is said in a recording, one after the other. */
export function heardAt(line: string, heard: Word[]): { s: number; e: number; fit: number }[] {
  const own = cut(line), ear = heard.map((w) => ({ ...sounded(w.t), s: w.s, e: w.e })).filter((w) => w.t), N = own.length; if (!N || !ear.length) return [];
  const like = own.map((a) => ear.map((b) => alike(a, b) > 0)), span = Math.ceil(N * 1.4) + 1, all: { a: number; z: number; fit: number }[] = [];
  for (let from = 0; from < ear.length; from++) {
    if (!like.some((x, i) => i < 3 && x[from])) continue; // it starts with one of its first words
    // The words in their order, as many as fit.
    let row = new Array(N + 1).fill(0), end = from, best = 0;
    for (let j = from; j < Math.min(ear.length, from + span); j++) { const next = [0]; for (let i = 1; i <= N; i++) next[i] = like[i - 1][j] ? row[i - 1] + 1 : Math.max(row[i], next[i - 1]); row = next; if (row[N] > best) { best = row[N]; end = j; } }
    if (best / N >= (N < 3 ? 1 : FIT)) all.push({ a: from, z: end, fit: best / N });
  }
  const out: typeof all = []; for (const x of all.sort((p, q) => q.fit - p.fit || p.z - p.a - (q.z - q.a) || p.a - q.a)) if (!out.some((o) => x.a <= o.z && x.z >= o.a)) out.push(x);
  return out.sort((p, q) => p.a - q.a).map((x) => ({ s: ear[x.a].s, e: ear[x.z].e, fit: x.fit }));
}
const share = (a: string, b: string) => { const x = cut(a), y = cut(b); return x.length ? x.filter((w) => y.some((o) => alike(w, o) > 0)).length / x.length : 0; };
/** Which scene a line belongs to. Scenes come in the order of the video, so the matches that fit best together win over one good match far away. A line that no scene names stays in the one before. */
export function sceneOf(lines: string[], shots: Pick<Shot, "n" | "line">[]): (number | null)[] {
  if (!shots.length) return lines.map(() => null); const list = [...shots].sort((a, b) => a.n - b.n);
  const fit = lines.map((t) => list.map((s) => { const f = s.line.trim() ? Math.max(share(t, s.line), cut(s.line).length > 2 ? share(s.line, t) : 0) : 0; return f >= FIT ? f : 0; }));
  // best[k]: the most that the lines so far can fit when the last one is in scene k or an earlier one.
  let best = list.map(() => 0); const from: number[][] = [];
  for (const row of fit) { let top = 0, at = 0; const next: number[] = [], back: number[] = []; row.forEach((f, k) => { if (best[k] > top + 1e-9) { top = best[k]; at = k; } next[k] = top + f; back[k] = at; }); best = next; from.push(back); }
  let k = best.reduce((m, v, i) => (v > best[m] + 1e-9 ? i : m), 0); const out: number[] = []; for (let i = lines.length - 1; i >= 0; i--) { out[i] = k; k = from[i][k]; }
  return out.map((x) => list[x].n);
}
/** What was recorded by the person. An AI voice says every line, so it does not count. */
const filmed = (clips: Clip[]) => clips.filter((c) => c.lines.length && (!c.voice || c.voice.api === "own"));
const wordsIn = (c: Clip): Word[] => c.lines.flatMap((l) => (l.words.length ? l.words : l.text.split(/\s+/).filter(Boolean).map((t) => ({ t, s: l.s, e: l.e }))));
/** One video for the teleprompter: every line, its scene, and if the recording has it already. */
export function promptOf(r: any) {
  const plan: Shots | null = (() => { try { return JSON.parse(r.shots || "null"); } catch { return null; } })(), shots = plan?.shots ?? [], clips = filmed(videoOf(r)?.clips ?? []).map(wordsIn);
  const lines = voiceStart(r).text.split("\n").map((x) => x.trim()).filter((x) => x && x !== "...").map((x) => { const m = ROLE.exec(x); return m ? { who: m[1], text: m[2] } : { who: "", text: x }; }), at = sceneOf(lines.map((x) => x.text), shots);
  return { id: r.id as number, topic: r.topic as string, listened: clips.length > 0, lines: lines.map((x, i) => ({ ...x, scene: at[i], said: clips.some((w) => heardAt(x.text, w).length > 0) })),
    shots: shots.map(({ n, clip, time, size, angle, move, scene, action, comp, light, line, text, props, done, takes, best, draw }) => ({ n, clip, time, size, angle, move, scene, action, comp, light, line, text, props, done: !!done, takes: takes ?? 0, best: best ?? 0, draw })) };
}
/** The videos that are being filmed. Nothing else about them leaves this Mac. */
export const toFilm = (profileId: number) => all("SELECT * FROM reels WHERE profile_id=? AND archived='' AND way='film' AND stage IN ('approved','shot') AND script!='' ORDER BY date='', date, id", profileId).map(promptOf);
export const filming = (profileId: number, id: number) => one("SELECT * FROM reels WHERE id=? AND profile_id=? AND archived='' AND way='film' AND stage IN ('approved','shot')", id, profileId);
/** Ticks a shot, counts its takes and stars the best one. A star on a take that is gone goes too. */
export function markShot(s: Shot, b: any) {
  if (b.done !== undefined) s.done = !!b.done;
  if (b.takes !== undefined) { const n = Number(b.takes); if (!Number.isInteger(n) || n < 0 || n > 99) throw new Error("Count the takes from 0 to 99."); s.takes = n; if ((s.best ?? 0) > n) s.best = 0; }
  if (b.best !== undefined) { const n = Number(b.best); if (!Number.isInteger(n) || n < 0 || n > (s.takes ?? 0)) throw new Error("Choose one of the takes."); s.best = n; }
}
/** The stars, for the one who picks the takes. When every take is in the recording, the exact line is named. */
export function starred(shots: Shot[], clips: Clip[]): string[] {
  return shots.filter((x) => x.best && x.takes).map((x) => {
    const found = x.line.trim() ? filmed(clips).flatMap((c) => heardAt(x.line, wordsIn(c)).map((h) => ({ c, h }))) : [], hit = found.length === x.takes ? found[x.best! - 1] : null;
    const ids = hit ? linesOf(hit.c).flatMap((l, i) => (l.s < hit.h.e - 0.01 && l.e > hit.h.s + 0.01 ? [`${hit.c.id}-${i}`] : [])) : [];
    return `Shot ${x.n}, ${x.line.trim() ? `"${x.line.trim()}"` : x.action}: take ${x.best} of ${x.takes} is the best${ids.length ? `. That is ${ids.join(", ")}` : ""}.`;
  });
}
