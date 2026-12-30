import assert from "node:assert/strict";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
process.env.CONTENT_HUB_DATA = mkdtempSync(path.join(tmpdir(), "content-hub-test-"));
delete process.env.CONTENT_DESK_FOLDER;
const { BASE, all, insert, one, patch, setting } = await import("../src/db.ts");
const F = await import("../src/folders.ts"), R = await import("../src/reels.ts"), A = await import("../src/archive.ts"), V = await import("../src/video.ts"), S = await import("../src/shoot.ts"), M = await import("../src/media.ts");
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
  assert.deepEqual(readdirSync(p.home).sort(), ["Ad references", "Finished", "Photos and clips", "References", "Shoot"]);
});
test("clips for one video are never listed as photos and clips for posts", async () => {
  const p = add("Whole folder"), id = await film(p, "Only here"); patch("profiles", p.id, { folder: p.home }); const { folder } = await import("../src/brand.ts");
  writeFileSync(path.join(await F.shootDir(id), "Raw clips", "take.mp4"), "x"); writeFileSync(path.join(p.home, "Finished", "done.mp4"), "x"); writeFileSync(path.join(p.home, "Photos and clips", "shop.jpg"), "x");
  assert.deepEqual((await folder(row(p.id), true)).items.map((x) => x.path), [path.join("Photos and clips", "shop.jpg")]);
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

// ---------- the words of the captions ----------
test("captions are spelled like the script, but only with words that were said", async () => {
  const { likeScript } = await import("../src/spell.ts"), hear = (t: string) => t.split(" ").map((x, i) => ({ t: x, s: i, e: i + 0.8 })), say = (heard: string, script: string) => likeScript(hear(heard), script).words.map((w) => w.t).join(" ");
  assert.equal(say("we got fifty enquiries on whatsapp today", "We got fifty inquiries on WhatsApp, today."), "We got fifty inquiries on WhatsApp, today.");
  assert.equal(say("so the follow up is late", "The follow-up is late."), "so the follow-up is late.", "a word that is not in the script stays as it was heard");
  assert.equal(say("the followup is late", "The follow up is late."), "The follow up is late.");
  assert.equal(say("we got 50 leads", "We got 15 leads."), "We got 50 leads.", "a number is never changed"); assert.equal(say("you can win", "You can't win."), "You can win.");
  assert.equal(say("it presses on the nerve so sleep well", "It presses on the nerve. So sleep well."), "It presses on the nerve. So sleep well.", "a sentence of the script starts with its capital"); assert.equal(say("on the nerve and then sleep well", "On the nerve. Sleep well."), "On the nerve. And then sleep well."); assert.equal(say("we compare it vs the old one", "We compare it vs. the old one."), "We compare it vs. the old one."); assert.equal(say("it is late iphone users wait", "It is late. iPhone users wait."), "It is late. iPhone users wait.");
  assert.equal(say("more blood pressure is on the nerve", "More blood presses on the nerve."), "More blood presses on the nerve.", "one word that was heard as two"); assert.equal(say("please call us tomorrow", "Please call tomorrow."), "Please call us tomorrow.", "an extra word was said"); assert.match(say("the customer is not happy", "The customers are happy."), /is not happy/);
  assert.equal(say("she called me", "So he called me."), "she called me."); assert.equal(say("yes", "A long script with other words."), "yes");
  assert.equal(say("क्या आप ads पर पैसा waste कर रहे हैं", "Kya aap ads par paisa waste kar rahe hain?"), "Kya aap ads par paisa waste kar rahe hain?", "Hindi letters become the letters of the script");
  const x = likeScript(hear("the followup is late"), "The follow up is late."); assert.equal(x.words.length, 5); assert.ok(x.words.every((w, i) => !i || w.s >= x.words[i - 1].e - 1)); assert.ok(x.fit > 0.9); assert.equal(likeScript(hear("quite another text"), "Stop paying for ads.").fit, 0);
  assert.deepEqual(likeScript([], "a").words, []); assert.deepEqual(likeScript(hear("a b"), "").words.map((w) => w.t), ["a", "b"]);
});

// ---------- what lies in the folder, and taking it in ----------
const HERE = mkdtempSync(path.join(tmpdir(), "content-hub-clips-")), quiet = () => {};
/** A small real clip. Every number gives another picture. */
const shoot = async (name: string, n = 1, seconds = 1) => { const f = path.join(HERE, name); await M.ff("-f", "lavfi", "-i", `color=c=0x${(n * 1234567 % 0xffffff).toString(16).padStart(6, "0")}:s=90x160:r=15:d=${seconds}`, "-f", "lavfi", "-i", `sine=f=${200 + n * 40}:d=${seconds}`, "-shortest", ...(/\.(m4a|mp3)$/.test(name) ? ["-map", "1:a"] : ["-pix_fmt", "yuv420p"]), f); return f; };
const into = async (id: number, from: string, to: string) => { const f = path.join(await F.shootDir(id), to); copyFileSync(from, f); return f; };
const clips = (id: number) => V.videoOf(get(id))?.clips.map((c) => c.name) ?? [];
test("the app counts what lies in the folder and waits for files that are still coming in", async () => {
  const p = add("Look"), id = await film(p, "Count"); assert.equal(await S.look(R.addReel(p, { topic: "No folder" })), null);
  assert.deepEqual(await S.look(id, true), { there: true, place: "Shoot / Count", text: "", n: 0, ready: false, copying: 0, have: { raw: 0, voice: 0, extra: 0, music: 0 }, odd: [] });
  const [a, song] = await Promise.all([shoot("a.mp4"), shoot("song.mp3")]);
  for (const x of ["Raw clips/2.mp4", "Raw clips/10.mp4", "beside.mp4", "Extra shots/hands.mp4", "Voiceover/me.mp4"]) await into(id, a, x); await into(id, song, "Music/song.mp3");
  const now = (await S.look(id, true))!; assert.equal(now.copying, 6, "they were written just now"); assert.equal(now.n, 0); assert.equal(now.ready, false);
  const x = (await later(10, () => S.look(id, true)))!; assert.equal(x.text, "3 clips, a voiceover, 1 extra shot and a song"); assert.equal(x.n, 6); assert.equal(x.copying, 0); assert.equal(x.ready, true); assert.deepEqual(x.have, { raw: 3, voice: 1, extra: 1, music: 1 });
  const dir = await F.shootDir(id); writeFileSync(path.join(dir, "Raw clips", "half.mov"), "half"); writeFileSync(path.join(dir, "Raw clips", ".hidden.mov"), "x"); writeFileSync(path.join(dir, "notes.txt"), "x"); writeFileSync(path.join(dir, "Extra shots", "door.jpg"), "x"); await into(id, song, "beside.mp3"); await into(id, a, "Music/clip.mp4");
  const y = (await later(10, () => S.look(id, true)))!; assert.equal(y.n, 6); assert.equal(y.copying, 1, "a half file may still be coming in"); assert.equal(y.ready, false, "it waits for the whole lot");
  const z = (await later(100, () => S.look(id, true)))!; assert.equal(z.copying, 0); assert.deepEqual(z.odd.map((t) => t.split(" ")[0]).sort(), ["beside.mp3", "clip.mp4", "door.jpg", "half.mov"]); assert.ok(z.odd.some((t) => /cannot be opened/.test(t)));
  rmSync(dir, { recursive: true }); assert.equal((await S.look(id))!.there, false);
});
test("files are copied in once, in the order of their names, and a changed one is noticed", async () => {
  const p = add("Take"), id = await film(p, "Take in"), [a, b, c, song] = await Promise.all([shoot("one.mp4", 1), shoot("two.mp4", 2), shoot("three.mp4", 3), shoot("tune.mp3", 4)]);
  const two = await into(id, a, "Raw clips/2.mp4"), ten = await into(id, b, "Raw clips/10.mp4"), extra = await into(id, c, "Extra shots/hands.mp4"); await into(id, song, "Music/tune.mp3");
  const was = [two, ten, extra].map((f) => { const s = statSync(f); return [s.ino, s.size, s.mtimeMs]; });
  await later(10, () => S.takeIn(id, quiet)); assert.deepEqual(clips(id), ["2.mp4", "10.mp4", "hands.mp4"]); assert.equal(V.videoOf(get(id))!.music!.name, "tune.mp3");
  assert.deepEqual([two, ten, extra].map((f) => { const s = statSync(f); return [s.ino, s.size, s.mtimeMs]; }), was, "their own files are as they were");
  const first = V.videoOf(get(id))!; assert.deepEqual(first.clips.map((x) => x.ready), [false, false, true], "nobody listens to an extra shot"); assert.deepEqual(S.extraOf(id), [first.clips[2].id]);
  assert.equal((await S.look(id, true))!.n, 0); await S.takeIn(id, quiet); assert.equal(clips(id).length, 3, "taken once");
  renameSync(ten, path.join(path.dirname(ten), "1.mp4")); assert.equal((await S.look(id, true))!.n, 0, "a new name is no new file");
  copyFileSync(c, two); assert.equal((await later(10, () => S.look(id, true)))!.text, "1 clip"); await later(10, () => S.takeIn(id, quiet));
  const now = V.videoOf(get(id))!; assert.deepEqual(now.clips.map((x) => x.name), ["10.mp4", "2.mp4", "hands.mp4"], "it takes the place of the old one"); assert.ok(!now.clips.some((x) => x.id === first.clips[0].id));
  renameSync(two, path.join(path.dirname(extra), "2.mp4")); assert.equal((await later(10, () => S.look(id, true)))!.text, "1 extra shot"); await later(10, () => S.takeIn(id, quiet)); assert.equal(clips(id).length, 3); assert.equal(S.extraOf(id).length, 2);
  rmSync(extra); await V.dropClip(id, now.clips[0].id); assert.equal((await S.look(id, true))!.n, 0); await S.takeIn(id, quiet); assert.deepEqual(clips(id).sort(), ["2.mp4", "hands.mp4"], "a file that left the folder stays in the video, a clip removed in the app does not come back");
});
test("a song alone is not a video yet, and a recording is new again after an AI voice", async () => {
  const p = add("Song"), id = await film(p, "Song first"); await into(id, await shoot("only.mp3", 6), "Music/only.mp3");
  const x = (await later(10, () => S.look(id, true)))!; assert.equal(x.text, "A song"); assert.equal(x.ready, false, "there is nothing to show yet");
  patch("reels", id, { video: video([clip(1)]) }); assert.equal((await later(10, () => S.look(id, true)))!.ready, true, "a clip was chosen in the app");
  const me = await into(id, await shoot("me.mp4", 7), "Voiceover/me.mp4"), s = statSync(me); F.keepTaken(id, [{ bin: "voice", f: "Voiceover/me.mp4", ino: s.ino, size: s.size, at: s.mtimeMs, clip: 1 }, { bin: "raw", f: "Raw clips/a.mp4", ino: 1, size: 1, at: 1, clip: 2 }]);
  assert.equal((await later(10, () => S.look(id, true)))!.text, "A song"); S.forgetVoice(id); assert.equal((await later(10, () => S.look(id, true)))!.text, "A voiceover and a song"); assert.deepEqual(F.takenOf(id).map((t) => t.bin), ["raw"]);
});
test("extra shots lie over the talking, never over the first line", () => {
  const line = (i: number) => ({ s: i, e: i + 0.9, text: `Line ${i}`, words: [] }), v = JSON.parse(video([clip(1, { lines: [0, 1, 2, 3, 4].map(line), length: 5 }), clip(2), clip(3), clip(4), clip(5)])), p = add("Lay");
  V.plainPlan(v, p, { script: "", topic: "x" }); assert.equal(v.items.length, 9); assert.equal(V.layExtra(v, [2, 3, 4, 5]), 2);
  assert.equal(v.items[0].cover, null); assert.deepEqual(v.items.filter((x: any) => x.cover).map((x: any) => x.cover), [2, 3]); assert.deepEqual(v.items.filter((x: any) => x.off).map((x: any) => x.id), ["4-0", "5-0"], "without a place it waits, switched off");
  const quietOnes = JSON.parse(video([clip(1), clip(2)])); V.plainPlan(quietOnes, p, { script: "", topic: "x" }); assert.equal(V.layExtra(quietOnes, [2]), 0); assert.equal(quietOnes.items.length, 2, "nobody talks, so every clip is shown");
});
const reads = M.kitReady() && (await M.locales().catch(() => ({ installed: [] as string[] }))).installed.includes("en_IN");
test("the person's own voiceover becomes the one voice, and their clips its pictures", { skip: !reads && "needs the speech reader of a Mac" }, async () => {
  const p = add("Voice"), id = await film(p, "Own voice", { script: 'SCRIPT\n"Stop paying for ads that nobody answers."\n"Call every lead within the hour."\nCTA\n"Save this."' }), dir = await F.shootDir(id);
  const speak = (words: string, to: string) => M.sh("say", ["-o", path.join(dir, "Voiceover", to), words]);
  await Promise.all([speak("Stop paying for ads that nobody answers.", "1.aiff"), speak("Call every lead within the hour. Save this.", "2.aiff"), shoot("door.mp4", 5).then((f) => into(id, f, "Raw clips/door.mp4"))]);
  assert.equal((await later(10, () => S.look(id, true)))!.text, "1 clip and a voiceover"); await later(10, () => S.takeIn(id, quiet));
  const v = V.videoOf(get(id))!, voice = v.clips[0]; assert.equal(voice.voice?.api, "own"); assert.equal(voice.name, "Your voiceover"); assert.deepEqual(v.clips.map((c) => !!c.voice), [true, false]);
  assert.equal(voice.lines.map((l) => l.text).join(" "), "Stop paying for ads that nobody answers. Call every lead within the hour. Save this.", "the ask at the end was said too"); assert.ok(voice.lines.every((l) => l.words.length === l.text.split(" ").length && l.e <= voice.length + 0.1)); assert.equal(v.warn, "");
  R.settle(id); assert.equal(get(id).way, "film"); assert.equal(get(id).stage, "shot"); assert.equal((await S.look(id, true))!.n, 0);
  V.plainPlan(v, p, get(id)); assert.ok(v.items.every((x) => x.id.startsWith(`${voice.id}-`) && x.cover === v.clips[1].id), "every line has their clip as its picture");
  const files = readdirSync(V.dirOf(id)).filter((f) => f.startsWith("voice-")); rmSync(path.join(dir, "Voiceover", "2.aiff")); assert.equal((await S.look(id, true))!.text, "A voiceover", "one recording less is another voice");
  await S.takeIn(id, quiet); const now = V.videoOf(get(id))!; assert.equal(now.clips[0].lines.map((l) => l.text).join(" "), "Stop paying for ads that nobody answers."); assert.equal(now.clips.length, 2); assert.ok(!files.some((f) => existsSync(path.join(V.dirOf(id), f))), "the old voice is gone from the app");
  await V.dropClip(id, now.clips[0].id); assert.equal((await S.look(id, true))!.n, 0, "taken out in the app, so it stays out");
});
test("a voiceover without sound says what to do", { skip: !reads && "needs the speech reader of a Mac" }, async () => {
  const p = add("Silent"), id = await film(p, "Silent"), f = path.join(await F.shootDir(id), "Voiceover", "a.wav"); await M.ff("-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-t", "2", f);
  await assert.rejects(later(10, () => S.takeIn(id, quiet)), /Nobody can be heard/); assert.deepEqual(clips(id), []); assert.equal(F.takenOf(id).length, 0); assert.deepEqual(readdirSync(V.dirOf(id)).filter((x) => /^(own|voice)/.test(x)), [], "nothing half made stays behind");
});
