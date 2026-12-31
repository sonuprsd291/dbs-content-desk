import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
process.env.CONTENT_HUB_DATA = mkdtempSync(path.join(tmpdir(), "content-hub-beat-"));
const B = await import("../src/beat.ts"), V = await import("../src/video.ts"), Y = await import("../src/styles.ts"), { RATE, effects, stepOf } = await import("../src/sound.ts"), { beatsFor } = await import("../src/styled.ts");
const near = (a: number, b: number, d = 0.001) => Math.abs(a - b) <= d;

test("a cut goes to a beat that is near, and stays when none is", () => {
  const grid = B.gridOf(0.5, 0, 10), m = B.snap([1.4, 2.25, 3.1, 0, 9.9], grid, 10);
  assert.equal(B.moved(m, 1.4), 1.5); assert.ok(near(B.moved(m, 2.25), 2.25, 0.02), "too far"); assert.equal(B.moved(m, 3.1), 3); assert.equal(B.moved(m, 0), 0); assert.ok(near(B.moved(m, 9.9), 9.9));
  assert.equal(B.moved(B.snap([1.4], grid, 10, { words: [1.51] }), 1.4), 1.4, "never onto the start of a word");
  assert.equal(B.moved(B.snap([1.4], grid, 10, { fixed: [1.4] }), 1.4), 1.4, "a cut in the voice stays"); assert.equal(B.moved(B.snap([1.6], grid, 10, { fixed: [1.6 - 0.2] }), 1.6), 1.6, "no short flash beside it");
  const two = B.snap([1.45, 1.55], grid, 10); assert.ok(B.moved(two, 1.55) - B.moved(two, 1.45) >= 0.09, "two cuts never fall together"); assert.deepEqual(B.snap([1, 2], [], 5).size, 2);
  const song = B.gridOf(0.5, 0.1, 6, 2.3); assert.ok(song.some((t) => near(t, 2.4)) && song.some((t) => near(t, 4.7)), "the song starts over");
});
const clip = (id: number, talk = false) => ({ id, name: `${id}.mov`, file: `c${id}.mp4`, ready: true, length: 12, lines: talk ? ["Keep a distance from 20 otters.", "Call your guide first.", "Then watch how they play."].map((text, i) => { const words = text.split(" ").map((t, n) => ({ t, s: 1 + i * 3.1 + n * 0.37, e: 1.3 + i * 3.1 + n * 0.37 })); return { s: words[0].s, e: words.at(-1)!.e, text, words }; }) : [] });
const video = (clips: any[]) => ({ next: 9, clips, music: null, hook: "Give one slice away", hookUntil: "", items: clips[0].lines.map((x: any, i: number) => ({ id: `1-${i}`, text: x.text, key: "", zoom: "none", cover: null })), scenes: [], ask: "Save this", at: "", length: 0 }) as any;

test("in every style what is seen follows the beat, by 0.12 seconds at most, and no spoken word moves", () => {
  const grid = (length: number) => B.gridOf(0.47, 0, length); let moves = 0, on = 0;
  for (const { k, talk } of Y.forScreen() as any[]) {
    const v = video([clip(1, talk), clip(2), clip(3)]), lay = V.layout(v), said = V.spokenAt(lay), make = (b?: any) => (talk ? Y.planTalk(k, structuredClone(v), structuredClone(said), lay as any, {}, b) : Y.planQuiet(k, structuredClone(v), Y.wordsFor(k, "First it was empty. Then we painted. Now it is full.", "One room", "Save this"), 0.5, b)), a = make(), z = make(grid);
    assert.equal(z.length, a.length, k); assert.equal(z.shots.length, a.shots.length, k); if (k === "beat") { assert.deepEqual(z, a); continue; }
    for (const [x, y] of [["shots", "s"], ["short", "s"], ["long", "s"], ["texts", "s"], ["labels", "s"], ["panels", "s"], ["papers", "s"]] as [keyof typeof a, string][]) (a[x] as any[]).forEach((q, i) => { const n = (z[x] as any[])[i], d = Math.abs(n[y] - q[y]); assert.ok(d <= 0.12 + 0.034, `${k} ${x} ${d}`); assert.ok(n.e - n.s > 0.05, `${k} ${x}`); if (d > 0.001) { moves++; if (grid(z.length).some((t) => near(t, n.s, 0.018))) on++; } });
    assert.deepEqual(z.long.flatMap((g) => g.w.map((w) => w.s)), a.long.flatMap((g) => g.w.map((w) => w.s)), `${k}: words stay`);
    z.shots.forEach((x) => { assert.equal(x.frames, Math.max(1, Math.round((x.e - x.s) * 30)), k); const c = v.clips.find((q: any) => q.id === x.clip); assert.ok(x.from >= 0 && x.from + (x.e - x.s) * x.speed <= c.length + 0.05, k); }); if (!talk) z.shots.forEach((x, i) => assert.ok(!i || near(x.s, z.shots[i - 1].e, 0.002), `${k} gap`));
  }
  assert.ok(moves > 20, String(moves)); assert.equal(on, moves, "everything that moved stands on a beat");
});
test("the sound of a thing starts when the thing appears, and the brand's beat is known", async () => {
  for (const world of ["toy", "fold", "glass", "parts", "wood", "grown"]) { const s = effects(world, 0, 3, [{ t: 1, kind: "whoosh" }], 3, true); let top = 0; for (const x of s.l) top = Math.max(top, Math.abs(x)); const at = s.l.findIndex((x) => Math.abs(x) > top * 0.15) / RATE; assert.ok(at > 0.98 && at < 1.06, `${world} ${at}`); }
  const b = stepOf("toy", 0, 3, 20); assert.ok(b > 0.5 && b < 0.64); assert.ok(near((20 / b / 4) % 1, 0, 1e-6) || near((20 / b / 4) % 1, 1, 1e-6), "whole bars");
  const v = video([clip(1, true)]); assert.ok((await beatsFor("fast", v, "/none", 1))!(20).length > 20); v.tune = false; assert.equal(await beatsFor("fast", v, "/none", 1), undefined, "no music, nothing to follow"); assert.equal(await beatsFor("beat", v, "/none", 1), undefined);
});
