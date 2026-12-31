import test from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { mkdtempSync } from "node:fs";
process.env.CONTENT_HUB_DATA = mkdtempSync(path.join(os.tmpdir(), "ch-stop-"));
const L = await import("../src/learn.ts"), { sh } = await import("../src/media.ts");
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

test("Stop ends the program that is running, leaves no error, and the next try works", async () => {
  let after = false; const t = Date.now(); L.job("reel:1", "Working", async () => { await sh("sleep", ["20"]); after = true; });
  await wait(100); assert.equal(L.stopJob("reel:1"), true); assert.equal(L.jobsOf()["reel:1"].label, "Stopping"); assert.equal(L.stopJob("reel:1"), false);
  await wait(300); assert.ok(Date.now() - t < 5000); assert.equal(L.jobsOf()["reel:1"], undefined); assert.equal(after, false);
  let done = false; L.job("reel:1", "Again", async () => { await sh("true", []); done = true; }); await wait(300); assert.equal(done, true);
});
test("Stop reaches work between two steps, and only the work it was pressed for", async () => {
  let a = 0, b = 0; L.job("reel:2", "a", async () => { for (let i = 0; i < 10; i++) { await wait(40); L.step("reel:2")(`${i}`); a++; } }); L.job("reel:3", "b", async () => { for (let i = 0; i < 6; i++) { await wait(40); L.step("reel:3")(`${i}`); b++; } });
  await wait(100); L.stopJob("reel:2"); await wait(400); assert.ok(a < 5); assert.equal(b, 6);
});
test("work that sends or moves something cannot be stopped halfway", async () => {
  let done = false; L.job("post:1", "Sending", async () => { await wait(80); done = true; }, false); assert.equal(L.stopJob("post:1"), false); await wait(200); assert.equal(done, true); assert.equal(L.stopJob("nothing"), false);
});
