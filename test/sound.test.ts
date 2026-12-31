import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
process.env.CONTENT_HUB_DATA = mkdtempSync(path.join(os.tmpdir(), "sound-"));
const { BED, RATE, SIGN, TUNES, effects, loudness, motif, tune, wav } = await import("../src/sound.ts"), { WORLDS } = await import("../src/world.ts"), { pickHits } = await import("../src/video.ts");
const MOODS = [{ t: 0, mood: "neutral" }, { t: 4, mood: "problem" }, { t: 8, mood: "answer" }], LONG = 12, END = 2.2, QUIET = 10 ** (-36 / 20);
const loud = (s: any, i: number) => Math.max(Math.abs(s.l[i]), Math.abs(s.r[i]));
const alike = (a: any, b: any, from = 0, n = 48_000) => { let x = 0, p = 0, q = 0; for (let i = 0; i < n; i++) { x += a.l[from + i] * b.l[from + i]; p += a.l[from + i] ** 2; q += b.l[from + i] ** 2; } return x / Math.sqrt(p * q || 1); };

test("every world has a tune of its own, evenly loud, without a hole, and it closes with the brand's notes", () => {
  assert.deepEqual([...TUNES].sort(), Object.keys(WORLDS).sort());
  for (const world of TUNES) for (const kind of [0, 1, 2]) {
    const s = tune(world, kind, 5 + kind, LONG, END, MOODS), body = LONG * RATE, where = world + kind; assert.equal(s.l.length, Math.ceil((LONG + END) * RATE));
    let hole = 0, worst = 0, last = 0; for (let i = 0; i < s.l.length; i++) { const x = loud(s, i); assert.ok(x < 1, where); if (i < body) { hole = x < QUIET ? hole + 1 : 0; worst = Math.max(worst, hole); } else if (x >= QUIET) last = i - body; }
    assert.ok(worst < 0.15 * RATE, `${where}: ${(worst / RATE).toFixed(2)} seconds of nothing`); assert.ok(last > 1.3 * RATE, `${where}: the end stops after ${(last / RATE).toFixed(2)}`);
    const bed = loudness(s, LONG), close = loudness(s, END, LONG); assert.ok(Math.abs(bed - BED) < 1, `${where} tune ${bed.toFixed(1)}`); assert.ok(Math.abs(close - SIGN) < 1.6, `${where} end ${close.toFixed(1)}`);
  }
});
test("one brand always sounds like itself, and two brands in the same world do not", () => {
  const a = tune("wood", 0, 3, 10, END, MOODS), again = tune("wood", 0, 3, 10, END, MOODS), other = tune("wood", 0, 4, 10, END, MOODS); assert.deepEqual(a.l.slice(0, 2000), again.l.slice(0, 2000)); assert.ok(Math.abs(alike(a, other)) < 0.5);
  const ends = new Set(Array.from({ length: 12 }, (_, i) => motif(i + 1).join())); assert.ok(ends.size >= 5); assert.deepEqual(motif(7), motif(7));
});
test("small sounds come at their time, equally loud in every world", () => {
  for (const world of TUNES) for (const [kind, want] of [["thud", -23], ["pop", -29], ["whoosh", -30]] as const) {
    const s = effects(world, 0, 1, [{ t: 1, kind }], 3); let first = 0; while (first < s.l.length && loud(s, first) < 0.004) first++; assert.ok(first / RATE > 0.8 && first / RATE < 1.2, `${world} ${kind} at ${(first / RATE).toFixed(2)}`);
    let top = -99; for (let t = 0; t < 2.4; t += 0.1) top = Math.max(top, loudness(s, 0.4, t)); assert.ok(Math.abs(top - want) < 2.5, `${world} ${kind} ${top.toFixed(1)}`);
  }
  assert.equal(loudness(effects("toy", 0, 1, [], 1)) < -70, true); const hits = [0, 0.1, 0.5, 2].map((t) => ({ t, kind: "thud" as const })); assert.equal(pickHits(hits, "each").length, 3); assert.equal(pickHits(hits, "few").length, 2); assert.equal(pickHits(hits, "none").length, 0);
});
test("loudness agrees with a known tone, and the file is a proper sound file", async () => {
  // A 997 Hz tone at full scale on one side is -3.01 LUFS by the standard.
  const n = 3 * RATE, l = Float32Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * 997 * i) / RATE)); assert.ok(Math.abs(loudness({ l, r: new Float32Array(n) }) + 3.01) < 0.05);
  const f = path.join(process.env.CONTENT_HUB_DATA!, "a.wav"); await wav(f, { l: l.slice(0, 480), r: l.slice(0, 480) }); const b = readFileSync(f); assert.equal(b.length, 44 + 480 * 4); assert.equal(b.toString("latin1", 0, 4) + b.toString("latin1", 8, 16), "RIFFWAVEfmt "); assert.equal(b.readUInt32LE(24), RATE);
});
test("in a video the tune rings out on the closing card, with no new notes", () => {
  for (const world of TUNES) { const s = tune(world, 0, 5, LONG, END, MOODS, false), at = (t: number) => { let m = 0; for (let i = Math.round((LONG + t) * RATE); i < (LONG + t + 0.2) * RATE && i < s.l.length; i++) m = Math.max(m, loud(s, i)); return m; }; assert.ok(at(END - 0.25) < 0.003, `${world} end`); assert.ok(at(1.4) < at(0) + 0.01, `${world} gets louder`); }
});
