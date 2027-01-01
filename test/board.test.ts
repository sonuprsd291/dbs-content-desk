import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
process.env.CONTENT_HUB_DATA = mkdtempSync(path.join(tmpdir(), "content-hub-board-"));
const B = await import("../src/board.ts"), D = await import("../public/board.js" as string);
const shot = (n: number, o = {}) => ({ n, clip: `clip-${n}`, time: "", size: "Medium", angle: "Eye level", move: "", scene: "Office", action: `Action ${n}`, comp: "", light: "", line: "", text: "", props: "", ...o });
const draw = { place: "office", table: false, people: [], things: [], hand: "none", words: "top", tone: "white", camera: "still", light: { kind: "window", from: "left", bounce: "none" }, hook: { what: "", at: "none", thing: 0 }, motion: [] } as any;

test("everything Claude may name can be drawn", () => {
  assert.deepEqual([...D.PLACES].sort(), [...B.PLACES].sort()); assert.deepEqual([...D.HANDS].sort(), [...B.HANDS].sort());
  assert.deepEqual([...D.THINGS].sort(), B.THINGS.filter((x) => x !== "none").sort());
  for (const k of ["LAMPS", "SIDES", "CAMERA", "WAYS", "PARTS"] as const) assert.deepEqual([...D[k]].sort(), [...B[k]].sort());
});
test("the pictures join the list as it is now", () => {
  const asked = [shot(1), shot(2), shot(3)], now = { summary: "", setups: [], props: [], wardrobe: [], kit: [], shots: [shot(1, { done: true, takes: 2 }), shot(2, { action: "Something else" }), shot(3)] } as any;
  const out = B.withBoard(now, asked as any, new Map([[1, draw], [2, draw]]));
  assert.equal(out.shots[0].done, true, "a tick made meanwhile stays"); assert.equal(out.shots[0].takes, 2); assert.ok(out.shots[0].draw);
  assert.equal(out.shots[1].draw, undefined, "changed meanwhile, so the old picture would be wrong"); assert.equal(out.shots[2].draw, undefined);
});
test("without Claude a picture still follows the words of the shot", () => {
  const top = D.guess(shot(1, { angle: "Top", action: "Open the note" })); assert.equal(top.people.length, 0); assert.equal(top.hand, "right"); assert.equal(top.things[0].kind, "paper");
  assert.equal(D.guess(shot(1, { scene: "Market street" })).place, "street"); assert.equal(D.guess(shot(1)).people.length, 1);
  assert.equal(D.guess(shot(1, { scene: "Dark card, made in the edit", action: "A car turns" })).place, "card");
});
test("the colours are only explained when they are seen", () => { assert.deepEqual(D.legend([{ draw }]).map((x: any) => x[1]), ["Light"]); assert.deepEqual(D.legend([{ n: 5, draw: { ...draw, camera: "in", hook: { what: "Notes" }, motion: [{ way: "up", what: "step forward" }] } }]).map((x: any) => x[1]), ["Light", "You or a thing moves"], "one mark beside the light"); assert.deepEqual(D.legend([{}]), []); });
test("words on a picture break between words and end with dots", () => { assert.deepEqual(D.fit("one two three four", 8, 2), ["one two", "three…"]); assert.deepEqual(D.fit("", 8, 2), []); });
