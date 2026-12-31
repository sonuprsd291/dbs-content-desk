import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
process.env.CONTENT_HUB_DATA = mkdtempSync(path.join(tmpdir(), "content-hub-prompt-"));
const { insert, one, patch } = await import("../src/db.ts"), P = await import("../src/prompt.ts"); await import("../src/plan.ts"); await import("../src/content.ts");
const words = (t: string, from = 0) => t.split(" ").map((x, i) => ({ t: x, s: from + i * 0.4, e: from + i * 0.4 + 0.3 }));
const clip = (id: number, ...says: string[]) => ({ id, name: `${id}.mov`, file: "", ready: true, length: 60, lines: says.map((t, i) => { const w = words(t, i * 10); return { s: w[0].s, e: w.at(-1)!.e, text: t, words: w }; }) }) as any;
const shot = (n: number, line: string, o = {}) => ({ n, clip: `clip-${n}`, time: "", size: "Close", angle: "Eye level", move: "", scene: "", action: `Action ${n}`, comp: "", light: "", line, text: "", props: "", ...o });

test("a line is found in the recording, also half wrong, twice, or in Hindi letters", () => {
  const heard = [...words("okay so your leads are coming but nobody is buying"), ...words("cut again", 8), ...words("Your leads are comming but nobody buys", 12)], x = P.heardAt("Your leads are coming, but nobody is buying.", heard);
  assert.equal(x.length, 2); assert.ok(x[0].s < 1 && x[1].s >= 12, "both takes, in their order"); assert.equal(P.heardAt("Save this for your next campaign.", heard).length, 0);
  assert.equal(P.heardAt("Paisa barbaad ho raha hai", words("पैसा बर्बाद हो रहा है")).length, 1); assert.equal(P.heardAt("Stop.", words("please stop now")).length, 1); assert.equal(P.heardAt("", heard).length, 0);
});
test("every line knows its scene", () => { assert.deepEqual(P.sceneOf(["Your leads are coming.", "And you smile.", "Check the form first."], [shot(1, "Your leads are coming"), shot(2, ""), shot(3, "Check the form first. Then the page.")]), [1, 1, 3]); assert.deepEqual(P.sceneOf(["One line"], []), [null]); });
test("takes are counted, one gets the star, and wrong numbers are refused", () => {
  const s: any = shot(1, "x"); P.markShot(s, { takes: 3 }); P.markShot(s, { best: 3 }); assert.deepEqual([s.takes, s.best], [3, 3]); P.markShot(s, { takes: 2 }); assert.equal(s.best, 0, "the starred take is gone");
  for (const b of [{ best: 3 }, { takes: -1 }, { takes: 1.5 }, { takes: "many" }]) assert.throws(() => P.markShot(s, b)); P.markShot(s, { done: true }); assert.equal(s.done, true); assert.equal(s.takes, 2);
});
test("the starred take is the first hint, with its exact line when all takes are there", () => {
  const line = "Your leads are coming, but nobody is buying.", clips = [clip(1, line, "Cut, again.", line), clip(2, line)], s = shot(1, line, { takes: 3, best: 2 });
  assert.deepEqual(P.starred([s, shot(2, "Save this")], clips), [`Shot 1, "${line}": take 2 of 3 is the best. That is 1-2.`]); assert.doesNotMatch(P.starred([{ ...s, takes: 4 }], clips)[0], /That is/, "one take was deleted, so nobody can say which line it is"); assert.match(P.starred([shot(5, "", { takes: 2, best: 1 })], clips)[0], /Action 5: take 1 of 2/);
});
test("the phone sees only what is being filmed, and what is said turns green", () => {
  const pid = insert("profiles", { name: "Bakery", kind: "service", language: "english", token: "a" }), script = 'HOOK\nYou: "Stop."\nSCRIPT\nYou: "Your leads are coming."\nOn screen: "Leads"\nYou: "Check the form first."\nCTA: Save', plan = JSON.stringify({ summary: "", shots: [shot(1, "Your leads are coming."), shot(2, "Check the form first.", { takes: 2, best: 1 })], setups: [], props: [], wardrobe: [], kit: [] });
  const add = (o: any) => insert("reels", { profile_id: pid, topic: "One", script, shots: plan, way: "film", stage: "approved", ...o }), id = add({}); add({ stage: "scripted" }); add({ way: "voice" }); add({ stage: "edited" }); add({ archived: "2026-01-01" });
  let [f, ...rest] = P.toFilm(pid); assert.equal(rest.length, 0); assert.equal(f.id, id); assert.deepEqual(f.lines.map((x) => [x.text, x.scene, x.said]), [["Your leads are coming.", 1, false], ["Check the form first.", 2, false]]); assert.equal(f.listened, false); assert.equal(f.shots[1].best, 1); assert.ok(!("script" in f));
  patch("reels", id, { video: JSON.stringify({ clips: [clip(1, "Your leads are coming")], items: [], scenes: [] }) }); [f] = P.toFilm(pid); assert.deepEqual(f.lines.map((x) => x.said), [true, false]);
  assert.ok(P.filming(pid, id)); assert.equal(P.filming(pid + 1, id), undefined, "another business"); patch("reels", id, { stage: "posted" }); assert.equal(P.filming(pid, id), undefined); assert.ok(one("SELECT id FROM reels WHERE id=?", id));
});
test("scenes follow the order of the video, also when a late scene repeats the opening words", () => {
  const shots = [{ n: 1, line: "This client got many leads" }, { n: 2, line: "Because someone asks the price" }, { n: 3, line: "Only twelve paid for it" }, { n: 14, line: "We got him ten thousand leads" }] as any;
  assert.deepEqual(P.sceneOf(["We got him ten thousand leads.", "Because someone asks the price and leaves.", "No bill, right?", "Only twelve paid for it."], shots), [1, 2, 2, 3]); assert.deepEqual(P.sceneOf(["Hello"], []), [null]);
});
