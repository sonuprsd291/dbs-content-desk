// Pure functions: turn timed words into caption lines, parts to keep, and draft posts.
export type Word = { t: string; s: number; e: number };
export type Line = { s: number; e: number; text: string; off?: boolean };
export type Seg = { s: number; e: number };

const ENDS = /[.!?।]["'”’)]*$/;
const FILLER = /^(um+|uh+|uhm+|erm+|hmm+|mmm*)[,.]?$/i;

/** Short caption lines: break at sentence ends, pauses, commas after 3+ words, or length. */
export function toLines(words: Word[], maxChars = 30): Line[] {
  const out: Line[] = [];
  let cur: Word[] = [];
  const flush = () => {
    if (cur.length) out.push({ s: cur[0].s, e: cur[cur.length - 1].e, text: cur.map((w) => w.t).join(" ") });
    cur = [];
  };
  for (const raw of words) {
    const w = { ...raw, t: raw.t.trim() };
    if (!w.t || FILLER.test(w.t)) continue;
    if (cur.length) {
      const last = cur[cur.length - 1];
      const len = cur.map((x) => x.t).join(" ").length + 1 + w.t.length;
      if (w.s - last.e > 0.45 || len > maxChars) flush();
    }
    cur.push(w);
    if (ENDS.test(w.t) || (/[,;:]$/.test(w.t) && cur.length >= 4)) flush();
  }
  flush();
  // A single leftover word joins the line before it when it is close.
  for (let i = out.length - 1; i > 0; i--) {
    const a = out[i - 1], b = out[i];
    if (!b.text.includes(" ") && b.s - a.e < 0.45 && !ENDS.test(a.text) && (a.text + b.text).length < maxChars + 10) {
      out.splice(i - 1, 2, { s: a.s, e: b.e, text: a.text + " " + b.text });
    }
  }
  return out;
}

/** Whole sentences, each with the caption lines it covers. */
export function toSentences(lines: Line[]): { text: string; from: number; to: number; s: number; e: number }[] {
  const out: { text: string; from: number; to: number; s: number; e: number }[] = [];
  let from = 0;
  lines.forEach((l, i) => {
    const next = lines[i + 1];
    if (ENDS.test(l.text) || !next || next.s - l.e > 1.2) {
      out.push({ text: lines.slice(from, i + 1).map((x) => x.text).join(" "), from, to: i, s: lines[from].s, e: l.e });
      from = i + 1;
    }
  });
  return out;
}

/** Parts of the recording to keep: every line that is on, joined when the gap is short. */
export function toSegments(lines: Line[], duration: number, pre = 0.1, post = 0.18, maxGap = 0.55): Seg[] {
  const segs: Seg[] = [];
  const all = [...lines].sort((a, b) => a.s - b.s);
  all.forEach((l, i) => {
    if (l.off) return;
    const prevEnd = i ? all[i - 1].e : 0, nextStart = i < all.length - 1 ? all[i + 1].s : duration;
    // Padding never reaches into a neighbouring word, so a removed line stays removed.
    const s = Math.max(0, l.s - pre, Math.min(prevEnd, l.s)), e = Math.min(duration, l.e + post, Math.max(nextStart, l.e));
    const last = segs[segs.length - 1];
    if (last && i && !all[i - 1].off && s - last.e < maxGap - pre - post) last.e = Math.max(last.e, e);
    else segs.push({ s, e });
  });
  const f = (x: number) => Math.round(x * 30) / 30;
  return segs.map((x) => ({ s: f(x.s), e: f(x.e) })).filter((x) => x.e - x.s >= 0.1);
}

/** Where a time in the recording lands in the finished video. */
export function mapTime(t: number, segs: Seg[]): number {
  let done = 0;
  for (const g of segs) {
    if (t < g.s) return done;
    if (t <= g.e) return done + t - g.s;
    done += g.e - g.s;
  }
  return done;
}
export const total = (segs: Seg[]) => segs.reduce((a, g) => a + g.e - g.s, 0);

/** Split a long answer into reels of at most `max` seconds, only at sentence ends. */
export function splitLong(lines: Line[], max = 70, min = 12): [number, number][] {
  const out: [number, number][] = [];
  let from = -1, to = -1, len = 0;
  for (const s of toSentences(lines)) {
    const d = s.e - s.s + 0.25;
    if (from >= 0 && len + d > max) { out.push([from, to]); from = -1; len = 0; }
    if (from < 0) from = s.from;
    to = s.to; len += d;
  }
  if (from >= 0) {
    if (out.length && len < min) out[out.length - 1][1] = to;
    else out.push([from, to]);
  }
  return out;
}

const NUM_WORDS: Record<string, string> = { one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10", twelve: "12", twenty: "20", thirty: "30", fifty: "50", hundred: "100", ek: "1", teen: "3", char: "4", paanch: "5", das: "10" };
const digits = (s: string) => (s.replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 0x966)).replace(/(\d),(?=\d)/g, "$1").match(/\d+(\.\d+)?/g) ?? []);
/** Numbers in the post that were never said or written in the profile. */
export function strangeNumbers(post: string, known: string): string[] {
  const have = new Set(digits(known));
  for (const w of known.toLowerCase().split(/[^a-z]+/)) if (NUM_WORDS[w]) have.add(NUM_WORDS[w]);
  return [...new Set(digits(post))].filter((n) => !have.has(n));
}

/** A part only the person can fill in: "[ADD: …]", also when it stands in the middle of a bracket. */
export const BLANK = /\[[Aa][Dd][Dd]\b|\bADD:/;
const PICTURES = /^(?:(?:a|an|the|your|own|real|some|short|clear|new|good|one|two|three|\d+|phone|product|shop|team|customer|before|after|and|or|\/)\s+)*(?:screen[ -]?recordings?|screen[ -]?shots?|photos?|photographs?|pictures?|images?|clips?|footage|videos?|logos?)(?=\s*(?:$|[,.;:(]|(?:of|from|with|showing|that|where|and|or|in|for|to|on)\b))/i;
/** A picture or a recording cannot be typed into a box, so it never holds a script up. It stays in the script as a tip. A missing fact stays a blank. */
export const freePictures = (script: string) => script.split("\n").map((l) => (/["“”]/.test(l) ? l : l.replace(/\[ADD:\s*([^\]]+)\]/gi, (all, x: string) => (PICTURES.test(x.trim()) ? `Good to have: ${x.trim().replace(/[.\s]+$/, "")}.` : all)))).join("\n");
