// Finds small speaking mistakes in a filmed clip: "um", a word said twice by accident, and a sentence that was started again.
// The method follows "cut-mistakes" in the Herk Edit Kit (https://github.com/nateherkai/herk-edit-kit), rewritten here for
// Hindi and Hinglish too, and with one more rule: a cut is only made where it is quiet on both sides, so no word is clipped.
// Herk Edit Kit: MIT License, Copyright (c) 2026 Nate Herk. The licence text is in public/licences.txt.
import { mapTime, type Seg, type Word } from "./cut.ts";

export type Slip = { s: number; e: number; text: string; why: "filler" | "twice" | "again" };
const FILLER = /^(u+[hm]+|uhm+|e+rm+|h+m+|m{2,}|अ+ं+|उ+म+्*म*|ह+म्म+)$/iu;
/** Only small words are a slip when said twice. "Very very" and "dheere dheere" are meant. */
const SMALL = new Set("a an the i we you he she it is are was to in on of and but or so for with my your our this these if when main mein maine hum aap ye yeh wo woh ki ka ke ko se hai hain aur agar मैं मैंने में हम आप ये यह वो वह की का के को से है हैं और अगर".split(" "));
const bare = (t: string) => t.toLowerCase().normalize("NFC").replace(/[^\p{L}\p{N}\p{M}]/gu, "");

/** What to take out. `quiet` are the pauses measured in the sound, because the times of heard words are loose. */
export function slips(words: Word[], quiet: Seg[], length: number): Slip[] {
  const w = words.map((x) => ({ ...x, k: bare(x.t), broken: /\p{L}[-–—]$/u.test(x.t.trim()) })).filter((x) => x.k), mid = (i: number) => (w[i].s + w[i].e) / 2;
  /** The pause between word i - 1 and word i. */
  const gap = (i: number): Seg | null => { if (i <= 0) return { s: 0, e: Math.min(0.06, w[0].s) }; if (i >= w.length) return { s: w.at(-1)!.e, e: length }; const a = mid(i - 1), z = mid(i); return quiet.filter((g) => { const m = (g.s + g.e) / 2; return m > a && m < z; }).sort((p, q) => q.e - q.s - (p.e - p.s))[0] ?? null; };
  const out: Slip[] = [];
  /** Takes out words i to j - 1, or nothing when a cut there would be heard. */
  const take = (i: number, j: number, why: Slip["why"]) => { const a = gap(i), z = gap(j); if (!a || !z) return false; const s = i ? Math.min(a.e, a.s + 0.06) : 0, e = j >= w.length ? length : Math.max(z.s, z.e - 0.1); if (e - s < 0.08) return false; out.push({ s, e, text: w.slice(i, j).map((x) => x.t.trim()).join(" "), why }); return true; };
  for (let i = 0; i < w.length; ) {
    if (FILLER.test(w[i].k)) { let j = i + 1; while (j < w.length && FILLER.test(w[j].k)) j++; take(i, j, "filler"); i = j; continue; }
    // The same opening again after a pause, with nearly everything of the first try in the second.
    let end = 0;
    for (let j = Math.min(w.length - 3, i + 30); j >= i + 2; j--) {
      const same = Math.min(3, j - i); if (w[j].s - w[i].s > 20 || !Array.from({ length: same }, (_, k) => w[i + k].k === w[j + k].k).every(Boolean) || new Set(w.slice(i, i + same).map((x) => x.k)).size < 2) continue;
      const first = w.slice(i, j).map((x) => x.k), later = new Set(w.slice(j, j + first.length + 3).map((x) => x.k)), kept = first.filter((k) => later.has(k)).length / first.length;
      if (kept >= 0.75 && take(i, j, "again")) { end = j; break; }
    }
    if (end) { i = end; continue; }
    const n = w[i + 1];
    if (n && (w[i].k === n.k ? SMALL.has(n.k) : w[i].broken && n.k.startsWith(w[i].k)) && n.s - w[i].e < 0.5) take(i, i + 1, "twice");
    i++;
  }
  return out;
}
/** What stays of the clip, and the words with their new times. */
export function without(words: Word[], cuts: Slip[], length: number): { keep: Seg[]; words: Word[] } {
  const keep: Seg[] = []; let at = 0; const f = (x: number) => Math.round(x * 30) / 30;
  for (const c of cuts) { if (f(c.s) - at > 0.05) keep.push({ s: at, e: f(c.s) }); at = f(c.e); }
  if (length - at > 0.05) keep.push({ s: at, e: length });
  const gone = (x: Word) => { const m = (x.s + x.e) / 2; return cuts.some((c) => m > c.s && m < c.e); };
  return { keep, words: words.filter((x) => !gone(x)).map((x) => ({ t: x.t, s: mapTime(x.s, keep), e: mapTime(x.e, keep) })) };
}
