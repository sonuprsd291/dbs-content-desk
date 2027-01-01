import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
process.env.CONTENT_HUB_DATA ??= mkdtempSync(path.join(tmpdir(), "forms-"));
const { FORMS, FORM_KEYS, formFrom, formOf, mixForms, spokenCount } = await import("../src/forms.ts"), { asKind, STAY, GATES } = await import("../src/write.ts"), { BUYERS, about } = await import("../src/ai.ts");

test("a reference tells its kind", () => {
  for (const [t, k] of [["Talking head, car vlog", "talk"], ["Walk-and-talk, office tour", "talk"], ["Two-character comedy skit, split-scene phone call", "skit"], ["POV contrast meme, no voiceover", "pov"], ["Silent animated data chart", "numbers"], ["Faceless motion graphics explainer with voice-over", "steps"], ["Kinetic text brand promo, no person and no voice", "line"], ["Motion graphics product demo with voice-over, no people on camera", "steps"]] as const) assert.equal(formFrom(t), k, t);
  assert.equal(formFrom(""), null);
  assert.equal(formOf({ form: "" }, { format: "Talking head" }), "talk"); assert.equal(formOf({ form: "skit" }, { format: "Talking head" }), "skit"); assert.equal(formOf({ form: "" }), "story");
});
test("the mix follows the references and is never mostly stories", () => {
  const talk = Array(12).fill("Talking head outdoors"), plain = Array(9).fill("Faceless motion graphics explainer");
  for (const list of [[], talk, plain, Array(9).fill("Comedy skit")]) for (let n = 0; n <= 31; n++) {
    const m = mixForms(list, n), of = (k: string) => m.filter((x) => x === k).length; assert.equal(m.length, n);
    if (n >= 4) { assert.ok(of("story") >= 1 && of("story") <= Math.max(1, Math.floor(n * 0.3))); for (const k of FORM_KEYS) assert.ok(of(k) <= Math.ceil(n * 0.4) + 1, `${k} ${n}`); }
  }
  assert.ok(mixForms(talk, 10).filter((x) => x === "talk").length >= 3); assert.ok(mixForms([], 10).includes("talk")); assert.ok(mixForms(plain, 10).filter((x) => x === "talk").length <= 1); assert.ok(new Set(mixForms(talk, 10)).size >= 4);
});
test("a talking Reel is not judged as a story", () => {
  const whole = STAY.find((g) => g.name === "Whole story")!; assert.equal(asKind("story")(whole), whole); assert.equal(asKind("talk")(whole).test, FORMS.talk.check); assert.equal(asKind("talk")(whole).max, whole.max);
  assert.match(asKind("pov")(GATES.find((g) => g.name === "Length")!).test, /10 to 50/);
});
test("spoken words are counted without the words on screen", () => assert.equal(spokenCount('PLAN\nFor whom: owners\nSCRIPT\n[He sits]\nYou: "One two three."\nOn screen: "Big words"\nYou: "Four five."\nCAPTION\nYou: "no no"'), 5));
test("the size of the customers reaches every prompt", () => { assert.match(about({ buyers: "high", goal: "leads", language: "english" }), /Mostly customers who spend much/); assert.doesNotMatch(about({ buyers: "", goal: "leads", language: "english" }), /Size of those/); assert.equal(Object.keys(BUYERS).length, 3); });
test("the last asks are read, without hashtags and without the piece itself", async () => {
  const { insert } = await import("../src/db.ts"), R = await import("../src/reels.ts"); const p = insert("profiles", { name: "Asks", kind: "service", language: "english", goal: "leads", token: "asks" }) as number;
  const a = R.addReel({ id: p }, { topic: "one", form: "talk", script: 'SCRIPT\nYou: "Your report hides this."\nYou: "Check it tonight."\nCAPTION\nx\n\nCTA\nSend this to your sales head.\n\nHASHTAGS\n#a' }) as number;
  assert.deepEqual(R.asksOf(p), ["Send this to your sales head."]); assert.deepEqual(R.asksOf(p, { reel: a, post: 0 }), []); assert.equal(R.asksText([]), ""); assert.match(R.toldOf(p)[0], /one \| Your report hides this\. \| .*Check it tonight/);
  const { one } = await import("../src/db.ts"); const r = one("SELECT form, way FROM reels WHERE id=?", a); assert.equal(r.form, "talk"); assert.equal(r.way, "film");
});
test("every ask has to earn something for the brand", async () => { const { HONEST } = await import("../src/ai.ts"); for (const x of [/An enquiry:/, /A follower:/, /Reach:/, /shows a product or service of the brand/]) assert.match(HONEST, x); });
