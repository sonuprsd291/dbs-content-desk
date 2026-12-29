import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

test("the Mac app keeps its data outside itself, and can ask if something is being made", async () => {
  const home = mkdtempSync(path.join(tmpdir(), "content-desk-app-")), port = 4390 + Math.floor(Math.random() * 100) * 2, { CONTENT_HUB_DATA: _, ...env } = process.env;
  const s = spawn(process.execPath, ["src/server.ts"], { stdio: "ignore", env: { ...env, HOME: home, CONTENT_DESK_HOME: path.join(home, "data"), CONTENT_DESK_FOLDER: path.join(home, "work"), CONTENT_HUB_KEYS: path.join(home, "keys"), PORT: String(port) } });
  try {
    let r: Response | null = null; for (let i = 0; i < 80 && !r; i++) { r = await fetch(`http://localhost:${port}/api/busy`).catch(() => null); if (!r) await new Promise((ok) => setTimeout(ok, 150)); }
    assert.deepEqual(await r!.json(), { busy: false }); assert.ok(existsSync(path.join(home, "data", "content-hub.db")));
    assert.match(await (await fetch(`http://localhost:${port}/`)).text(), /<title>Content Desk/, "the app knows its own page by this title");
  } finally { s.kill(); }
});
