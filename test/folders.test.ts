import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
process.env.CONTENT_HUB_DATA = mkdtempSync(path.join(tmpdir(), "content-hub-test-"));
delete process.env.CONTENT_DESK_FOLDER;
const { BASE, MEDIA, insert, one, patch } = await import("../src/db.ts");
const F = await import("../src/folders.ts"), A = await import("../src/archive.ts"), R = await import("../src/reels.ts"), V = await import("../src/video.ts"), B = await import("../src/brand.ts");
await import("../src/plan.ts"); await import("../src/content.ts");
const row = (id: number) => one("SELECT * FROM profiles WHERE id=?", id)!;
const add = (name: string, o = {}) => { const id = insert("profiles", { name, kind: "service", language: "english", token: String(Math.random()), ...o }); F.makeHomes(); return row(id); };
const inDone = (p: any) => { const d = path.join(p.home, "Finished"); return existsSync(d) ? readdirSync(d).sort() : null; };
const reel = (p: any, topic: string, date = "", hook = "") => { const id = R.addReel(p, { topic, date }); mkdirSync(V.dirOf(id), { recursive: true }); film(id, "one", "2026-01-02T08:00:00Z", hook); return id; };
const film = (id: number, words: string, at: string, hook = "") => { writeFileSync(path.join(V.dirOf(id), "reel.mp4"), words); patch("reels", id, { video: JSON.stringify({ next: 1, clips: [], music: null, hook, hookUntil: "", items: [], scenes: [], ask: "", note: "", warn: "", by: "", at, length: 3, stale: false }) }); };

test("a new business gets its connected folders, and two with one name stay apart", () => {
  const a = add("Test: Clinic / Delhi"), b = add("Test: Clinic / Delhi");
  assert.equal(a.home, path.join(BASE, "Test Clinic Delhi")); assert.equal(b.home, path.join(BASE, "Test Clinic Delhi 2"));
  assert.deepEqual(readdirSync(a.home).sort(), ["Ad references", "Finished", "Photos and clips", "References"]);
  assert.equal(a.ad_refs_folder, path.join(a.home, "Ad references")); assert.equal(a.folder, path.join(a.home, "Photos and clips")); assert.equal(a.refs_folder, path.join(a.home, "References"));
  assert.ok(add("../..").home.startsWith(BASE + path.sep)); assert.ok(add("///").home.startsWith(path.join(BASE, "Business")));
});
test("folders chosen earlier stay in use", () => {
  const p = add("Chosen", { folder: "/my/photos", refs_folder: "/my/refs" });
  assert.equal(p.folder, "/my/photos"); assert.equal(p.refs_folder, "/my/refs"); assert.deepEqual(readdirSync(p.home).sort(), ["Ad references", "Finished"]);
  const old = add("Older"); rmSync(old.ad_refs_folder, { recursive: true }); patch("profiles", old.id, { ad_refs_folder: "" }); F.makeHomes(); assert.ok(existsSync(row(old.id).ad_refs_folder), "a business from before gets it too");
  patch("profiles", old.id, { ad_refs_folder: "/my/ads" }); F.makeHomes(); assert.equal(row(old.id).ad_refs_folder, "/my/ads");
});
test("a finished Reel is saved by date and title, and a new version takes its place", async () => {
  const p = add("Reels"), id = reel(p, "Why ads fail?", "2026-01-05"); await F.fileFinished();
  assert.deepEqual(inDone(p), ["2026-01-05 Why ads fail.mp4"]);
  film(id, "two!", "2026-01-03T08:00:00Z"); patch("reels", id, { date: "2026-01-06" }); await F.fileFinished();
  assert.deepEqual(inDone(p), ["2026-01-06 Why ads fail.mp4"]); assert.equal(readFileSync(path.join(p.home, "Finished", "2026-01-06 Why ads fail.mp4"), "utf8"), "two!");
  rmSync(path.join(p.home, "Finished", "2026-01-06 Why ads fail.mp4")); await F.fileFinished(); assert.deepEqual(inDone(p), [], "moved away by the person, so it stays away");
});
test("a title with a blank uses the words of the opening", async () => {
  const p = add("Blank"); reel(p, "We got [ADD: number] leads", "2026-01-05", "Leads. Who paid?"); await F.fileFinished();
  assert.deepEqual(inDone(p), ["2026-01-05 Leads. Who paid.mp4"]);
});
test("a file the person changed is never replaced or deleted", async () => {
  const p = add("Mine"), id = reel(p, "A", "2026-01-05"), f = path.join(p.home, "Finished", "2026-01-05 A.mp4"); await F.fileFinished();
  writeFileSync(f, "my own cut"); film(id, "two!", "2026-01-03T08:00:00Z"); await F.fileFinished();
  assert.deepEqual(inDone(p), ["2026-01-05 A 2.mp4", "2026-01-05 A.mp4"]);
  await A.erase("reel", [id]); assert.deepEqual(inDone(p), ["2026-01-05 A.mp4"]); assert.equal(readFileSync(f, "utf8"), "my own cut");
});
test("only kept posts are saved, and slides stay together in order", async () => {
  const p = add("Posts"); for (const n of ["z.png", "b.png"]) writeFileSync(path.join(MEDIA, n), n);
  const id = insert("posts", { profile_id: p.id, type: "carousel", title: "Five tips", due: "2026-01-07", render: "ready", files: JSON.stringify(["z.png", "b.png"]) });
  await F.fileFinished(); assert.deepEqual(inDone(p), []);
  patch("posts", id, { status: "kept" }); await F.fileFinished();
  const d = path.join(p.home, "Finished", "2026-01-07 Five tips"); assert.deepEqual(readdirSync(d), ["1.png", "2.png"]); assert.equal(readFileSync(path.join(d, "1.png"), "utf8"), "z.png");
  await A.erase("post", [id]); assert.deepEqual(inDone(p), []);
});
test("deleting a business keeps every folder that has the person's files", async () => {
  add("Other"); const p = add("Gone"), q = add("Empty"); reel(p, "A", "2026-01-05"); await F.fileFinished(); writeFileSync(path.join(p.folder, "me.jpg"), "x");
  for (const x of [p, q]) { A.archive("profile", [x.id]); await A.erase("profile", [x.id]); }
  assert.deepEqual(readdirSync(p.home), ["Photos and clips"]); assert.ok(!existsSync(q.home));
});
test("finished work is never offered as a photo or clip", async () => {
  const p = add("Whole"); reel(p, "A", "2026-01-05"); await F.fileFinished(); writeFileSync(path.join(p.folder, "me.jpg"), "x");
  assert.deepEqual((await B.folder({ folder: p.home }, true)).items.map((x) => x.path), [path.join("Photos and clips", "me.jpg")]);
});

test("each use of Claude is counted for the Reel it was made for, and never for a later one", async () => {
  const L = await import("../src/learn.ts"), { used } = await import("../src/db.ts"), p = add("Costs"), a = R.addReel(p, { topic: "a" }), b = R.addReel(p, { topic: "b" });
  const work = (id: number, usd: number) => async () => { await new Promise((r) => setTimeout(r, 5)); used({ profile_id: p.id, purpose: "script", model: "x", input: 1, output: 1, usd }); };
  L.job(`reel:${a}`, "", work(a, 0.2)); L.job(`reel:${b}`, "", work(b, 0.5)); used({ profile_id: p.id, purpose: "week", model: "x", input: 1, output: 1, usd: 9 }); await new Promise((r) => setTimeout(r, 60));
  const spent = (id: number) => (R.reelFull(one("SELECT * FROM reels WHERE id=?", id)) as any).spent.map((x: any) => [x.purpose, x.n, x.usd]);
  assert.deepEqual(spent(a), [["script", 1, 0.2]]); assert.deepEqual(spent(b), [["script", 1, 0.5]]);
  R.removeReel(b); const c = R.addReel(p, { topic: "c" }); assert.notEqual(c, b, "a number is never given twice"); assert.deepEqual(spent(c), []);
});
test("a test copy never writes to, or deletes from, the real folders it knows about", async () => {
  const real = mkdtempSync(path.join(tmpdir(), "real-folders-")), p = add("Copied", { home: real }), id = reel(p, "Mine", "2026-01-05"); await F.fileFinished(); assert.deepEqual(readdirSync(real), []);
  const f = path.join(real, "keep.mp4"); writeFileSync(f, "x"); const s = (await import("node:fs")).statSync(f);
  insert("settings", { k: `filed:reel:${id}`, v: JSON.stringify({ sig: "x", dir: "", files: [{ f, size: s.size, at: s.mtimeMs }] }) }); await F.takeBack("reel", id); assert.ok(existsSync(f));
  await F.dropHome(real); assert.ok(existsSync(real)); rmSync(real, { recursive: true });
});

test("the person chooses where finished work is saved, and it moves along", async () => {
  const p = add("Picks"), dir = path.join(BASE, "My exports"), at = (d: string) => readdirSync(d).sort(); mkdirSync(dir); writeFileSync(path.join(dir, "mine.txt"), "x");
  const a = reel(p, "A", "2026-01-05"), b = reel(p, "B", "2026-01-06"), gone = reel(p, "C", "2026-01-07"); await F.fileFinished();
  writeFileSync(path.join(p.home, "Finished", "2026-01-06 B.mp4"), "my own cut"); rmSync(path.join(p.home, "Finished", "2026-01-07 C.mp4"));
  await F.setDone(p, dir);
  assert.equal(F.placeOf(row(p.id), "done"), dir); assert.deepEqual(at(dir), ["2026-01-05 A.mp4", "mine.txt"]); assert.deepEqual(inDone(p), ["2026-01-06 B.mp4"], "a changed copy stays, one moved away does not come back");
  reel(p, "D", "2026-01-08"); await F.fileFinished(); assert.deepEqual(at(dir), ["2026-01-05 A.mp4", "2026-01-08 D.mp4", "mine.txt"]);
  await A.erase("reel", [a]); assert.deepEqual(at(dir), ["2026-01-08 D.mp4", "mine.txt"]);
  await F.setDone(row(p.id), undefined, true); assert.equal(row(p.id).done_folder, ""); assert.deepEqual(at(dir), ["mine.txt"]); assert.deepEqual(inDone(p), ["2026-01-06 B.mp4", "2026-01-08 D.mp4"]);
  assert.ok(b && gone);
});
test("finished work never goes where the app reads, or to another business", async () => {
  const L = await import("../src/learn.ts"), p = add("Reads"), q = add("Neighbour"), sub = path.join(p.folder, "Done"); mkdirSync(sub);
  for (const d of [p.folder, p.refs_folder, p.ad_refs_folder, q.home, q.folder, path.join(q.home, "Finished"), path.join(BASE, "nowhere")]) await assert.rejects(F.setDone(p, d), Error, d);
  assert.equal(row(p.id).done_folder, "");
  await F.setDone(p, sub); reel(p, "A", "2026-01-05"); await F.fileFinished(); writeFileSync(path.join(p.folder, "me.jpg"), "x");
  assert.deepEqual((await B.folder(row(p.id), true)).items.map((x) => x.path), ["me.jpg"], "a finished video is never offered as a clip");
  for (const x of [p, q]) { await assert.rejects(L.setRefsFolder(row(x.id), sub), /Finished work/); await assert.rejects(L.setRefsFolder(row(x.id), sub, true), /Finished work/); await assert.rejects(B.setFolder(row(x.id), sub), /Finished work/); }
});
test("a chosen folder that is gone is reported, never made again, and the old copies stay", async () => {
  const p = add("Disk"), dir = path.join(BASE, "Disk one"); mkdirSync(dir); await F.setDone(p, dir); rmSync(dir, { recursive: true });
  reel(p, "A", "2026-01-05"); await F.fileFinished(); assert.ok(!existsSync(dir)); assert.match(F.folderTrouble(), /not there/);
  mkdirSync(dir); await F.fileFinished(); assert.deepEqual(readdirSync(dir), ["2026-01-05 A.mp4"]); assert.equal(F.folderTrouble(), "");
});
