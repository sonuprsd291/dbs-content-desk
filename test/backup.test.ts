import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
const data = (process.env.CONTENT_HUB_DATA = mkdtempSync(path.join(tmpdir(), "content-hub-backup-")));
const { insert, run } = await import("../src/db.ts"), B = await import("../src/backup.ts");
const disk = mkdtempSync(path.join(tmpdir(), "content-hub-disk-")), to = path.join(disk, B.NAME);

test("it is due once a night, and a Mac that slept makes it up", () => {
  const at = (d: string) => new Date(d), last = at("2026-12-30T03:00").toISOString();
  assert.equal(B.due("", at("2026-12-30T12:00")), true); assert.equal(B.due(last, at("2026-12-30T23:00")), false); assert.equal(B.due(last, at("2026-12-31T01:00")), false); assert.equal(B.due(last, at("2026-12-31T02:30")), true); assert.equal(B.due(last, at("2027-01-04T10:00")), true);
});
test("everything is copied, then only what changed, and the copy opens as a data folder", async () => {
  await assert.rejects(B.chooseBackup(path.join(data, "media")), /outside/); await assert.rejects(B.chooseBackup("/nope/none"), /not there/);
  insert("profiles", { name: "Shop", token: "t".repeat(32), kind: "shop", language: "english" }); mkdirSync(path.join(data, "edits/1/drawing"), { recursive: true }); writeFileSync(path.join(data, "edits/1/reel.mp4"), "one"); writeFileSync(path.join(data, "edits/1/drawing/x.jpg"), "x"); writeFileSync(path.join(data, "app.log"), "x");
  assert.equal(B.backupState().late, true); await B.chooseBackup(disk); await B.backUp(); assert.equal(B.backupState().late, false);
  assert.equal(readFileSync(path.join(to, "edits/1/reel.mp4"), "utf8"), "one"); assert.ok(!existsSync(path.join(to, "edits/1/drawing")) && !existsSync(path.join(to, "app.log")));
  const names = () => { const d = new DatabaseSync(path.join(to, "content-hub.db"), { readOnly: true }); const x = d.prepare("SELECT name FROM profiles").all().map((y: any) => y.name); d.close(); return x; }; assert.deepEqual(names(), ["Shop"]);
  rmSync(path.join(data, "edits/1/reel.mp4")); writeFileSync(path.join(data, "edits/1/cover.jpg"), "c"); run("UPDATE profiles SET name='New'"); await B.backUp();
  assert.ok(!existsSync(path.join(to, "edits/1/reel.mp4")) && existsSync(path.join(to, "edits/1/cover.jpg"))); assert.deepEqual(names(), ["New"]); assert.equal(readdirSync(path.join(to, "older")).length, 1, "the database before it is kept");
});
test("an empty app or a missing disk never touches a backup", async () => {
  run("DELETE FROM profiles"); await assert.rejects(B.backUp(), /empty/); assert.ok(existsSync(path.join(to, "edits/1/cover.jpg"))); assert.match(B.backupState().error, /empty/);
  rmSync(disk, { recursive: true }); await assert.rejects(B.backUp(), /Connect its disk/); assert.ok(!existsSync(disk)); assert.equal(B.backupState().late, false); assert.equal(B.backupState(new Date(Date.now() + 4 * 864e5)).late, true);
});
