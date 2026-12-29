import assert from "node:assert/strict";
import { test } from "node:test";
import { better, judge, performText, statsOf } from "../src/perform.ts";
const row = (id: number, likes: number | null, o = {}) => ({ id, likes, source: `@p${id}`, posted: "2026-01-01", stats_at: "2026-03-01T00:00:00Z", ...o });
const many = [100, 100, 100, 100, 100].map((n, i) => row(i + 1, n));

test("public numbers are read, and what is missing stays empty", () => {
  const s = statsOf({ like_count: 526, comment_count: 277, upload_date: "20261202", description: "Comment “FORMS” and I’ll send you the full breakdown" });
  assert.deepEqual(s, { likes: 526, comments: 277, posted: "2026-12-02", asks: 1 });
  assert.deepEqual(statsOf({ like_count: null, comment_count: 8, description: "Leave a comment if you liked it" }), { comments: 8, asks: 0 });
});
test("the surest comparison wins: usual views, then the same creator, then all", () => {
  assert.equal(judge(row(9, 1000), many).level, "strong"); assert.match(judge(row(9, 1000), many).line, /other references/);
  const same = [1, 2, 3].map((i) => row(20 + i, 2000, { source: "@Big (Big One)" })), r = row(9, 1000, { source: "@big (big one)" });
  assert.equal(judge(r, [...many, ...same]).level, "weak"); assert.match(judge(r, [...many, ...same]).line, /this creator's other posts/);
  assert.equal(judge({ ...r, views: 90000, usual: 10000 }, [...many, ...same]).level, "strong");
});
test("a small account is not called weak, and hidden likes are not three likes", () => {
  assert.equal(judge(row(9, 10), many).level, "unknown"); assert.match(judge(row(9, 10), many).line, /small account/);
  assert.equal(statsOf({ like_count: 3, comment_count: 1464 }).likes, null);
});
test("nothing is guessed", () => {
  assert.equal(judge(row(9, null), many).level, "unknown");
  assert.equal(judge(row(9, 1000), many.slice(0, 2)).level, "unknown");
  assert.equal(judge(row(9, 30, { posted: "2026-02-27" }), many).level, "early");
});
test("strong ones come first and weak ones last, and asked-for comments are named", () => {
  const all = [...many, row(9, 1000), row(12, 500, { views: 100, usual: 1000 }), row(11, null)], j = (id: number) => judge(all.find((x) => x.id === id)!, all);
  assert.deepEqual([12, 11, 9, 1].sort((a, b) => better(j(a), j(b))), [9, 1, 11, 12]);
  assert.match(performText({ asks: 1 }, j(9)), /do not prove interest/);
});
