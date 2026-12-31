import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
process.env.CONTENT_HUB_DATA = mkdtempSync(path.join(tmpdir(), "content-hub-claims-"));
const Q = await import("../src/claims.ts"), { insert, one } = await import("../src/db.ts");
const hard = (k: string, t: string) => Q.hardIn(t, Q.RULES[k]);

test("a brand gets the rules of its trade, and the person can choose others", () => {
  for (const [niche, want] of [["Third party pharma manufacturing", "pharma"], ["Dental clinic in Delhi", "pharma"], ["Health supplements and whey protein", "supplements"], ["Mutual fund and insurance advice", "finance"], ["NEET coaching institute", "education"], ["Perfume shop", ""], ["Laptop repair", ""], ["Marketing agency for clinics and schools", ""], ["Laptop repair training institute", "education"]]) assert.equal(Q.ruleOf({ niche }), want, niche);
  assert.equal(Q.ruleOf({ niche: "Perfume shop", claims: "general" }), "general"); assert.equal(Q.ruleOf({ niche: "Dental clinic", claims: "off" }), ""); assert.equal(Q.ruleOf({ niche: "Dental clinic", claims: "moon" }), "pharma");
});
test("strong words are found in English, Hinglish and Hindi", () => {
  for (const [k, t] of [["pharma", "This tablet cures diabetes."], ["pharma", "Best in India for skin."], ["pharma", "No side effects at all"], ["pharma", "100% safe"], ["pharma", "गारंटी के साथ इलाज"], ["pharma", "Bimari jad se khatam"], ["finance", "Guaranteed 12% every year"], ["finance", "Double your money in a year"], ["education", "100% placement"], ["education", "Naukri pakki"], ["supplements", "India's no. 1 protein"], ["general", "We guarantee it"]]) assert.ok(hard(k, t).length, t);
  for (const [k, t] of [["pharma", "Talk to your doctor first."], ["finance", "No one can guarantee returns."], ["finance", "Returns are not guaranteed."], ["finance", "Guarantee nahi dete hum"], ["finance", "रिटर्न की गारंटी नहीं है"], ["pharma", "We secure your data"], ["education", "A 1100 rupee book"]]) assert.deepEqual(hard(k, t), [], t);
  assert.ok(hard("pharma", "Not expensive, guaranteed").length, "a not in another part of the sentence does not count");
});
test("every fact and promise is listed once, and a plain sentence or question is not", () => {
  const r = Q.RULES.pharma, x = Q.claimsIn([{ where: "Script", text: "Is your skin dry?\nHi, I am Asha.\n8 out of 10 patients felt better in 4 weeks. You will see it too.\nIs a 100% cure possible?" }, { where: "Caption", text: "8 out of 10 patients felt better in 4 weeks.\n#guaranteed #cure" }], r);
  assert.deepEqual(x.map((y) => [y.where, y.promise, y.hard.length > 0]), [["Script", false, false], ["Script", true, false], ["Script", false, true]]);
});
test("a strong word holds a Reel back until there is proof for these exact words, also when only the video says it", () => {
  const p = { id: 1, niche: "Ayurvedic supplements" }, pid = Number(insert("profiles", { workspace_id: 1, name: "A", kind: "business", color: "#0A7F5A", language: "english", token: "a", niche: p.niche })), script = 'SCRIPT\nYou: "This powder cures joint pain."\nYou: "Take it with milk."\n\nCAPTION\nMade in Kerala.', id = Number(insert("reels", { profile_id: pid, topic: "x", script })), row = () => one("SELECT * FROM reels WHERE id=?", id);
  const now = () => Q.reelClaims(p, row(), null)!; assert.equal(now().open, 1); const c = now().list.find((x) => x.hard.length)!; assert.match(c.text, /cures/); assert.doesNotMatch(c.text, /You:/);
  Q.answer("reels", row(), now().list, { key: c.key, source: "Study 2025" }); assert.equal(now().open, 1, "a source alone is not the tick"); Q.answer("reels", row(), now().list, { key: c.key, proof: true }); assert.equal(now().open, 0); assert.equal(now().list.find((x) => x.key === c.key)!.source, "Study 2025");
  assert.equal(Q.reelClaims(p, { ...row(), script: script.replace("joint", "back") }, null)!.open, 1, "other words need their own proof"); assert.throws(() => Q.answer("reels", row(), now().list, { key: "gone", proof: true }), /changed/);
  assert.equal(Q.reelClaims(p, { ...row(), script: "SCRIPT\nHello" }, { hook: "Guaranteed relief", ask: "", items: [], scenes: [], clips: [] } as any)!.list[0].where, "Video"); assert.equal(Q.reelClaims({ niche: "Perfume shop" }, row(), null), null);
});
test("a post is checked in its slides, caption and ad words", () => { const x = Q.postClaims({ niche: "Coaching classes" }, { status: "kept", type: "carousel", title: "Your marks", slides: '["Selection ki guarantee"]', lines: "[]", design: "[]", body: "", caption: "120 students selected in 2025.", ad: "", proof: "" })!; assert.equal(x.open, 1); assert.deepEqual(x.list.map((y) => y.where), ["Title", "Slides", "Caption"]); });
