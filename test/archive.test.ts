import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
process.env.CONTENT_HUB_DATA = mkdtempSync(path.join(tmpdir(), "content-hub-test-"));
const { MEDIA, all, insert, one, patch } = await import("../src/db.ts");
const A = await import("../src/archive.ts"), R = await import("../src/reels.ts"), L = await import("../src/learn.ts"), V = await import("../src/video.ts");
await import("../src/plan.ts"); await import("../src/content.ts");
const add = (name: string) => insert("profiles", { name, kind: "service", language: "hinglish", token: name });
const pid = add("One"), p = one("SELECT * FROM profiles WHERE id=?", pid);
const file = (n: string) => { writeFileSync(path.join(MEDIA, n), "x"); return n; }, there = (n: string) => existsSync(path.join(MEDIA, n));

test("an archived Reel is hidden, keeps its work and comes back", () => {
  const id = R.addReel(p, { topic: "a", date: "2020-01-01" }); R.save(id, "words");
  A.archive("reel", [id]);
  assert.equal(R.reelCards(pid).length, 0); assert.equal(R.moveLate(pid), 0); assert.equal(A.archived(pid).items[0].title, "a");
  A.archive("reel", [id], true);
  assert.equal(R.reelCards(pid)[0].id, id); assert.equal(one("SELECT script FROM reels WHERE id=?", id)!.script, "words");
});
test("deleting a Reel removes its copies only", async () => {
  const id = R.addReel(p, { topic: "b" }), other = R.addReel(p, { topic: "c" });
  for (const x of [id, other]) { mkdirSync(V.dirOf(x), { recursive: true }); writeFileSync(path.join(V.dirOf(x), "clip.mp4"), "x"); }
  await A.erase("reel", [id]);
  assert.ok(!existsSync(V.dirOf(id)) && existsSync(V.dirOf(other))); assert.ok(!one("SELECT 1 FROM reels WHERE id=?", id));
});
test("a recording goes with the last post that uses it", async () => {
  const a = insert("answers", { profile_id: pid, file: file("rec.mov"), status: "done" }), mk = (f: string) => insert("posts", { profile_id: pid, answer_id: a, type: "carousel", render: "ready", files: JSON.stringify([file(f)]) });
  const x = mk("x.png"), y = mk("y.png");
  await A.erase("post", [x]); assert.ok(!there("x.png") && there("y.png") && there("rec.mov"));
  await A.erase("post", [y]); assert.ok(!there("y.png") && !there("rec.mov"));
});
test("a deleted festival post leaves a mark, so it is not made again", async () => {
  const id = insert("posts", { profile_id: pid, type: "carousel", title: "Diwali", render: "ready", plan_key: "diwali-2030" });
  await A.erase("post", [id]); const r = one("SELECT status, title FROM posts WHERE id=?", id)!; assert.deepEqual([r.status, r.title], ["dropped", ""]);
});
test("an archived or deleted folder reference does not come back by itself; its own video stays", async () => {
  const own = path.join(mkdtempSync(path.join(tmpdir(), "refs-")), "v.mp4"); writeFileSync(own, "x");
  const id = L.addRef(p, { title: "r", key: "v.mp4", video: own }); patch("refs", id, { study: JSON.stringify({ ideas: ["idea one"] }), verdict: "use" });
  assert.equal(R.storedIdeas(p, 9).length, 1);
  A.hideIdea(pid, "idea one"); assert.equal(R.storedIdeas(p, 9).length, 0); A.hideIdea(pid, "idea one", true); assert.equal(R.storedIdeas(p, 9).length, 1);
  A.archive("ref", [id]); assert.equal(L.refCards(pid).length, 0); assert.equal(R.storedIdeas(p, 9).length, 0);
  await A.erase("ref", [id]); assert.ok(existsSync(own)); assert.ok(one("SELECT 1 FROM settings WHERE k=?", `noref:${pid}:v.mp4`));
});
test("nothing changes while one of the chosen is still being made", () => {
  const ok = insert("posts", { profile_id: pid, type: "text", render: "ready" }), busy = insert("posts", { profile_id: pid, type: "story", render: "working" });
  assert.throws(() => A.archive("post", [ok, busy]), /Wait/); assert.equal(one("SELECT archived a FROM posts WHERE id=?", ok)!.a, ""); patch("posts", busy, { render: "ready" });
});
test("the only profile stays; another is archived first, then deleted with everything of its own", async () => {
  assert.throws(() => A.archive("profile", [pid]), /only profile/);
  const two = add("Two"), q = one("SELECT * FROM profiles WHERE id=?", two); R.addReel(q, { topic: "z" }); L.addRef(q, { title: "r" }); insert("lessons", { profile_id: two, text: "t" }); insert("questions", { profile_id: two, theme: "own", text: "t", title: "t" });
  const mine = all("SELECT id FROM reels WHERE profile_id=?", pid).length;
  await assert.rejects(A.erase("profile", [two]), /Archive this profile first/);
  A.archive("profile", [two]); await A.erase("profile", [two]);
  assert.ok(!one("SELECT 1 FROM profiles WHERE id=?", two) && !one("SELECT 1 FROM reels WHERE profile_id=?", two)); assert.equal(all("SELECT id FROM reels WHERE profile_id=?", pid).length, mine);
});
test("new ideas show first, and used or archived ones do not come back", () => {
  insert("ideas", { profile_id: pid, topic: "Worry one", why: "w" }); insert("ideas", { profile_id: pid, topic: "Worry two", why: "w" });
  assert.deepEqual(R.storedIdeas(p, 9).slice(0, 2).map((x) => x.topic), ["Worry two", "Worry one"]);
  A.hideIdea(pid, "Worry one"); R.addReel(p, { topic: "Worry two" }); assert.ok(!R.storedIdeas(p, 9).some((x) => /Worry/.test(x.topic)));
});
test("running work tells when it started, and is gone when it is done", async () => {
  let end = () => {}; L.job("test:1", "Working", () => new Promise<void>((r) => { end = r; }));
  const j = L.jobsOf()["test:1"]; assert.ok(j.busy && Math.abs(Date.now() - j.at) < 1000);
  end(); await new Promise((r) => setTimeout(r, 5)); assert.equal(L.jobsOf()["test:1"], undefined);
});
