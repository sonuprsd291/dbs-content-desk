// Captions of a person who speaks: the words come from listening, their spelling comes from the script.
// Only a word that was really said is written, and a number or a "not" is never changed into another one.
import type { Word } from "./cut.ts";

const HINDI: Record<string, string> = { क: "k", ख: "k", ग: "g", घ: "g", ङ: "n", च: "c", छ: "c", ज: "j", झ: "j", ञ: "n", ट: "t", ठ: "t", ड: "d", ढ: "d", ण: "n", त: "t", थ: "t", द: "d", ध: "d", न: "n", प: "p", फ: "f", ब: "b", भ: "b", म: "m", य: "y", र: "r", ल: "l", व: "v", श: "s", ष: "s", स: "s", ह: "h", "ं": "n", "ँ": "n" };
const bare = (t: string) => t.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}\p{M}]/gu, ""), hindi = (t: string) => /[\u0900-\u097f]/.test(t);
/** How a word sounds, by its consonants, the same for Roman and Hindi letters. */
const sound = (t: string) => (hindi(t) ? t.replace(/./gu, (c) => HINDI[c] ?? "") : t.replace(/ph/g, "f").replace(/([kgcjtdbs])h/g, "$1").replace(/c(?=[eiy])/g, "s").replace(/ck|c|q/g, (c, i) => (t.includes("ch") && t[i + 1] === "h" ? c : "k")).replace(/x/g, "ks").replace(/z/g, "j").replace(/w/g, "v").replace(/[aeiou]/g, "")).replace(/(.)\1+/gu, "$1");
const far = (a: string, b: string) => { let row = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; } return row[b.length]; };
const near = (a: string, b: string) => 1 - far(a, b) / Math.max(a.length, b.length, 1);
/** A word that turns the meaning around, or a number, has to be heard exactly. */
const END = /[.!?।]["'”’)]*$/, EXACT = /\p{N}|^(no|not|never|none|nahi|nahin|nahee|mat|bina|without|\p{L}*nt|नहीं|मत|बिना)$/u;
/** The end of a sentence, and a plain small word: "iPhone" or a web address keeps its letters. */
const ends = (t: string) => END.test(t) && !/^(vs|eg|ie|dr|mr|mrs|ms|rs)$/.test(bare(t)), SMALL = /^["'“‘(]*\p{Ll}[\p{Ll}'’-]*[,.!?…:;"'”’)]*$/u;
type W = { t: string; k: string };
function like(a: W, b: W) {
  if (a.t === b.t) return 2;
  if (EXACT.test(a.t) || EXACT.test(b.t) || !a.k || !b.k) return -1;
  const k = near(a.k, b.k); if (Math.max(a.k.length, b.k.length) < 3 ? k < 1 : k < 0.6) return -1;
  return hindi(a.t) !== hindi(b.t) || near(a.t, b.t) > 0.5 ? 1 + k / 2 : -1;
}
/** What was heard, written the way the script writes it. fit is the part of the words that are in the script. */
export function likeScript(heard: Word[], script: string): { words: Word[]; fit: number } {
  const own = script.split(/\s+/).map((raw) => ({ raw, t: bare(raw) })).filter((x) => x.t).map((x, i, all) => ({ ...x, k: sound(x.t), first: !i || END.test(all[i - 1].raw) })), ear = heard.map((w) => { const t = bare(w.t); return { t, k: sound(t) }; }), N = ear.length, M = own.length, SKIP = -0.5;
  if (!N || !M) return { words: heard, fit: 0 };
  /** One word of the script was heard as two: "pressure is" for "presses". Only between two words that are the same in both. */
  const split = (i: number, j: number) => {
    const [a, b, o] = [ear[i - 2], ear[i - 1], own[j - 1]]; if (ear[i - 3]?.t !== own[j - 2]?.t || ear[i]?.t !== own[j]?.t || (i < 3 && i >= N) || END.test(heard[i - 2].t)) return false;
    return Math.min(a.t.length, b.t.length) < 4 && o.k.length > 2 && a.t !== o.t && b.t !== o.t && ![a, b, o].some((x) => !x.k || EXACT.test(x.t)) && near(sound(a.t + b.t), o.k) >= 0.6;
  };
  const best = Array.from({ length: N + 1 }, (_, i) => Array.from({ length: M + 1 }, (_, j) => (i && j ? 0 : (i + j) * SKIP))), way: number[][] = Array.from({ length: N + 1 }, (_, i) => Array.from({ length: M + 1 }, (_, j) => (j === 0 || i ? 1 : 2)));
  for (let i = 1; i <= N; i++) for (let j = 1; j <= M; j++) {
    const ways: [number, number][] = [[best[i - 1][j - 1] + like(ear[i - 1], own[j - 1]), 0], [best[i - 1][j] + SKIP, 1], [best[i][j - 1] + SKIP, 2]];
    // "follow up" and "follow-up" are the same, written in one word or in two.
    if (i > 1 && ear[i - 2].t && ear[i - 1].t && ear[i - 2].t + ear[i - 1].t === own[j - 1].t) ways.push([best[i - 2][j - 1] + 3, 3]);
    if (j > 1 && own[j - 2].t + own[j - 1].t === ear[i - 1].t) ways.push([best[i - 1][j - 2] + 3, 4]);
    if (i > 1 && split(i, j)) ways.push([best[i - 2][j - 1] + 1.5, 3]);
    [best[i][j], way[i][j]] = ways.reduce((a, b) => (b[0] > a[0] ? b : a));
  }
  // low: the word starts a sentence in the script, but was heard with a small letter
  const out: { w: Word; low?: boolean }[] = [], low = (x: (typeof own)[number], n: number) => x.first && /^\p{Ll}/u.test(heard[n].t); let i = N, j = M, hit = 0;
  while (i > 0) {
    const w = heard[i - 1], x = j ? way[i][j] : 1;
    if (x === 0) { const same = like(ear[i - 1], own[j - 1]) > 0; if (same) hit++; out.push(same ? { w: { ...w, t: own[j - 1].raw }, low: low(own[j - 1], i - 1) } : { w }); i--; j--; }
    else if (x === 1) { out.push({ w }); i--; }
    else if (x === 2) j--;
    else if (x === 3) { hit += 2; out.push({ w: { t: own[j - 1].raw, s: heard[i - 2].s, e: w.e }, low: low(own[j - 1], i - 2) }); i -= 2; j--; }
    else { const m = w.s + (w.e - w.s) * (own[j - 2].t.length / ear[i - 1].t.length); hit++; out.push({ w: { t: own[j - 1].raw, s: m, e: w.e } }, { w: { t: own[j - 2].raw, s: w.s, e: m }, low: low(own[j - 2], i - 1) }); i--; j -= 2; }
  }
  // A capital stands where a sentence starts here, not where one starts in the script.
  const words: Word[] = []; for (const { w, low: l } of out.reverse()) { const prev = words.at(-1); words.push(!prev ? w : ends(prev.t) ? (SMALL.test(w.t) ? { ...w, t: w.t.replace(/\p{Ll}/u, (c) => c.toUpperCase()) } : w) : l ? { ...w, t: w.t.replace(/\p{Lu}/u, (c) => c.toLowerCase()) } : w); }
  return { words, fit: hit / N };
}
