// Watches the finished video for seconds in which too little happens: nothing moves and nobody speaks, the picture stays the same for long, or words go too fast to read.
// Pictures are compared on this Mac. Nothing is sent anywhere.
import { changed, greys } from "./verify.ts";

export type Weak = { kind: "dead" | "flat" | "rushed" | "opening"; s: number; e: number; why: string; /** The person wants it so. */ kept?: boolean; /** It can be cut out of the voice or the clip. */ trim?: boolean; /** The line that could get a card. */ line?: string };
type Time = { s: number; e: number };
/** Ten small pictures a second, each compared with the one 200 ms later. */
export const PER = 10, NEXT = 2;
/** Below QUIET nothing moves for the eye. From ACCENT on something new is there: a card, a cut, a zoom or other words. Measured on finished Reels: half of all moments lie near 0.04. */
const QUIET = 0.01, ACCENT = 0.05, DEAD = 1.2, FLAT = 3, READ = 0.3;
const r1 = (x: number) => Math.round(x * 100) / 100;

/** In the first two seconds something new has to come. The first moments do not count: there the opening itself comes in. Measured on finished Reels: moving grounds stay under 0.1, and a card, a number or a cut goes over it. */
const COMES = 0.1, START = 0.4, SOON = 2;
/** Nothing new in the first two seconds, or null when it is fine. */
export function opening(change: number[], length: number): Weak | null {
  if (length < SOON || change.length < (SOON * PER) - NEXT || change.slice(START * PER, SOON * PER - NEXT + 1).some((x) => x >= COMES)) return null;
  return { kind: "opening", s: 0, e: SOON, why: "Nothing new appears in the first 2 seconds. Many people have moved on by then. Show a number, a card, a photo or a cut that belongs to the first line." };
}
/** The stretches in which `ok` holds, longer than `least` seconds. */
function runs(n: number, ok: (i: number) => boolean, least: number): Time[] {
  const out: Time[] = []; let from = -1;
  for (let i = 0; i <= n; i++) { if (i < n && ok(i)) { if (from < 0) from = i; } else if (from >= 0) { if ((i - from) / PER > least) out.push({ s: r1(from / PER), e: r1(i / PER) }); from = -1; } }
  return out;
}
/** change: how much of the picture changes at each tenth of a second. talk: when words are spoken. shown: every caption with its number of words. */
export function weakIn(change: number[], talk: Time[], shown: (Time & { n: number })[], length: number): Weak[] {
  const n = Math.min(change.length, Math.floor(length * PER)), speaks = (i: number) => talk.some((t) => i / PER < t.e && (i + 1) / PER > t.s), out: Weak[] = [];
  for (const x of runs(n, (i) => change[i] < QUIET && !speaks(i), DEAD)) out.push({ kind: "dead", ...x, why: `Nothing moves and nobody speaks for ${(x.e - x.s).toFixed(1)} seconds.` });
  for (const x of runs(n, (i) => change[i] < ACCENT, FLAT)) if (!out.some((d) => d.kind === "dead" && d.s < x.e && d.e > x.s)) out.push({ kind: "flat", ...x, why: `The picture stays the same for ${(x.e - x.s).toFixed(1)} seconds.` });
  // Captions that follow each other too fast are one problem for the person who reads them, not ten.
  const fast = shown.filter((x) => x.e <= length + 0.5 && x.e - x.s < READ * x.n - 0.02), rushed: (Time & { n: number })[] = [];
  for (const x of fast) { const last = rushed.at(-1); if (last && x.s - last.e < 0.25) { last.e = x.e; last.n += x.n; } else rushed.push({ ...x }); }
  // Somebody who talks fast is fast from start to end: that is one thing to decide, not one for every sentence.
  const all = shown.reduce((t, x) => t + x.e - x.s, 0), much = rushed.reduce((t, x) => t + x.e - x.s, 0), words = rushed.reduce((t, x) => t + x.n, 0);
  if (rushed.length > 2 && much > all / 2) out.push({ kind: "rushed", s: r1(rushed[0].s), e: r1(rushed.at(-1)!.e), why: `The words come fast in most of the video: ${(words / much).toFixed(1)} a second, and up to ${(1 / READ).toFixed(1)} is easy to read. Fewer words or a slower voice helps.` });
  else if (rushed.length > 3) out.push({ kind: "rushed", s: r1(rushed[0].s), e: r1(rushed.at(-1)!.e), why: `Words go by too fast to read in ${rushed.length} places: at ${rushed.map((x) => `${Math.floor(x.s / 60)}:${String(Math.floor(x.s % 60)).padStart(2, "0")}`).join(", ")}.` });
  else for (const x of rushed) out.push({ kind: "rushed", s: r1(x.s), e: r1(x.e), why: `${x.n} ${x.n === 1 ? "word is" : "words are"} there for only ${(x.e - x.s).toFixed(1)} seconds. That is hard to read.` });
  const first = opening(change, length); if (first) out.push(first);
  return out.sort((a, b) => a.s - b.s || a.e - b.e);
}
export async function changes(file: string) { const g = await greys(file, PER); return g.slice(NEXT).map((x, i) => changed(g[i], x)); }
