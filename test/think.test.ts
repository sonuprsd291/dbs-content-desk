import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtempSync } from "node:fs";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
// A stand-in for Claude on this computer. The home folder is an empty one, so no real key is ever read.
const tmp = mkdtempSync(path.join(os.tmpdir(), "think-")); process.env.HOME = tmp; process.env.CONTENT_HUB_DATA = tmp; process.env.ANTHROPIC_API_KEY = "stand-in";
let answer: any = {}, asked: any[] = [];
const srv = createServer((req, res) => { let t = ""; req.on("data", (d) => (t += d)); req.on("end", () => { asked.push(JSON.parse(t)); res.setHeader("content-type", "application/json"); res.end(JSON.stringify({ id: "m", type: "message", role: "assistant", model: "claude-opus-5-6", content: [{ type: "text", text: JSON.stringify(answer) }], stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } })); }); });
await new Promise<void>((ok) => srv.listen(0, "127.0.0.1", ok)); process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
await import("../src/video.ts"); // makes every column a profile has
const { thinkWorld } = await import("../src/cast.ts"), { worldOf } = await import("../src/world.ts"), { insert, patch, setSetting } = await import("../src/db.ts") as any;
const add = (niche: string, token: string) => Number(insert("profiles", { workspace_id: 1, name: token, niche, kind: "business", color: "#0A7F5A", language: "english", token }));
test("the app itself thinks about the style of a new business, once, and only offers free ones", async () => {
  const a = add("Dental clinic", "a"); assert.equal((await thinkWorld({ id: a })).id, "stitch", "without Claude the trade decides"); assert.equal(asked.length, 0);
  setSetting("ai", "on"); const b = add("Dental clinic for children", "b"); answer = { key: "stitch2" };
  assert.deepEqual(await thinkWorld({ id: b }), { id: "stitch", kind: 2 }); const said = JSON.stringify(asked[0].messages); assert.match(said, /Dental clinic for children/); assert.doesNotMatch(said, /stitch1:/, "the one of another brand is not offered"); assert.match(said, /Soft and caring/);
  patch("profiles", b, { niche: "Laptop repair" }); assert.deepEqual(await thinkWorld({ id: b }), { id: "stitch", kind: 2 }); assert.equal(asked.length, 1, "asked once only");
  const c = add("Bakery", "c"); answer = { key: "moon9" }; assert.equal((await thinkWorld({ id: c })).id, "fold", "a useless answer falls back to the trade"); assert.deepEqual(worldOf({ id: c }).id, "fold");
});
test.after(() => { srv.close(); srv.closeAllConnections(); });
