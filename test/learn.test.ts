import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
process.env.CONTENT_HUB_DATA = mkdtempSync(path.join(tmpdir(), "content-hub-test-"));
const { insert, one } = await import("../src/db.ts");
const { upgradeLearn } = await import("../src/learn.ts");
const { upgrade } = await import("../src/brand.ts");
try { upgrade(); } catch {}
upgradeLearn();
const R = await import("../src/reels.ts"), { tidyShots } = await import("../src/write.ts"), { tempo } = await import("../src/measure.ts");
const pid = insert("profiles", { name: "Test", kind: "service", language: "hinglish", token: "t" }), p = one("SELECT * FROM profiles WHERE id=?", pid);
const get = (id: number) => R.reelFull(one("SELECT * FROM reels WHERE id=?", id));

test("late Reels get free days, one a day, in order", () => {
  const a = R.addReel(p, { topic: "a", date: "2020-01-01" }), b = R.addReel(p, { topic: "b", date: "2020-01-02" }), t = new Date(); t.setDate(t.getDate() + 1);
  const iso = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10), busy = R.addReel(p, { topic: "c", date: iso(t) });
  assert.equal(R.moveLate(pid), 2);
  assert.ok(get(a).date > get(busy).date && get(b).date > get(a).date);
});
test("a changed script makes the score out of date and moves an idea on", () => {
  const id = R.addReel(p, { topic: "x" }); R.save(id, "one"); assert.equal(get(id).stage, "scripted");
  R.save(id, "two"); assert.equal(get(id).viral, null);
});
test("every shot has one number and one setup", () => {
  const s = { clip: "", time: "", size: "", angle: "", move: "", scene: "", action: "", comp: "", light: "", line: "", text: "", props: "" };
  const x = tidyShots({ summary: "", props: [], wardrobe: [], kit: [], shots: [{ n: 4, ...s }, { n: 9, ...s }, { n: 12, ...s }], setups: [{ name: "A", location: "", look: "", notes: "", shots: [9, 9, 77] }] });
  assert.deepEqual(x.shots.map((y) => y.n), [1, 2, 3]); assert.deepEqual(x.setups.map((y) => y.shots), [[2], [1, 3]]);
});
test("a script can be started without Claude from the format and the reference", () => {
  const t = R.plainScript({}, { skeleton: "HOOK: [x]" }, { study: { sound: "silence at 4s", visuals: "close face" } });
  assert.match(t, /^HOOK: \[ADD: x\]/); assert.match(t, /silence at 4s/); assert.match(t, /close face/);
});
test("silence has no beat", () => { assert.equal(tempo(new Array(800).fill(0)), null); });

test("what is learned changes only the rule it is about", async () => {
  const W = await import("../src/write.ts"), { startLook } = await import("../src/look.ts"), rule = (text: string) => ({ text, refs: [1] });
  const g: any = { look: startLook(1), learned: [], skills: [], changes: [{ part: "Hook", do: "remove", n: 1, text: "", refs: [] }, { part: "Hook", do: "change", n: 2, text: "B2", refs: [2, 99] }, { part: "Hook", do: "change", n: 9, text: "ghost", refs: [] }, { part: "Cuts", do: "add", n: null, text: "C", refs: [2] }] };
  const b = W.applyGrowth({ parts: [{ name: "Hook", rules: [rule("A"), rule("B"), rule("C")] }] } as any, g, new Set([1, 2]));
  assert.deepEqual(b.parts.find((x) => x.name === "Hook")!.rules, [{ text: "B2", refs: [1, 2] }, rule("C")]); assert.equal(b.parts.find((x) => x.name === "Cuts")!.rules[0].text, "C");
});
test("the person's instructions come first in every step, and new things are noticed", async () => {
  const L = await import("../src/learn.ts"), W = await import("../src/write.ts"), { patch } = await import("../src/db.ts");
  insert("playbooks", { profile_id: pid, data: JSON.stringify({ summary: "s", parts: [], viral: { goal: "", triggers: [], steps: [], gates: [] }, voice: { summary: "", rules: [], moves: [], avoid: [] }, edit: { rules: [], formats: [] }, look: { type: "serif" }, results: 0 }), created_at: "2099-01-01 00:00:00" });
  assert.equal(L.playbookOf(pid)!.fresh, 0); assert.equal(L.lookOf(p).type, "serif");
  patch("profiles", pid, { instructions: "Never use red", instructions_at: "2099-02-01T00:00:00Z", video_look: '{"type":"mono"}' });
  assert.equal(L.playbookOf(pid)!.fresh, 1); assert.equal(L.lookOf(p).type, "mono");
  for (const want of [["voice"], ["viral"], ["edit"], undefined] as any[]) assert.match(W.lessonText(L.learned(p, "x"), want), /^<instructions_from_the_person>[\s\S]*Never use red/);
  assert.match(L.withBook(p).playbook, /Never use red/); assert.deepEqual(L.keepLearning(), []); // Claude is off here, so nothing is spent
});
test("a Reel always stands at its real step", () => {
  const at = (stage: string, voice: boolean, clips: number, made: boolean) => R.settled(stage, { voice, clips, made });
  assert.equal(at("scripted", true, 1, false), "shot"); assert.equal(at("scripted", true, 1, true), "edited"); // a voice, then a video
  assert.equal(at("scheduled", true, 1, false), "shot"); assert.equal(at("scheduled", true, 1, true), "scheduled"); // a new voice asks for a new video
  assert.equal(at("approved", false, 2, false), "approved"); assert.equal(at("edited", false, 2, false), "shot"); assert.equal(at("edited", false, 0, false), "approved");
  assert.equal(at("posted", true, 1, false), "posted");
});
test("every kind of content has a place in the mix, and an honest outline", async () => {
  const C = await import("../src/content.ts");
  assert.deepEqual(C.mixOf(["reel", "story"], 4), ["reel", "story", "reel", "reel"]); assert.deepEqual(C.mixOf([], 3), []);
  for (const t of ["carousel", "story", "text", "video"]) assert.match(JSON.stringify(C.outline(t, "Topic", "Call us")), /\[ADD/);
  assert.equal(C.captionOf("HOOK\nHello\n\nCAPTION\nLine one\nLine two\n\nHASHTAGS\n#a #b"), "Line one\nLine two\n\n#a #b"); assert.equal(C.captionOf("HOOK\nHello"), "");
  assert.equal(C.captionOf("CAPTION\nOne\n\nCTA\nCall us\n\nHASHTAGS\n#a"), "One\n\n#a");
});
test("Marketing Hub answers are read safely", async () => {
  const H = await import("../src/hub.ts");
  assert.deepEqual(H.answerOf('event: message\ndata: {"id":2,"result":1}\n\n', 2), { id: 2, result: 1 }); assert.equal(H.answerOf("<html>", 1), null);
  assert.equal(H.hubPost({ id: 1, scheduledAt: "2026-12-30T20:00:00Z", text: "x" }).date, "2026-12-31"); assert.equal(H.hubPost({ date: "2026-12-30" }).date, "2026-12-30");
  const { profile, brand } = H.fromClient({ name: "A", businessType: "ecommerce", profile: { painPoints: "Hair fall", languages: "English" } });
  assert.deepEqual([profile.kind, profile.goal, profile.language, brand.pains], ["shop", "sales", "english", "Hair fall"]);
});
test("a story frame fills the phone and keeps the design", async () => {
  const { frame, slide } = await import("../src/design.ts");
  const b: any = { name: "A", handle: "", website: "", main: "#1746FF", dark: "", accent: "", look: "photo", logo: null, logoDark: null, font: "" };
  const f: any = frame(slide(b, "Hello", 0, 3, "", "/x.jpg")); assert.equal(f.h, 1920); assert.equal(f.layers[0].h, 1920); assert.ok(f.layers.filter((l: any) => l.type === "text").every((l: any) => l.y >= 250 && l.y + l.h <= 1670));
});
test("filming several Reels keeps each Reel's order and puts similar places together", async () => {
  const { mergeSetups, fullPlan } = await import("../src/reels.ts");
  const plan: any = { shots: [{ n: 1 }, { n: 2 }, { n: 3 }], setups: [{ name: "Desk", shots: [1] }] };
  assert.deepEqual(fullPlan(plan)!.setups.map((x) => x.shots), [[1], [2, 3]]); assert.equal(fullPlan(null), null); assert.equal(fullPlan({ ...plan, shots: [{ n: 1 }] })!.setups.length, 1);
  const u = (name: string, location: string) => ({ name, location, look: "" });
  const a = [u("A1", "office desk window"), u("A2", "street outside")], b = [u("B1", "kitchen shelf"), u("B2", "street outside")], d = [u("C1", "office desk window")];
  assert.deepEqual(mergeSetups([a, b, d]).map((x) => x.name), ["A1", "C1", "A2", "B1", "B2"]); assert.deepEqual(mergeSetups([]), []);
});
