import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
process.env.CONTENT_HUB_DATA = mkdtempSync(path.join(os.tmpdir(), "ch-words-"));
const { sound, timed } = await import("../src/words.ts"), { breaths, joined, place, flow } = await import("../src/voice.ts"), { viewsOf, RATE } = await import("../src/film.ts");

/** Words of 0.2 s each, one after the other, with a pause where a number says so. */
const say = (t: string) => { let at = 0; const words: any[] = [], gaps: any[] = []; for (const w of t.split(" ")) { const p = Number(/^\((.+)\)$/.exec(w)?.[1]); if (p) { gaps.push({ s: at, e: at + p }); at += p; continue; } words.push({ t: w, s: at, e: at + 0.2 }); at += 0.2; } return { words, gaps, length: at }; };
const line = (text: string, s: number, e: number) => ({ s, e, text });

test("words sound the same in other spellings and in Hindi letters", () => {
  assert.equal(sound("enquiry"), sound("inquiry")); assert.equal(sound("Kharcha,"), sound("खर्चा")); assert.equal(sound("phone"), sound("फ़ोन")); assert.equal(sound("2"), "2"); assert.notEqual(sound("page"), sound("lead"));
});
test("every written word gets the time it is really said, also when the first guess was far off", () => {
  const h = say("one full kitchen order (0.3) gone (0.7) so who did this (0.4) after friday"), L = [line("One full kitchen order, gone.", 0, 0.8), line("So who did this?", 0.8, 1.2), line("After Friday,", 1.3, 2)], out = timed(L, h.words, h.gaps, h.length)!;
  assert.ok(Math.abs(out[0].words[4].s - 1.1) < 0.01, "gone is said after the pause"); assert.ok(Math.abs(out[0].e - 1.3) < 0.01); assert.ok(Math.abs(out[1].s - 2) < 0.01); assert.ok(Math.abs(out[2].s - 3.2) < 0.01);
  for (const x of out) { assert.equal(x.words.length, x.text.split(" ").length); assert.equal(x.words[0].s, x.s); for (const [i, w] of x.words.entries()) assert.ok(w.e >= w.s && (!i || w.s >= x.words[i - 1].s)); }
});
test("a word that was heard differently stands between its neighbours, never in a pause", () => {
  const h = say("he used to write every inquiry (0.5) in 2 books"), L = [line("He used to scribble every enquiry", 0, 1), line("in two books", 1, 2)], out = timed(L, h.words, h.gaps, h.length)!;
  assert.ok(out[0].words[3].s >= 0.6 - 0.01 && out[0].words[3].s < 0.8 + 0.01); assert.ok(out[1].words[1].s >= out[1].words[0].s && out[1].words[1].s <= out[1].words[2].s); assert.ok(out[1].s >= 1.69);
  assert.equal(timed([line("something else was written here entirely", 0, 1)], say("मौसम कल बदल गया था").words, [], 1), null, "too little fits: the old times stay");
});
test("a click between two pauses is one pause, and a long pause in a line becomes a breath", () => {
  assert.deepEqual(joined([{ s: 1, e: 1.3 }, { s: 1.34, e: 1.6 }, { s: 3, e: 3.2 }]), [{ s: 1, e: 1.6 }, { s: 3, e: 3.2 }]);
  const p = breaths({ s: 0, e: 4 }, [{ s: 1, e: 1.5 }, { s: 2, e: 2.1 }]); assert.equal(p.length, 2); assert.ok(Math.abs(p[1].s - p[0].e - (0.5 - 0.12)) < 1e-9); assert.equal(p[1].e, 4);
});
test("the shaped voice has no empty stretch, and its words keep their order and their line", () => {
  const text = "On Monday he opens his page, and it says he has no access.\nOne full kitchen order, gone.\n...\nSo who did this?", h = say("on monday he opens his page (0.3) and it says he has no access (0.9) one full kitchen order (0.5) gone (1.2) so who did this");
  const L = [line("On Monday he opens his page, and it says he has no access.", 0, 1), line("One full kitchen order, gone.", 1, 2), line("So who did this?", 2, 3)], real = timed(L, h.words, h.gaps, h.length)!, b = flow(real, text, 3), out = place(real, b, h.gaps, h.length);
  assert.equal(out.lines.length, 3); assert.ok(out.length < h.length - 1.5); let last = 0; for (const x of out.lines) for (const w of x.words) { assert.ok(w.s >= last - 1e-6 && w.s >= x.s - 1e-6 && w.e <= x.e + 1e-6); last = w.s; }
  out.lines.forEach((x, i) => { const n = out.lines[i + 1]; if (n) assert.ok(n.s - x.e <= 0.43 && n.s - x.e > 0); }); assert.ok(out.lines[2].s - out.lines[1].e > out.lines[1].s - out.lines[0].e, "the silence written in the script is the longest");
  for (const [i, p] of out.parts.entries()) { assert.ok(p.to > p.from && p.at >= 0); if (i) assert.ok(p.at > out.parts[i - 1].at && p.from >= out.parts[i - 1].to - 1e-6); }
});
test("a new camera view starts on a picture that was drawn for it", () => { assert.deepEqual(viewsOf([0, 1, 2.35]), [RATE, Math.ceil(2.35 * RATE)]); });
test("the last word is not cut off at the small gap before it", () => {
  const w = (t: string, s: number, e: number) => ({ t, s, e }), L = [line("Message us the word CRM.", 0, 2)], heard = [w("Message", 0, 0.5), w("us", 0.5, 0.9), w("the", 0.9, 1.1), w("word", 1.1, 1.22), w("CRM.", 1.22, 1.4)];
  assert.equal(timed(L, heard, [{ s: 1.32, e: 1.48 }], 2.08)![0].e, 2.08); // the sound goes on until the end
  assert.equal(timed(L, heard, [{ s: 1.32, e: 1.48 }, { s: 1.95, e: 2.6 }], 2.6)![0].e, 1.95); // silence at the end is left out
  assert.equal(timed([line("Message us.", 0, 1)], heard.slice(0, 2), [{ s: 0.95, e: 1.9 }], 2.3)![0].e, 0.95); // a noise long after the last word is not part of it
});
