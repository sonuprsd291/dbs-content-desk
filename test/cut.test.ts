import test from "node:test";
import assert from "node:assert/strict";
import { mapTime, splitLong, strangeNumbers, toLines, toSegments, toSentences, total, type Word } from "../src/cut.ts";
import { pick, bankFor } from "../src/questions.ts";

const say = (text: string, at = 0, per = 0.3): Word[] => text.split(" ").map((t, i) => ({ t, s: at + i * per, e: at + (i + 1) * per }));

test("lines stay short, drop fillers and end at sentences", () => {
  const l = toLines([...say("Um most people think a slow laptop needs to be replaced."), ...say("That is wrong.", 6)]);
  assert.ok(l.every((x) => x.text.length <= 40));
  assert.ok(!l[0].text.toLowerCase().includes("um"));
  assert.equal(l.at(-1)!.text, "That is wrong.");
  assert.equal(toSentences(l).length, 2);
});
test("long pauses are cut and a removed line stays out", () => {
  const l = toLines([...say("One two three."), ...say("Four five six.", 3), ...say("Seven eight nine.", 4)]);
  const segs = toSegments(l, 10);
  assert.equal(segs.length, 2);
  assert.ok(total(segs) < 3.4);
  l[1].off = true;
  for (const g of toSegments(l, 10)) assert.ok(g.e <= 3.01 || g.s >= 3.89, JSON.stringify(g));
});
test("parts never overlap and times map in order", () => {
  const l = toLines(say(Array.from({ length: 60 }, (_, i) => (i % 7 === 6 ? "end." : "word")).join(" ")));
  l[3].off = true;
  const segs = toSegments(l, 18);
  segs.slice(1).forEach((g, i) => assert.ok(g.s >= segs[i].e - 1e-9));
  const m = l.filter((x) => !x.off).map((x) => mapTime(x.s, segs));
  m.slice(1).forEach((x, i) => assert.ok(x >= m[i]));
});
test("a long answer splits at sentence ends and covers every line once", () => {
  const l = toLines(say(Array.from({ length: 600 }, (_, i) => (i % 10 === 9 ? "end." : "word")).join(" ")));
  const r = splitLong(l);
  assert.ok(r.length >= 3);
  assert.equal(r[0][0], 0);
  assert.equal(r.at(-1)![1], l.length - 1);
  r.slice(1).forEach((x, i) => assert.equal(x[0], r[i][1] + 1));
});
test("numbers that were never said are flagged", () => {
  assert.deepEqual(strangeNumbers("Save 30,000 on 8 of 10. 45% off", "eight out of 10 saved 30000"), ["45"]);
});
test("questions: no repeats until all are used, good themes first", () => {
  const n = bankFor("service").length;
  const first = pick("service", "english", [], ["story"], 5);
  assert.equal(first[0].theme, "story");
  assert.equal(new Set(first.map((x) => x.theme)).size, 5);
  const used = pick("service", "english", [], [], n).map((x) => x.text);
  assert.equal(new Set(used).size, n);
  assert.ok(!used.slice(0, 5).includes(pick("service", "english", used.slice(0, 5), [], 1)[0].text));
});
test("a missing detail is found anywhere in a script, and normal words are not mistaken for one", async () => {
  const { BLANK } = await import("../src/cut.ts"), { readFileSync } = await import("node:fs");
  assert.ok(readFileSync(new URL("../public/common.js", import.meta.url), "utf8").includes(`BLANK = ${BLANK}`)); // the page uses the same rule
  for (const t of ["[ADD: price]", "[add: price]", '["Search terms" on screen: ADD: a real screenshot]']) assert.ok(BLANK.test(t), t);
  for (const t of ["Add: a comment", "[address on screen]", "ADDRESS: Delhi", "Please add job words"]) assert.ok(!BLANK.test(t), t);
});
