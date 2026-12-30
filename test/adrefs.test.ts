import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
process.env.CONTENT_HUB_DATA = mkdtempSync(path.join(tmpdir(), "content-hub-test-"));
const { all, insert, one, patch } = await import("../src/db.ts");
const L = await import("../src/learn.ts"), B = await import("../src/brand.ts"), R = await import("../src/reels.ts"), W = await import("../src/write.ts"), A = await import("../src/archive.ts"), { ff } = await import("../src/media.ts"), { cleanAd } = await import("../src/ads.ts");
await import("../src/folders.ts"); await import("../src/content.ts");
const row = (id: number) => one("SELECT * FROM profiles WHERE id=?", id)!, add = (o = {}) => row(insert("profiles", { name: "Shop", kind: "shop", language: "english", token: String(Math.random()), ...o }));
const old = (f: string) => { const t = Date.now() / 1000 - 60; utimesSync(f, t, t); };
const study = (o = {}) => JSON.stringify({ hook_text: "h", story: "s", visuals: "v", sound: "q", edit: "e", takeaways: [], working: "", weak: "", borrow: "", ideas: ["An idea"], scores: { hook: 5, retention: 5, visual: 5, cta: 5 }, ...o });
const ref = (p: any, title: string, ad: boolean, o = {}) => { const id = L.addRef(p, { title, learn: title, ad }); patch("refs", id, { study: study(), studied_at: "2026-01-01T00:00:00Z", ...o }); return id; };
const book = (p: any, ad: number, text: string, look?: any) => insert("playbooks", { profile_id: p.id, ad, based_on: 3, data: JSON.stringify({ summary: text, parts: [{ name: ad ? "Product placement" : "Hook", rules: [{ text, refs: [] }] }], viral: { goal: "", evidence: "", mix: "", triggers: [], steps: [], gates: [] }, voice: { summary: "", rules: [], moves: [], openers: [], ctas: [], avoid: [] }, edit: { rules: [], formats: [] }, look }) });

test("the two folders are read apart: ads also as pictures and in subfolders", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "refs-")), org = path.join(dir, "Reels"), ads = path.join(dir, "Ads"), sub = path.join(ads, "Summer offer "); for (const d of [org, sub]) mkdirSync(d, { recursive: true });
  const film = (f: string, c: string) => ff("-f", "lavfi", "-i", `color=${c}:s=90x160:d=1`, "-frames:v", "10", f), pic = (f: string, c: string) => ff("-f", "lavfi", "-i", `color=${c}:s=400x500:d=1`, "-frames:v", "1", f);
  await film(path.join(org, "a.mp4"), "red"); await film(path.join(sub, "a.mp4"), "blue"); await pic(path.join(sub, "shot.jpeg"), "green"); await pic(path.join(org, "no.jpg"), "white"); writeFileSync(path.join(ads, "broken.png"), "x");
  for (const f of [path.join(org, "a.mp4"), path.join(sub, "a.mp4"), path.join(sub, "shot.jpeg"), path.join(org, "no.jpg"), path.join(ads, "broken.png")]) old(f);
  const p = add({ refs_folder: org, ad_refs_folder: ads }); assert.equal(await L.pickUp(), 3);
  const got = all("SELECT * FROM refs WHERE profile_id=? ORDER BY ad, key", p.id); assert.deepEqual(got.map((r) => [r.ad, r.key]), [[0, "a.mp4"], [1, "ad/Summer offer /a.mp4"], [1, "ad/Summer offer /shot.jpeg"]]);
  assert.equal(await L.pickUp(), 0, "nothing comes in twice"); assert.ok(L.refCards(p.id).find((r) => r.title === "shot")!.pic);
  // Moved to the other side, or deleted: the folder does not bring it back.
  L.moveRef(got[0].id, true); assert.equal(await L.pickUp(), 0);
  for (const r of got.slice(1)) { A.archive("ref", [r.id]); await A.erase("ref", [r.id]); } assert.equal(await L.pickUp(), 0);
});
test("a folder that is taken or holds everything is refused for ads", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "refs-")), org = path.join(dir, "r"), ads = path.join(dir, "a"); mkdirSync(org); mkdirSync(ads); const p = add({ refs_folder: org, home: path.join(dir, "home") });
  await assert.rejects(L.setRefsFolder(p, org, true), /already used/); await assert.rejects(L.setRefsFolder(p, dir, true), /more than ads/); await assert.rejects(L.setRefsFolder(p, homedir(), true), /more than ads/); await assert.rejects(L.setRefsFolder(p, "/", true), /more than ads/);
  await L.setRefsFolder(p, ads, true); assert.equal(row(p.id).ad_refs_folder, ads); assert.equal(row(p.id).refs_folder, org); await assert.rejects(L.setRefsFolder(row(p.id), ads), /used for ads/);
});
test("ads and organic content never learn from each other", () => {
  const p = add(), a = ref(p, "free visit ad", true, { facts: JSON.stringify({ length: 20, cuts: [1], firstCut: 1, shot: 2, longest: 4 }), study: study({ ad: { who: "", concept: "one idea", present: "", product: "in the hand at 3s", offer: "", proof: "", doubt: "", ask: "" } }) }), o = ref(p, "free visit reel", false);
  book(p, 0, "ORGANIC RULE"); const before = L.learned(p, "free visit", null, null, true); assert.equal(before.book, null, "no ad playbook yet, so none is used"); assert.equal(before.ref.id, a); assert.deepEqual(before.near, []);
  book(p, 1, "AD RULE"); const ad = W.lessonText(L.learned(p, "free visit", null, null, true), ["edit"]), org = W.lessonText(L.learned(p, "free visit"));
  assert.match(ad, /AD RULE/); assert.match(ad, /in the hand at 3s/); assert.match(ad, /average shot 2s/); assert.doesNotMatch(ad, /ORGANIC RULE|visit reel/); assert.match(org, /ORGANIC RULE/); assert.doesNotMatch(org, /AD RULE|visit ad|how_the_saved_ads/);
  assert.deepEqual(B.closeRefs(p.id, "free visit", 9).map((r) => r.id), [o]); assert.deepEqual(B.closeRefs(p.id, "free visit", 9, true).map((r) => r.id), [a]);
  assert.match(L.withBook(p, true).playbook, /AD RULE/); assert.doesNotMatch(L.withBook(p).playbook, /AD RULE/); assert.ok(R.storedIdeas(p).every((x) => x.ref_id === o));
});
test("only the side something was added to has something new to learn", () => {
  const p = add(); book(p, 0, "o"); book(p, 1, "a"); const fresh = (ad: boolean) => L.playbookOf(p.id, ad)!.fresh, [o, a] = [fresh(false), fresh(true)];
  const id = ref(p, "x", true, { studied_at: "2099-01-01T00:00:00Z" }); assert.deepEqual([fresh(false), fresh(true)], [o, a + 1]); L.moveRef(id, false); patch("refs", id, { studied_at: "2099-01-01T00:00:00Z" }); assert.deepEqual([fresh(false), fresh(true)], [o + 1, a]);
});
test("an ad takes its pace from the ads, and its colours and letters from the brand", () => {
  const p = add(), base = L.lookOf(p); book(p, 1, "a", { ...base, change: 1.3, words: 1, tone: base.tone === "dark" ? "light" : "dark", type: base.type === "mono" ? "hand" : "mono" });
  const ad = L.lookOf(p, true); assert.equal(ad.change, 1.3); assert.equal(ad.words, 1); assert.equal(ad.tone, base.tone); assert.equal(ad.type, base.type); assert.deepEqual(L.lookOf(p), base);
});
test("the ads playbook has the parts of marketing", () => {
  const g: any = { look: null, learned: [], skills: [], changes: [{ part: "Product placement", do: "add", n: null, text: "Show it in use by 3 seconds", refs: [1] }] }, b = W.applyGrowth({ parts: [] } as any, g, new Set([1]), true);
  assert.deepEqual(b.parts.slice(0, 7).map((x) => x.name), ["Concept", "Hook", "Presentation", "Product placement", "Offer", "Proof", "Doubts"]); assert.equal(b.parts[3].rules.length, 1); assert.ok(!W.applyGrowth({ parts: [] } as any, { ...g, changes: [] }, new Set()).parts.some((x) => x.name === "Offer"));
  assert.equal(cleanAd({ ref: 7 }).ref, 7); assert.equal(cleanAd({ ref: "x" }).ref, null);
});
