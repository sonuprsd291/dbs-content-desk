import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtempSync } from "node:fs";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
// A stand-in for Claude on this computer. The home folder is an empty one, so no real key is ever read.
const tmp = mkdtempSync(path.join(os.tmpdir(), "core-")); process.env.HOME = tmp; process.env.CONTENT_HUB_DATA = tmp; process.env.ANTHROPIC_API_KEY = "stand-in";
let replies: any[] = [], asked: any[] = [];
const srv = createServer((req, res) => { let t = ""; req.on("data", (d) => (t += d)); req.on("end", () => { asked.push(JSON.parse(t)); const r = replies.shift(); res.setHeader("content-type", "application/json"); res.end(JSON.stringify({ id: "m", type: "message", role: "assistant", model: "claude-opus-5-6", stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 1000, output_tokens: 100 }, ...r })); }); });
await new Promise<void>((ok) => srv.listen(0, "127.0.0.1", ok)); process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
await import("../src/video.ts");
const C = await import("../src/core.ts"), { setSetting, all, insert } = await import("../src/db.ts") as any, { writePost } = await import("../src/content.ts") as any;
const page = "https://buffer.com/resources/new-study", say = (x: any) => ({ content: [{ type: "text", text: typeof x === "string" ? x : JSON.stringify(x) }] });
const change = (o: any) => ({ do: "add", key: "", kind: "carousel", side: "both", text: "Show the finished result on slide 3, before the steps begin.", why: "Seen in 2 million posts", link: page, until: "", ...o });

test("each kind of content gets its own rules, and ads are kept apart", () => {
  const c = C.coreText("carousel"), ad = C.coreText("carousel", true), pic = C.coreText("picture");
  assert.match(c, /6 to 8 slides/); assert.doesNotMatch(c, /3 to 5 cards/); assert.match(ad, /3 to 5 cards/); assert.doesNotMatch(ad, /6 to 8 slides/); assert.doesNotMatch(pic, /6 to 8 slides|cards/);
  assert.doesNotMatch(c, /Special days/); assert.match(C.coreText("carousel", false, "A Diwali rush at the shop"), /Never with a greeting/); assert.match(C.coreText("reel", false, "Our year wrapped"), /form of a trend/);
  assert.equal(new Set(C.BASE.map((x: any) => x.key)).size, C.BASE.length);
});
test("a carousel stays light even when the answer was heavy", () => {
  const x = C.light(Array.from({ length: 6 }, () => ({ style: "steps", sub: "more", rows: [{}] })));
  assert.equal(x.filter((s: any) => s.rows.length).length, 2); assert.ok(x.filter((s: any) => s.sub).length <= 2);
});
test("only what an opened page supports is taken over, and fixed rules stay", () => {
  const before = C.rules().length;
  const lines = C.apply({ learned: [], changes: [change({}), change({ link: "https://elsewhere.com/x", text: "A rule nobody can find the source of." }), change({ do: "change", key: "carousel-size", text: "Use 20 slides with long texts on each one." }), change({ do: "stop", key: "trends-people" }), change({ do: "change", key: "mirror", text: "Start from a sentence the reader said this week." }), change({ kind: "trends", text: "Show the year as a boarding pass with real stops.", until: "2027-01-20" })] }, [page], 0.1, new Date("2026-12-31"));
  assert.equal(lines.length, 3); assert.equal(C.rules().length, before + 2); assert.match(C.coreText("carousel"), /6 to 8 slides/); assert.match(C.coreText("reel"), /sentence the reader said/);
  C.setRule("mirror", "back"); assert.match(C.coreText("reel"), /from their own week/); assert.throws(() => C.setRule("trends-people", "off"), /always counts/);
  C.setRule("object", "off"); assert.doesNotMatch(C.coreText("reel"), /everyday object/); C.setRule("object", "on");
});
test("what the person teaches counts at once and an update cannot change it", () => {
  C.teach("Always end with a question to the reader.", "story"); assert.match(C.coreText("story"), /end with a question/); assert.throws(() => C.teach("Always end with a question to the reader.", "story"), /already/);
  const mine = C.rules().find((x: any) => x.by === "you")!.key; assert.deepEqual(C.apply({ learned: [], changes: [change({ do: "stop", key: mine })] }, [page], 0), []); C.setRule(mine, "remove"); assert.doesNotMatch(C.coreText("story"), /end with a question/);
});
test("the app updates itself when a month has passed, and nothing about a client is sent", async () => {
  await assert.rejects(C.refresh(), /needs Claude/); assert.equal(C.isDue(), false);
  insert("profiles", { workspace_id: 1, name: "Secret Client", niche: "Dental", kind: "business", color: "#0A7F5A", language: "english", token: "a" });
  setSetting("ai", "on"); const later = Date.now() + 40 * 86400_000; assert.equal(C.isDue(later), true); assert.equal(C.isDue(later + 3600_000), false, "a failure is not tried again within a day");
  replies = [{ stop_reason: "pause_turn", content: [{ type: "web_search_tool_result", tool_use_id: "t", content: [{ type: "web_search_result", url: page, title: "x", encrypted_content: "e" }] }], usage: { input_tokens: 1000, output_tokens: 100, server_tool_use: { web_search_requests: 3 } } }, say("Notes: " + page), say({ learned: [], changes: [change({ text: "Put the price on the second card when it was given." })] })];
  const lines = await C.refresh(); assert.equal(lines.length, 1); assert.deepEqual(C.coreState().news[0].read, [page]); assert.match(C.coreState().news[0].notes!, /Notes/); assert.equal(C.coreState().news[0].left, 0); assert.equal(asked.length, 3); assert.equal(asked[0].tools[0].type, "web_search_20260318"); assert.equal(asked[1].messages.length, 2, "a paused search goes on");
  assert.doesNotMatch(JSON.stringify(asked), /Secret Client|Dental/); const usd = all("SELECT SUM(usd) usd FROM ai_usage WHERE purpose='core'")[0].usd; assert.ok(usd > 0.03, "searches are counted"); assert.ok(C.coreState().usd! > 0.03);
});
test("a page that could not be read changes nothing", async () => {
  replies = [say("I could not open it.")]; const n = C.rules().length; await assert.rejects(C.refresh(() => {}, "https://example.com/a"), /could not be read/); assert.equal(C.rules().length, n);
  await assert.rejects(C.refresh(() => {}, "https://www.instagram.com/p/abc"), /References page/);
});
test.after(() => { srv.close(); srv.closeAllConnections(); });
