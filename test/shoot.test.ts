import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
process.env.CONTENT_HUB_DATA = mkdtempSync(path.join(tmpdir(), "content-hub-test-"));
delete process.env.CONTENT_DESK_FOLDER;
const { insert, one, patch } = await import("../src/db.ts");
const F = await import("../src/folders.ts"), R = await import("../src/reels.ts");
await import("../src/plan.ts"); await import("../src/content.ts");
const row = (id: number) => one("SELECT * FROM profiles WHERE id=?", id)!;
const get = (id: number) => one("SELECT * FROM reels WHERE id=?", id)!;
const add = (name: string, o = {}) => { const id = insert("profiles", { name, kind: "service", language: "english", token: String(Math.random()), ...o }); F.makeHomes(); return row(id); };
const video = (clips: any[], at = "") => JSON.stringify({ next: 9, clips, music: null, hook: "", hookUntil: "", items: [], scenes: [], ask: "", note: "", warn: "", by: "", at, length: at ? 3 : 0, stale: false });
const clip = (id: number, o = {}) => ({ id, name: `${id}.mov`, file: "", ready: true, length: 3, lines: [], ...o });

// ---------- the choice ----------
test("a new video starts with the last choice of its business", () => {
  const p = add("Bakery"), other = add("Clinic");
  assert.equal(get(R.addReel(p, { topic: "One" })).way, "", "nobody chose yet, so nothing is chosen for them");
  R.choseWay(p.id, "film"); assert.equal(get(R.addReel(p, { topic: "Two" })).way, "film");
  assert.equal(get(R.addReel(p, { topic: "Three", way: "voice" })).way, "voice", "a choice made in the plan comes first");
  assert.equal(get(R.addReel(other, { topic: "Four" })).way, "", "another business has its own last choice");
  R.choseWay(p.id, "wrong"); assert.equal(row(p.id).way, "film");
});
test("the person's own voiceover does not turn a filmed video into an AI one", () => {
  const p = add("Gym"), id = R.addReel(p, { topic: "Squats", way: "film" }); patch("reels", id, { script: "HOOK: Stop.", stage: "shot" });
  patch("reels", id, { video: video([clip(1, { voice: { api: "own", name: "Your voice", text: "Stop." } }), clip(2)]) }); R.settle(id);
  assert.equal(get(id).way, "film"); assert.equal(get(id).stage, "shot"); assert.equal(R.reelCards(p.id)[0].fixed, false);
  patch("reels", id, { video: video([clip(1, { voice: { api: "google", name: "Kore", text: "Stop." } }), clip(2)]) }); R.settle(id);
  assert.equal(get(id).way, "voice"); assert.equal(R.reelCards(p.id)[0].fixed, true, "an AI voice was made, so the way is settled");
});
