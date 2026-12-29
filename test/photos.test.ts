import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";

process.env.CONTENT_HUB_DATA = mkdtempSync(join(tmpdir(), "hub-photos-"));
await import("../src/content.ts");
const { BASE, insert, one, patch } = await import("../src/db.ts"), P = await import("../src/photos.ts"), { photosFor } = await import("../src/brand.ts");
const dir = join(BASE, "Shop"); mkdirSync(dir, { recursive: true });
const id = insert("profiles", { workspace_id: 1, name: "Shop", kind: "shop", language: "english", token: "t1", folder: dir, hub_id: "h1" }), p = () => one("SELECT * FROM profiles WHERE id=?", id);
const jpg = join(process.env.CONTENT_HUB_DATA, "a.jpg"); execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "color=red:s=64x64", "-frames:v", "1", jpg]);
const heic = join(process.env.CONTENT_HUB_DATA, "a.heic"); execFileSync("sips", ["-s", "format", "heic", jpg, "--out", heic], { stdio: "ignore" });
const req = (f: string | Buffer) => Readable.from([typeof f === "string" ? readFileSync(f) : f]) as any;
P.saveList("h1", { business: "Shop", items: [{ name: "Parts on table", how: "From above.", kind: "photo" }, { name: "Shop front", how: "In daylight.", kind: "photo" }, { name: "Opening the box", how: "One take.", kind: "clip" }] });
P.saveList("h2", { business: "Other", items: [{ name: "X", how: "Y", kind: "photo" }] });

test("a photo is saved under its name, a second one is kept beside it, and HEIC becomes JPG", async () => {
  assert.equal((await P.addPhoto(req(jpg), p(), "Parts on table", "IMG_1.JPG")).file, "Parts on table.jpg");
  assert.equal((await P.addPhoto(req(heic), p(), "Parts on table", "IMG_2.HEIC")).file, "Parts on table 2.jpg");
  const l = (await P.photoList(p()))!; assert.deepEqual(l.map((x) => x.files.length), [2, 0, 0]);
  assert.deepEqual(readdirSync(dir).sort(), ["Parts on table 2.jpg", "Parts on table.jpg"]);
});
test("a file that is no picture, and a name that is not on the list, are refused and leave nothing behind", async () => {
  await assert.rejects(P.addPhoto(req(Buffer.from("hello")), p(), "Shop front", "a.jpg"));
  await assert.rejects(P.addPhoto(req(jpg), p(), "../out", "a.jpg"));
  assert.equal(readdirSync(dir).length, 2);
});
test("a clip is saved for a clip, and a photo in its place is refused", async () => {
  const mp4 = join(process.env.CONTENT_HUB_DATA!, "a.mp4"); execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "color=blue:s=64x64:d=1", "-pix_fmt", "yuv420p", mp4]);
  await assert.rejects(P.addPhoto(req(jpg), p(), "Opening the box", "a.jpg"), /video/); await assert.rejects(P.addPhoto(req(jpg), p(), "Opening the box", "a.mp4")); // a renamed photo
  assert.equal((await P.addPhoto(req(mp4), p(), "Opening the box", "IMG_3.MOV")).file, "Opening the box.mov"); assert.equal((await P.photoList(p()))![2].files.length, 1);
});
test("a test copy never writes in the person's own folder", async () => {
  const own = mkdtempSync(join(tmpdir(), "own-")); patch("profiles", id, { folder: own });
  await assert.rejects(P.addPhoto(req(jpg), p(), "Shop front", "a.jpg"), /test copy/); assert.equal(readdirSync(own).length, 0); patch("profiles", id, { folder: dir });
});
test("lists of businesses that are not in the app are kept apart", () => assert.deepEqual(P.otherLists().map((x) => x.business), ["Other"]));
test("a word that fits any picture does not choose a photo", async () => {
  writeFileSync(join(dir, "Together with your team.jpg"), readFileSync(jpg)); const { folder } = await import("../src/brand.ts"); await folder(p(), true);
  assert.deepEqual(await photosFor(p(), ["Grow with your ads together", "Which parts do you need?"]), { 1: "Parts on table 2.jpg" });
});
