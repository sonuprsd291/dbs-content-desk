import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
process.env.CONTENT_HUB_DATA = mkdtempSync(path.join(tmpdir(), "content-hub-test-")); delete process.env.CONTENT_DESK_FOLDER;
const { insert, one, patch } = await import("../src/db.ts"), D = await import("../src/ads.ts"), R = await import("../src/reels.ts"), L = await import("../src/learn.ts"), V = await import("../src/video.ts");
await import("../src/plan.ts"); const C = await import("../src/content.ts"), { spoken } = await import("../src/voice.ts");
const p = one("SELECT * FROM profiles WHERE id=?", insert("profiles", { name: "Tiffin House", kind: "shop", language: "english", token: "t", offers: "Lunch for 120 rupees" }))!;
const reel = (id: number) => one("SELECT * FROM reels WHERE id=?", id)!, post = (id: number) => one("SELECT * FROM posts WHERE id=?", id)!;
const SCRIPT = 'AD\nFor: office workers\n\nHOOK\nA cold box on a desk.\nOn screen: "Lunch at 3 again?"\nYou: "It is three, and your lunch is still on the way."\n\nSCRIPT\nOn screen: "Lunch at 3 again?"\n[Looks at the clock]\nYou: "It is three, and your lunch is still on the way."\nYou: "By then the meeting has started."\n\nSOUND\nA clock.\n\nCTA\nShop now';
const OPEN = { screen: "Who ate your lunch hour?", line: "You waited a whole hour for this box.", why: "people in a hurry" };

test("an ad takes only what belongs to it, and says a mistake in plain words", () => {
  const a = D.cleanAd({ goal: "sales", offer: " Lunch at one ", texts: ["a", "", "b"], of: 9, wrong: 1 });
  assert.equal(a.offer, "Lunch at one"); assert.deepEqual(a.texts, ["a", "b"]); assert.equal(a.of, null); assert.ok(!("wrong" in a));
  assert.equal(D.cleanAd({ spend: "₹1,250" }, a).spend, 1250); assert.equal(D.cleanAd({ spend: "" }, a).spend, null); assert.equal(D.cleanAd({ spend: "" }, a).goal, "sales");
  assert.throws(() => D.cleanAd({ goal: "money" }), /should bring/); assert.throws(() => D.cleanAd({ spend: "a lot" }), /number/);
  assert.equal(D.adOf({ ad: "" }), null, "organic content is no ad");
});
test("another opening changes the first sentence and the first words on screen, and nothing else", () => {
  const next = D.withOpening(SCRIPT, OPEN), a = SCRIPT.split("\n"), b = next.split("\n");
  assert.equal(spoken(next).split("\n")[0], OPEN.line); assert.ok(!next.includes("Lunch at 3 again?")); assert.equal(next.split(OPEN.screen).length, 3);
  assert.deepEqual(b.filter((x, i) => x !== a[i]).length, 4); assert.equal(spoken(next).split("\n")[1], "By then the meeting has started.");
  assert.throws(() => D.withOpening("Only an idea", OPEN), /first spoken line/);
});
test("a video ad starts without Claude as an outline, and keeps its goal and offer", async () => {
  const id = R.addReel(p, { topic: "Lunch comes late", way: "voice", ad: D.cleanAd({ goal: "sales", offer: "Hot lunch at one" }) }); await R.doStep(id, "script");
  const f = R.reelFull(reel(id)); assert.match(f.script, /Hot lunch at one/); assert.match(f.script, /\[ADD/); assert.equal(f.ad!.goal, "sales"); assert.equal(f.ad!.openings.length, 3); assert.ok(D.hasBlank(f.ad));
  assert.equal(R.reelCards(p.id).find((x) => x.id === id)!.ad!.goal, "sales"); assert.equal(R.reelFull(reel(R.addReel(p, { topic: "Organic" }))).ad, null);
});
test("a version for testing keeps the way, waits for approval and is made once", () => {
  const id = R.addReel(p, { topic: "Late lunch", way: "film", ad: D.cleanAd({ goal: "sales", texts: ["Lunch at one"], openings: [OPEN, { screen: "[ADD: words]", line: "x" }] }) }); patch("reels", id, { script: SCRIPT, stage: "edited", views: 5, video: "" });
  const v = C.otherOpening("reels", id, 0), r = R.reelFull(reel(v)); assert.equal(r.stage, "scripted"); assert.equal(r.way, "film"); assert.equal(r.views, null); assert.equal(r.ad!.of, id); assert.equal(r.ad!.opening, OPEN.screen); assert.deepEqual(r.ad!.texts, ["Lunch at one"]);
  assert.equal(C.otherOpening("reels", id, 0), v, "pressed twice, it is the same version"); assert.throws(() => C.otherOpening("reels", id, 1), /ADD/); assert.throws(() => C.otherOpening("reels", id, 4), /not there/);
  assert.equal(reel(id).script, SCRIPT, "the first ad stays as it was");
});
test("a picture ad: outline, blanks, words and warnings", async () => {
  const [{ id }] = C.addItems(p, [{ type: "picture", topic: "Lunch at one", date: "", ad: D.cleanAd({ goal: "visits", offer: "Lunch for 99 rupees" }) }]); await C.writePost(id);
  let x = post(id); assert.equal(x.status, "check"); assert.ok(D.hasBlank(D.adOf(x))); assert.match(x.warn, /ADD/);
  C.editAd("posts", id, { texts: ["Hot lunch for 99 rupees."], headlines: ["Lunch at one"], openings: [{ screen: "Still waiting for lunch?" }] }); x = post(id); assert.equal(x.caption, "Hot lunch for 99 rupees."); assert.equal(x.warn, "", "a price in the offer is known"); assert.ok(!D.hasBlank(D.adOf(x)));
  C.editAd("posts", id, { headlines: ["Save 50 percent"] }); assert.match(post(id).warn, /50/, "a number nobody gave is shown");
  const v = post(C.otherOpening("posts", id, 0)); assert.deepEqual(JSON.parse(v.slides), ["Still waiting for lunch?"]); assert.equal(v.status, "check"); assert.equal(D.adOf(v)!.of, id);
  assert.throws(() => C.editAd("posts", C.addItems(p, [{ type: "picture", topic: "Free", date: "" }])[0].id, { offer: "x" }), /not an ad/);
});
test("paid numbers stay out of the organic ones, and the cheapest enquiry comes first", () => {
  for (let i = 0; i < 5; i++) patch("reels", R.addReel(p, { topic: `Free ${i}` }), { stage: "posted", views: 100 });
  const ad = (spend: number, leads: number, topic: string) => patch("reels", R.addReel(p, { topic, ad: D.cleanAd({ spend }) }), { stage: "posted", views: 90000, leads }); ad(1000, 10, "Dear"); ad(500, 10, "Cheap"); ad(300, 0, "Nobody");
  assert.equal(L.results(p.id).count, 5); assert.ok(!L.results(p.id).lines.join().includes("Cheap"));
  const a = D.adResults(p.id); assert.deepEqual(a.map((x) => x.split(":")[0]), ["Cheap", "Dear", "Nobody"]); assert.match(a[0], /50 rupees for each/); assert.match(a[2], /no enquiries/);
});
test("the closing card of an ad says what its button says", () => {
  const v: any = { clips: [], items: [] }; V.plainPlan(v, p, { script: SCRIPT, topic: "x", ad: JSON.stringify(D.cleanAd({ goal: "sales" })) }); assert.equal(v.ask, "Shop now"); assert.equal(v.hook.replace(/"/g, ""), "Lunch at 3 again?");
});
test("an ad is never sent out as a post", async () => { const id = R.addReel(p, { topic: "x", ad: D.cleanAd({}) }); await assert.rejects(C.sendOn("reels", id, "2030-01-01", "10:00", () => {}), /Ads Manager/); });
test("an ad has its own checks, out of 100", () => { assert.equal(D.AD_GATES.reduce((a, g) => a + g.max, 0), 100); });
test("every script is asked what happens by second two, also by hand and with an older playbook", async () => {
  const W = await import("../src/write.ts"), name = D.SECOND.name; assert.ok(W.STAY.some((g) => g.name === name) && D.AD_GATES.some((g) => g.name === name)); assert.match(D.SECOND.test, /greeting, a logo or a plain title first scores 0/);
  assert.equal(W.byHand(null, false).filter((g) => g.name === name).length, 1); assert.equal(W.byHand({ viral: { gates: [D.SECOND] } } as any, false).length, 1); assert.equal(W.byHand(null, true), D.AD_GATES);
});
