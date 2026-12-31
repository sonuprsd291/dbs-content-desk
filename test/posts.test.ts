import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

const data = mkdtempSync(path.join(tmpdir(), "posts-")), pics = path.join(data, "pics"); process.env.CONTENT_HUB_DATA = data; mkdirSync(pics);
const { insert, one, patch, MEDIA } = await import("../src/db.ts"), P = await import("../src/posters.ts"), E = await import("../src/eyes.ts"), C = await import("../src/content.ts"); await import("../src/plan.ts");
const brand: any = { name: "A <b>", handle: "a", website: "", main: "#003DFB", dark: "", accent: "", look: "bold", logo: null, logoDark: null, font: "" };
const page = (o: any = {}) => P.pageOf({ b: brand, pid: 1, slides: ["Hello there"], pieces: [P.NO], label: "", photos: {}, clips: {}, people: {}, tall: false, seed: 1, ...o });

test("only what can be drawn is kept", () => {
  const x = P.fixPieces([{ style: "compare", rows: [{ text: "one" }] }, { style: "nonsense" }, { style: "people", who: "none" }], ["a", "b", "c", "d"]);
  assert.deepEqual(x.map((y) => y.style), ["cut", "words", "people", "words"]); assert.equal(x[2].who, "brand");
  assert.equal(P.fixPieces([{ style: "people" }], ["a"], false)[0].style, "words", "no person without a cast");
  const two = P.fixPieces([{ style: "compare", rows: [{ text: "x" }, { text: "y" }, { text: "z" }] }], ["a"])[0].rows; assert.deepEqual(two.map((r) => r.mark), ["bad", "good"]);
});
test("a style that needs its own words is not forced on a slide", () => {
  const now = P.fixPieces([{ style: "check", rows: [{ text: "x" }, { text: "y" }] }, { style: "words" }], ["a", "Call them"]);
  assert.deepEqual(P.restyle(now, ["a", "Call them"], "steps").map((x) => x.style), ["steps", "words"]); assert.deepEqual(P.restyle(now, ["a", "Call them"], "cut").map((x) => x.art), ["bulb", "ring"]);
});
test("two brands do not get the same design, and words are safe in the page", () => {
  assert.notEqual(page(), page({ pid: 2 })); assert.ok(!page({ slides: ["<script>x</script>"] }).includes("<script>x")); assert.ok(page().includes("A &#60;b"));
});
test("a photo is chosen only when it fits", () => {
  const items = [{ path: "WhatsApp Image 2026-01-02 at 10.jpg", type: "photo", labels: "document" }, { path: "Parts on table.jpg", type: "photo", labels: "" }, { path: "IMG_22.jpg", type: "photo", labels: "laptop computer desk" }, { path: "VID_1.mp4", type: "clip", labels: "laptop" }];
  assert.deepEqual(E.choose(items, ["Message us on WhatsApp", "Which parts do you need?", "It is slow"], ["", "", "open laptop repair"], new Set(), false), { 1: "Parts on table.jpg", 2: "IMG_22.jpg" });
  assert.deepEqual(E.choose(items, ["It is slow"], ["open laptop repair"], new Set(), true), { 0: "VID_1.mp4" }, "a story takes the clip"); assert.deepEqual(E.choose(items, ["It is slow"], ["open laptop repair"], new Set(["IMG_22.jpg"]), false), { 0: "VID_1.mp4" }, "not the photo of the last post");
});
test("a carousel goes through its steps, with a photo and a clip from the folder", async () => {
  execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "testsrc=s=600x800:d=1", "-frames:v", "1", path.join(pics, "Parts on table.jpg")]); execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "testsrc=s=720x1280:d=2:r=25", "-pix_fmt", "yuv420p", path.join(pics, "Workshop.mp4")]);
  const pid = insert("profiles", { name: "Test shop", token: "a".repeat(32), folder: pics, color: "#0B7A75", kind: "shop", language: "english", goal: "leads", weekly: 3 }), id = insert("posts", { profile_id: pid, type: "carousel", topic: "Which parts do you need?", title: "x", status: "plan", render: "none" });
  await C.writePost(id); let x = one("SELECT * FROM posts WHERE id=?", id)!; assert.deepEqual([x.status, x.step, x.render], ["check", "words", "none"]); assert.equal(JSON.parse(x.photos)[0], "Parts on table.jpg"); assert.throws(() => C.toStep(x, "design"), /ADD/);
  const port = 4600 + Math.floor(Math.random() * 90) * 2, u = `http://localhost:${port}`, srv = spawn(process.execPath, ["src/server.ts"], { stdio: "ignore", env: { ...process.env, HOME: data, CONTENT_HUB_KEYS: path.join(data, "keys"), CONTENT_DESK_FOLDER: path.join(data, "work"), PORT: String(port), SHARE_PORT: String(port + 1) } });
  const post = (b: any) => fetch(`${u}/api/posts/${id}`, { method: "POST", headers: { "content-type": "application/json", origin: u }, body: JSON.stringify(b) }), now = () => one("SELECT * FROM posts WHERE id=?", id)!, made = async () => { for (let i = 0; i < 160 && now().render !== "ready"; i++) { assert.notEqual(now().render, "failed", now().error); await new Promise((r) => setTimeout(r, 150)); } assert.equal(now().render, "ready"); return JSON.parse(now().files) as string[]; };
  try {
    for (let i = 0; i < 80 && !(await fetch(`${u}/api/busy`).catch(() => null)); i++) await new Promise((r) => setTimeout(r, 100));
    assert.equal((await post({ slides: ["Which parts do you need?", "", "They call late", "Ask us"], design: [], caption: "Ask us" })).status, 200); assert.equal(JSON.parse(now().design).length, 3); assert.equal(now().render, "none", "nothing is drawn before the words are right");
    assert.equal((await post({ step: "design" })).status, 200); let f = await made(); assert.equal(f.filter((y) => y.endsWith(".png")).length, 3);
    assert.equal(readFileSync(path.join(MEDIA, f[0])).readUInt32BE(20), 1350);
    await post({ at: 1, photo: "Workshop.mp4" }); f = await made(); assert.ok(f[1].endsWith(".mp4") && existsSync(path.join(MEDIA, f[1].replace(/mp4$/, "jpg"))));
    await post({ at: 2, style: "words" }); await made(); assert.equal(JSON.parse(now().design)[2].style, "words"); assert.equal((await post({ at: 0, style: "zzz" })).status, 400);
    await post({ step: "" }); assert.equal(now().step, ""); assert.equal((await post({ status: "kept" })).status, 200); assert.equal((await post({ step: "words" })).status, 400, "a kept post has no way back to the words");
  } finally { srv.kill(); }
  patch("posts", id, { status: "dropped" });
});
test("an empty photo folder does not stop a post, a missing one does", async () => {
  const { readiness } = await import("../src/brand.ts"), empty = path.join(data, "empty"); mkdirSync(empty);
  const ok = async (folder: string) => (await readiness({ id: 99, folder, asks: "", audience: "", pains: "", niche: "", logo: "", nologo: 1, look: "bold", refs_folder: "" })).steps.find((x) => x.key === "folder")!.ok;
  assert.equal(await ok(empty), true); assert.equal(await ok(""), false); assert.equal(await ok(path.join(data, "gone")), false);
});
test("the words know who is drawn on the slides", () => {
  const cast: any = { people: [{ part: "customer", woman: true }, { part: "brand", woman: false }] }, folk = P.folkText(cast);
  assert.match(folk, /customer drawn there is a woman/); assert.match(folk, /brand drawn there is a man/); assert.equal(P.folkText({ ...cast, off: true }), ""); assert.ok(P.posterText("carousel", [], true, folk).includes("she and her")); assert.ok(!P.posterText("carousel", [], false, folk).includes("she and her"));
});
