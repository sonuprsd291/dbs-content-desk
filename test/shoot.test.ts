import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
process.env.CONTENT_HUB_DATA = mkdtempSync(path.join(tmpdir(), "content-hub-test-"));
delete process.env.CONTENT_DESK_FOLDER;
const { BASE, all, insert, one, patch, setting } = await import("../src/db.ts");
const F = await import("../src/folders.ts"), R = await import("../src/reels.ts"), A = await import("../src/archive.ts");
await import("../src/plan.ts"); await import("../src/content.ts");
const row = (id: number) => one("SELECT * FROM profiles WHERE id=?", id)!;
const get = (id: number) => one("SELECT * FROM reels WHERE id=?", id)!;
const add = (name: string, o = {}) => { const id = insert("profiles", { name, kind: "service", language: "english", token: String(Math.random()), ...o }); F.makeHomes(); return row(id); };
const video = (clips: any[], at = "") => JSON.stringify({ next: 9, clips, music: null, hook: "", hookUntil: "", items: [], scenes: [], ask: "", note: "", warn: "", by: "", at, length: at ? 3 : 0, stale: false });
const clip = (id: number, o = {}) => ({ id, name: `${id}.mov`, file: "", ready: true, length: 3, lines: [], ...o });

const inShoot = (p: any) => { const d = path.join(p.home, "Shoot"); return existsSync(d) ? readdirSync(d).sort() : null; };
/** A script the person approved and will shoot. */
const film = async (p: any, topic: string, o = {}) => { const id = R.addReel(p, { topic, way: "film" }); patch("reels", id, { script: 'HOOK: "Stop."\nSCRIPT\n"Stop paying for ads."\nCTA: "Save this."', stage: "approved", ...o }); await F.keepShoot(id); return id; };
/** The same moment, some seconds later. */
const later = async <T>(s: number, fn: () => Promise<T>) => { const now = Date.now; Date.now = () => now() + s * 1000; try { return await fn(); } finally { Date.now = now; } };

// ---------- the choice ----------
test("a new video starts with the last choice of its business", () => {
  const p = add("Bakery"), other = add("Clinic");
  assert.equal(get(R.addReel(p, { topic: "One" })).way, "", "nobody chose yet, so nothing is chosen for them");
  R.choseWay(p.id, "film"); assert.equal(get(R.addReel(p, { topic: "Two" })).way, "film");
  assert.equal(get(R.addReel(p, { topic: "Three", way: "voice" })).way, "voice", "a choice made in the plan comes first");
  assert.equal(get(R.addReel(other, { topic: "Four" })).way, "", "another business has its own last choice");
  R.choseWay(p.id, "wrong"); assert.equal(row(p.id).way, "film");
});
test("the person's own voiceover does not turn a filmed video into an AI one", () => {
  const p = add("Gym"), id = R.addReel(p, { topic: "Squats", way: "film" }); patch("reels", id, { script: "HOOK: Stop.", stage: "shot" });
  patch("reels", id, { video: video([clip(1, { voice: { api: "own", name: "Your voice", text: "Stop." } }), clip(2)]) }); R.settle(id);
  assert.equal(get(id).way, "film"); assert.equal(get(id).stage, "shot"); assert.equal(R.reelCards(p.id)[0].fixed, false);
  patch("reels", id, { video: video([clip(1, { voice: { api: "google", name: "Kore", text: "Stop." } }), clip(2)]) }); R.settle(id);
  assert.equal(get(id).way, "voice"); assert.equal(R.reelCards(p.id)[0].fixed, true, "an AI voice was made, so the way is settled");
});

// ---------- the folder ----------
test("approving a video the person shoots makes one folder with four parts and the script", async () => {
  const p = add("Clinic One"), idea = R.addReel(p, { topic: "Not yet", way: "film", date: "2026-01-05" }), ai = R.addReel(p, { topic: "With AI", way: "voice" });
  patch("reels", ai, { stage: "approved", script: "x" }); await F.keepShoot(idea); await F.keepShoot(ai); assert.equal(inShoot(p), null, "only an approved one that will be shot");
  const id = await film(p, "Why ads fail?", { date: "2026-01-05" }), dir = path.join(p.home, "Shoot", "2026-01-05 Why ads fail");
  assert.deepEqual(readdirSync(dir).sort(), ["Extra shots", "Music", "Raw clips", "Script and shot list.txt", "Voiceover"]);
  await F.keepShoot(id); await F.fileFinished(); assert.deepEqual(inShoot(p), ["2026-01-05 Why ads fail"], "made once"); assert.equal(await F.shootDir(id), dir);
  assert.deepEqual(readdirSync(p.home).sort(), ["Finished", "Photos and clips", "References", "Shoot"]);
});
test("the text file has the words, the shots in filming order and where files go", async () => {
  const p = add("Clinic Two"), shot = (n: number, action: string) => ({ n, clip: `c${n}`, time: "", size: "CU", angle: "Eye level", move: "", scene: "", action, comp: "", light: "", line: "", text: "", props: "" });
  const id = await film(p, "Tooth pain", { date: "2026-01-05", shots: JSON.stringify({ summary: "", shots: [shot(1, "Hold the X-ray"), shot(2, "Open the door")], setups: [{ name: "Door", location: "Entrance", look: "", notes: "", shots: [2] }, { name: "Desk", location: "", look: "", notes: "", shots: [1] }], props: ["X-ray"], wardrobe: [], kit: [] }) });
  const f = path.join(await F.shootDir(id), F.SHEET), text = readFileSync(f, "utf8");
  for (const x of ["Tooth pain", "Goes out on Monday", "5 January 2026", "Raw clips: ", "Stop paying for ads.", "2. Close, eye level", "- X-ray", 'CTA: "Save this."']) assert.ok(text.includes(x), x);
  assert.ok(text.indexOf("Open the door") < text.indexOf("Hold the X-ray")); assert.doesNotMatch(text.slice(0, text.indexOf("The whole script")), /[A-Z]{4,}/, "no headings in capitals");
  patch("reels", id, { script: 'SCRIPT\n"New words."' }); await F.keepShoot(id); assert.ok(readFileSync(f, "utf8").includes("New words."), "a new script replaces it");
  writeFileSync(f, "my own notes"); patch("reels", id, { script: 'SCRIPT\n"Third words."' }); await F.keepShoot(id); assert.equal(readFileSync(f, "utf8"), "my own notes", "changed by the person, so it is theirs");
  const two = await film(p, "Second"), g = path.join(await F.shootDir(two), F.SHEET); rmSync(g); patch("reels", two, { script: 'SCRIPT\n"Other."' }); await F.keepShoot(two); assert.ok(!existsSync(g), "thrown away, so it stays away");
});
test("the folder follows a new date and title, but not while files are coming in", async () => {
  const p = add("Clinic Three"), id = await film(p, "Old title"); assert.deepEqual(inShoot(p), ["Old title"]);
  patch("reels", id, { date: "2026-02-01", topic: "New: title" }); await F.keepShoot(id); assert.deepEqual(inShoot(p), ["2026-02-01 New title"]);
  patch("reels", id, { topic: "new: TITLE" }); await F.keepShoot(id); assert.deepEqual(inShoot(p), ["2026-02-01 new TITLE"], "only the letters changed");
  writeFileSync(path.join(await F.shootDir(id), "Raw clips", "a.mov"), "a"); patch("reels", id, { date: "2026-02-02" }); await F.keepShoot(id);
  assert.deepEqual(inShoot(p), ["2026-02-01 new TITLE"], "a file came in just now"); await later(20, () => F.keepShoot(id)); assert.deepEqual(inShoot(p), ["2026-02-02 new TITLE"]);
  assert.equal(readFileSync(path.join(await F.shootDir(id), "Raw clips", "a.mov"), "utf8"), "a");
  const same = await film(p, "new TITLE", { date: "2026-02-02" }); assert.deepEqual(inShoot(p), ["2026-02-02 new TITLE", "2026-02-02 new TITLE 2"]); await F.keepShoot(same); assert.equal(inShoot(p)!.length, 2);
});
test("a folder the person renamed keeps their name, and one they threw away stays away", async () => {
  const p = add("Clinic Four"), id = await film(p, "Mine"), dir = await F.shootDir(id), own = path.join(p.home, "Shoot", "Sunday shoot");
  renameSync(dir, own); assert.equal(await F.shootDir(id), own); patch("reels", id, { topic: "Other" }); await F.keepShoot(id); assert.deepEqual(inShoot(p), ["Sunday shoot"]);
  rmSync(own, { recursive: true }); await F.keepShoot(id); await F.fileFinished(); assert.deepEqual(inShoot(p), []); assert.equal(await F.shootDir(id), "");
  assert.equal(await F.openShoot(id), path.join(p.home, "Shoot", "Other"), "they asked for it again"); assert.deepEqual(readdirSync(path.join(p.home, "Shoot", "Other")).length, 5);
});
test("switching to AI removes an empty folder, and never one with a file of the person in it", async () => {
  const p = add("Clinic Five"), id = await film(p, "Empty"); writeFileSync(path.join(await F.shootDir(id), "Raw clips", ".DS_Store"), "");
  patch("reels", id, { way: "voice" }); await F.keepShoot(id); assert.equal(inShoot(p), null); assert.equal(F.hasShoot(id), false);
  patch("reels", id, { way: "film" }); await F.keepShoot(id); assert.deepEqual(inShoot(p), ["Empty"], "chosen again, so it is made again");
  for (const where of ["Raw clips", "Voiceover", "Extra shots", "Music", "", "Their folder"]) {
    const x = await film(p, `With a file ${where}`), dir = await F.shootDir(x), f = path.join(dir, where, "notes.pdf"); mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, "mine");
    patch("reels", x, { way: "voice" }); await F.keepShoot(x); assert.equal(readFileSync(f, "utf8"), "mine"); assert.ok(existsSync(path.join(dir, F.SHEET)), "nothing in it is touched");
    patch("reels", x, { way: "film" }); await F.keepShoot(x); assert.equal(await F.shootDir(x), dir, "and it is used again");
  }
});
test("a deleted video leaves nothing behind, except files of the person", async () => {
  const p = add("Clinic Six"), a = await film(p, "Empty"), b = await film(p, "Full"), f = path.join(await F.shootDir(b), "Raw clips", "a.mov"); writeFileSync(f, "a"); F.keepTaken(b, [{ bin: "raw", f: "a.mov", ino: 1, size: 1, at: 1, clip: 1 }]);
  await A.erase("reel", [a, b]); assert.deepEqual(inShoot(p), ["Full"]); assert.equal(readFileSync(f, "utf8"), "a");
  assert.equal(all("SELECT k FROM settings WHERE k LIKE 'shoot:reel:%' OR k LIKE 'taken:reel:%'").filter((x) => [a, b].some((n) => x.k.endsWith(`:${n}`))).length, 0, "a later video with the same number starts clean");
  const q = add("Clinic Gone"), c = await film(q, "Empty"); assert.ok(await F.shootDir(c)); A.archive("profile", [q.id]); await A.erase("profile", [q.id]); assert.ok(!existsSync(q.home));
});
test("odd names stay inside the business folder, and a test copy never touches real folders", async () => {
  const p = add("Clinic Seven"), root = path.join(p.home, "Shoot") + path.sep;
  for (const t of ["../../../x", "///", ".hidden", "[ADD: number]", "दाँत का दर्द 🦷", "a".repeat(400), "CON: <what>?"]) { const d = await F.shootDir(await film(p, t)); assert.ok(d.startsWith(root) && path.dirname(d) + path.sep === root && !path.basename(d).startsWith("."), d); assert.ok(existsSync(path.join(d, "Raw clips")), t); }
  const real = mkdtempSync(path.join(tmpdir(), "content-hub-real-")), q = add("Copied", { home: path.join(real, "Clinic") }), id = await film(q, "A"); assert.deepEqual(readdirSync(real), []); assert.equal(await F.openShoot(id), "");
  const other = path.join(real, "Theirs"); mkdirSync(path.join(other, "Raw clips"), { recursive: true }); insert("settings", { k: `shoot:reel:${id}`, v: JSON.stringify({ dir: other, name: "Theirs", ino: 1, own: false, sheet: null }) });
  patch("reels", id, { way: "voice" }); await F.keepShoot(id); await A.erase("reel", [id]); assert.deepEqual(readdirSync(other), ["Raw clips"]); assert.equal(setting(`shoot:reel:${id}`, ""), "");
  assert.ok(p.home.startsWith(BASE + path.sep)); assert.equal(F.folderTrouble(), "");
});
