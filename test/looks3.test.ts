import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";
process.env.CONTENT_HUB_DATA = mkdtempSync(path.join(os.tmpdir(), "looks3-"));
const { insert, one, patch } = await import("../src/db.ts"), T = await import("../src/looks3.ts"), F = await import("../src/film.ts"), V = await import("../src/video.ts"), R = await import("../src/reels.ts"), { freePictures } = await import("../src/cut.ts");
await import("../src/plan.ts");
const { fixCast } = await import("../src/cast.ts");
const add = (name: string, o = {}) => one("SELECT * FROM profiles WHERE id=?", Number(insert("profiles", { workspace_id: 1, name, kind: "business", color: "#0A7F5A", language: "english", token: name, ...o })))!;
const kinds = (id: number) => T.looks3Of(id).map((x) => x.kind);

test("two businesses never start with the same 3D looks, also in the same trade", () => {
  const a = add("One", { niche: "Meta ads and websites" }), b = add("Two", { niche: "Meta ads and websites" }); T.startLooks3(a.id); T.startLooks3(b.id);
  assert.equal(kinds(a.id)[0], "day"); assert.equal(kinds(a.id).length, 5); assert.deepEqual(kinds(b.id).slice(1).filter((k) => kinds(a.id).slice(1).includes(k)), []);
  T.startLooks3(a.id); assert.equal(kinds(a.id).length, 5);
});
test("the looks of one business are not all drawn, lit and set the same", () => {
  const p = add("Mixed", { niche: "bakery" }); T.startLooks3(p.id); const art = kinds(p.id).slice(1).map((k) => T.KINDS3[k].art);
  assert.ok(new Set(art.map((x) => x.surface)).size > 1); assert.ok(new Set(art.map((x) => x.light)).size > 1); for (const k of ["stage", "duo", "sunset", "hard"]) assert.ok(art.filter((x) => x.light === k).length < 2); for (const k of ["poster", "mini"]) assert.ok(art.filter((x) => x.set === k).length < 2);
});
test("a deleted 3D look stays deleted and videos fall back; the last one cannot go", async () => {
  const p = add("Dropper"), l = T.startLooks3(p.id), x = l[2], id = Number(insert("reels", { profile_id: p.id, topic: "T", way: "voice" })); patch("reels", id, { look3_id: x.id }); patch("profiles", p.id, { look3_id: x.id });
  const row = () => one("SELECT * FROM reels WHERE id=?", id)!; assert.equal(T.chosenLook3(row()).id, x.id); await T.dropLook3(p.id, x.id); assert.equal(T.chosenLook3(row()).kind, "day");
  for (let i = 0; i < 12; i++) try { T.moreLooks3(p); } catch { break; } assert.ok(!kinds(p.id).includes(x.kind)); await assert.rejects(T.dropLook3(add("Other").id, l[0].id), /not found/);
  for (const y of T.looks3Of(p.id).slice(1)) await T.dropLook3(p.id, y.id); await assert.rejects(T.dropLook3(p.id, T.looks3Of(p.id)[0].id), /only look/);
});
test("daylight films as before; every other look says how", () => { assert.equal(T.artOf("day"), undefined); for (const k of Object.keys(T.KINDS3)) if (k !== "day") assert.ok(T.artOf(k)); assert.equal(new Set(Object.values(T.KINDS3).map((x) => JSON.stringify(x.art))).size, Object.keys(T.KINDS3).length); });
test("people are shown with the tool and in the place of their work", () => {
  const c = { ...fixCast({ people: [{ name: "A", role: "Runs an agency for websites" }, { name: "B", role: "A photographer" }, { name: "C", role: "Supplier who packs orders" }, { name: "D", role: "A friend" }] }), world: "studio", kind: 0 } as any, w = F.atWork(c);
  assert.deepEqual([w[1].prop, w[1].place], ["camera", "studio"]); assert.equal(w[2].place, "shop"); assert.ok(new Set(w.map((x) => x.prop)).size >= 3); assert.notEqual(F.atWork({ ...c, world: "fold" })[1].prop, "camera");
});
test("a full disk is said in plain words, and Blender's empty last line is never shown", () => {
  assert.match(F.whyFailed("OSError: [Errno 28] No space left on device\nError: script failed, file: 'x/film.py', exiting."), /no free space/);
  assert.match(F.whyFailed("Traceback\nKeyError: 'hat'\nError: script failed, file: 'x/film.py', exiting."), /KeyError: 'hat'/); assert.doesNotMatch(F.whyFailed("Error: script failed, file: 'x', exiting."), /script failed/);
  assert.throws(() => F.roomFor(1200, 700), /0\.7 GB free/); F.roomFor(500, 700);
});
test("a missing recording never blocks a script, a missing fact still does", () => {
  const s = freePictures('HOOK: "Look"\n[ADD: screen recordings of the new lead]\n[ADD: the price]'); assert.doesNotMatch(s, /ADD: screen/); assert.match(s, /Good to have: screen recordings of the new lead/); assert.match(s, /\[ADD: the price\]/);
});
test("the previews of two businesses say their own words", () => {
  const a = V.previewWords(add("Cakes", { niche: "bakery", pains: "The cake came late\nThe cream was sour", offers: "Birthday cakes, bread" }), 1), b = V.previewWords(add("Fixers", { niche: "laptop repair", pains: "They kept my laptop for weeks", offers: "Screen repair, battery change" }), 1);
  assert.notDeepEqual(a, b); assert.match(JSON.stringify(a), /cake|bread|cream/i); assert.match(JSON.stringify(b), /laptop|screen|battery/i);
});
test("each speaker gets a voice that fits", async () => {
  const { voiceFor, womanOrMan } = await import("../public/who.js" as string), say = "Who: Let's say Meera, who makes soaps. She wants new people.\nCUSTOMER: I paid you.\nMEERA: I have no order.\nYOU: Rohan lost his order. He called.";
  assert.equal(womanOrMan("MEERA", say), "woman"); assert.equal(womanOrMan("ROHAN", say), "man"); assert.equal(womanOrMan("CUSTOMER", say), ""); assert.equal(womanOrMan("NEHA", "", [{ name: "Neha", woman: true }]), "woman");
  const v = [["Kore", "Kore, woman, firm"], ["Aoede", "Aoede, woman, warm"], ["Puck", "Puck, man, upbeat"]]; assert.equal(voiceFor(v, ["Kore"], "woman"), "Aoede"); assert.equal(voiceFor(v, ["Kore"], "man"), "Puck"); assert.equal(voiceFor(v, ["Kore"], ""), "Puck"); assert.equal(voiceFor([["Kore", "Kore, woman, firm"]], ["Kore"], "man"), "Kore");
});
test("a video that stopped on the way goes on with its plan; a finished one or another kind is planned new", () => {
  const v: any = { at: "", clips: [{ ready: true, voice: { text: "x" } }], items: [{ id: "1-0" }], scenes: [{ kind: "people" }] }; assert.equal(V.planWaits(v, true), true); assert.equal(V.planWaits(v, false), false); assert.equal(V.planWaits({ ...v, at: "2026" }, true), false); assert.equal(V.planWaits({ ...v, scenes: [] }, true), false); assert.equal(V.planWaits({ ...v, clips: [{ ready: false, voice: {} }] }, true), false);
});
