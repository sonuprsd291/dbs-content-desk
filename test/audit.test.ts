// What the check of the whole app on 31 December 2026 found, so it cannot come back.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
const T = mkdtempSync(path.join(tmpdir(), "content-hub-audit-")), data = (process.env.CONTENT_HUB_DATA = path.join(T, "data")); process.env.ANTHROPIC_API_KEY = "test-only"; process.env.CONTENT_HUB_KEYS = path.join(T, "keys"); mkdirSync(data);
const D = await import("../src/db.ts"), A = await import("../src/archive.ts"), B = await import("../src/backup.ts"), H = await import("../src/hub.ts"), AI = await import("../src/ai.ts"), V = await import("../src/video.ts"), M = await import("../src/media.ts"), Y = await import("../src/styles.ts"); await import("../src/learn.ts"); await import("../src/plan.ts"); await import("../src/content.ts"); await import("../src/link.ts"); await import("../src/site.ts");
const add = (name: string) => D.insert("profiles", { name, kind: "shop", language: "hindi", token: `${name}${"x".repeat(32)}` });

test("a deleted post or business never lends its number, address or costs to a new one", async () => {
  const p = add("One"), a = D.insert("posts", { profile_id: p, type: "picture", render: "ready" }); await A.erase("post", [a]); assert.notEqual(D.insert("posts", { profile_id: p, type: "picture", render: "ready" }), a);
  const old = add("Old"); D.setSetting(`site:${old}`, "{}"); D.setSetting(`voice_${old}_google`, "Achird"); D.setSetting(`voice_${old}1_google`, "stays"); D.patch("profiles", old, { archived: "x" }); await A.erase("profile", [old]);
  assert.notEqual(add("New"), old); assert.equal(D.setting(`site:${old}`), ""); assert.equal(D.setting(`voice_${old}_google`), ""); assert.equal(D.setting(`voice_${old}1_google`), "stays");
});
test("a backup is never written over the data in use, and a new backup folder is really filled", async () => {
  const one = path.join(T, "one"), two = path.join(T, "two"), inside = path.join(T, "inside"); for (const x of [one, two, inside]) mkdirSync(x);
  symlinkSync(data, path.join(inside, B.NAME)); D.setSetting("backup_folder", inside); await assert.rejects(B.backUp(), /its own backup folder/); assert.ok(existsSync(path.join(data, "content-hub.db")) && !existsSync(path.join(data, "older")));
  await B.chooseBackup(one); const first = B.backUp(); await B.chooseBackup(two); await first; assert.ok(existsSync(path.join(two, B.NAME, "content-hub.db"))); assert.equal(B.backupState().late, false);
});
test("an answer of Claude that was cut off is counted, and said in plain words. A busy Hub stays connected", async () => {
  const was = globalThis.fetch, { z } = await import("zod"); globalThis.fetch = (async (u: any) => (String(u?.url ?? u).includes("oauth") ? new Response("{}", { status: 429 }) : new Response(JSON.stringify({ id: "m", type: "message", role: "assistant", model: "claude-opus-5-6", content: [{ type: "text", text: '{"a": "half' }], stop_reason: "max_tokens", usage: { input_tokens: 50000, output_tokens: 20000 } }), { headers: { "content-type": "application/json" } }))) as any;
  try {
    await assert.rejects(AI.ask("script", 1, "s", "u", z.object({ a: z.string() })), /cut off/); assert.equal(D.one("SELECT output o FROM ai_usage ORDER BY id DESC LIMIT 1")!.o, 20000);
    mkdirSync(process.env.CONTENT_HUB_KEYS!, { recursive: true }); writeFileSync(path.join(process.env.CONTENT_HUB_KEYS!, "marketing-hub.json"), JSON.stringify({ client: "c", access: "x", refresh: "good", until: 0 }));
    await assert.rejects(H.hubClients(), /busy/); assert.equal(H.hubOn(), true);
  } finally { globalThis.fetch = was; }
});
test("twenty cuts that end between two frames stay in time with the voice", async () => {
  const src = path.join(T, "long.mp4"), out = path.join(T, "kept.mp4"); await M.ff("-f", "lavfi", "-i", "color=s=64x64:r=30:d=62", "-f", "lavfi", "-i", "sine=r=48000:d=62", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", src);
  await M.keepParts(src, out, Array.from({ length: 20 }, (_, i) => ({ s: i * 3, e: i * 3 + 1 + 2 / 30 }))); assert.ok(Math.abs((await M.probe(out)).duration - 20 * (1 + 2 / 30)) < 0.04);
});
test("changed words mark the video as old until the new one is there, and an extra clip never stands still", () => {
  const w = (t: string, s: number, e: number) => ({ s, e, text: t, words: t.split(" ").map((x, i, a) => ({ t: x, s: s + (i * (e - s)) / a.length, e: s + ((i + 1) * (e - s)) / a.length })) });
  const v: any = { next: 4, items: [], scenes: [], hook: "", ask: "", music: null, at: "2026-01-01", clips: [{ id: 1, name: "", file: "a.mp4", ready: true, length: 12, lines: [w("We open at nine", 0, 3), w("Come and see us in the shop today", 3.2, 7), w("Bring your phone", 7.2, 11)] }, { id: 2, name: "", file: "b.mp4", ready: true, length: 1.2, lines: [] }, { id: 3, name: "", file: "c.mp4", ready: false, length: 0, lines: [] }] };
  v.items = v.clips[0].lines.map((x: any, i: number) => ({ id: `1-${i}`, text: x.text, key: "", zoom: "none", cover: null })); const lay = V.layout(v), plan = Y.planTalk("show", v, V.spokenAt(lay), lay); assert.ok(plan.shots.length); for (const s of plan.shots) { assert.equal(s.clip, 2, "a clip that was not read yet is never used"); assert.ok(s.e - s.s < 1.3); }
  const id = D.insert("reels", { profile_id: 1, topic: "x", video: JSON.stringify(v) }); V.change(id, { items: [{ id: "1-0", text: "We open at ten" }] }); assert.equal(JSON.parse(D.one("SELECT video FROM reels WHERE id=?", id)!.video).stale, true);
});
test("Hindi that arrives in pieces is saved whole, and a stopped upload keeps the old video", async () => {
  const dir = path.join(T, "app"), port = 4400 + (process.pid % 300); mkdirSync(path.join(dir, "refs"), { recursive: true });
  const app = spawn(process.execPath, ["src/server.ts"], { env: { ...process.env, CONTENT_HUB_DATA: dir, PORT: String(port), SHARE_PORT: String(port + 400), HOME: T }, stdio: "ignore" });
  const send = (url: string, parts: Buffer[], stop = false) => new Promise<number>((ok) => { const q = http.request({ port, host: "127.0.0.1", path: url, method: "POST", headers: { "content-type": "application/json", host: `localhost:${port}`, origin: `http://localhost:${port}`, "content-length": parts.reduce((a, x) => a + x.length, 0) + (stop ? 1000 : 0) } }, (r) => { r.resume(); ok(r.statusCode!); }); q.on("error", () => ok(0)); void (async () => { for (const x of parts) { q.write(x); await new Promise((r) => setTimeout(r, 40)); } if (stop) q.destroy(); else q.end(); })(); });
  try {
    for (let i = 0; i < 100 && !(await fetch(`http://localhost:${port}/api/busy`).catch(() => null)); i++) await new Promise((r) => setTimeout(r, 100));
    const b = Buffer.from(JSON.stringify({ name: "कीमत गलत है", kind: "shop", language: "hindi", goal: "sales", weekly: 3 })), at = b.indexOf(Buffer.from("क")) + 1; assert.equal(await send("/api/profiles", [b.subarray(0, at), b.subarray(at)]), 200);
    const db = new DatabaseSync(path.join(dir, "content-hub.db")); db.exec("PRAGMA busy_timeout=4000"); const p: any = db.prepare("SELECT id, name FROM profiles").get(); assert.equal(p.name, "कीमत गलत है");
    const f = path.join(dir, "refs/7.mp4"); writeFileSync(f, "old video"); db.prepare("INSERT INTO refs (id, profile_id, title, learn, video) VALUES (7, ?, 't', '', ?)").run(p.id, f); db.close();
    assert.equal(await send("/api/refvideo?ref=7&name=new.mp4", [Buffer.from("half")], true), 0); await new Promise((r) => setTimeout(r, 200)); assert.equal(readFileSync(f, "utf8"), "old video"); assert.deepEqual(readdirSync(path.join(dir, "refs")), ["7.mp4"]);
  } finally { app.kill(); }
});
test("a promise is found in every form, and a slide number is not a fact", async () => {
  const C = await import("../src/claims.ts"), P = await import("../src/pipeline.ts"), { strangeNumbers } = await import("../src/cut.ts"), f = C.RULES.finance, hard = (text: string) => C.claimsIn([{ where: "", text }], f).flatMap((x) => x.hard);
  for (const t of ["Guaranteed returns: ask us how", "Risk free: start today.", "Don't miss our guaranteed returns.", "Why not get guaranteed returns?"]) assert.ok(hard(t).length, t);
  for (const t of ["Hook: come and see us", "No one can guarantee this.", "We do not promise guaranteed returns."]) assert.equal(hard(t).length, 0, t);
  assert.deepEqual(strangeNumbers("₹५०० और 20", "20"), ["500"]); assert.deepEqual(P.warnings(D.one("SELECT * FROM profiles LIMIT 1"), null, "The four questions are on slide 7", ""), []);
});
test("another style and back: lists, small lines, prices and photos are all still there", async () => {
  const C = await import("../src/content.ts"), Z = await import("../src/posters.ts"), row = (text: string, value = "") => ({ text, value, mark: "none", icon: "bulb" }), p = D.one("SELECT * FROM profiles LIMIT 1")!, slides = ["Our bill", "Come today"], get = () => D.one("SELECT * FROM posts WHERE id=?", id)!;
  const design = Z.fixPieces([{ style: "check", rows: [row("One", "₹10"), row("Two", "₹20"), row("Three"), row("Four"), row("Five")] }, { style: "icons", art: "shop", sub: "Open till nine" }], slides, false), id = D.insert("posts", { profile_id: p.id, type: "carousel", topic: "x", title: "x", slides: JSON.stringify(slides), design: JSON.stringify(design), look: "cards", photos: JSON.stringify({ 1: "a.jpg" }), status: "check", step: "words", render: "none" });
  assert.throws(() => C.setPiece(get(), p, 0, { style: "compare" })); assert.equal(Z.fixPieces([{ ...design[0], style: "compare" }], ["x"], false)[0].rows.length, 5);
  D.setSetting("ai", "off"); await C.changeLook(id, "cut"); const cut = Z.piecesOf(get()); assert.ok(cut.every((x) => Z.LOOKS.cut.of.includes(x.style))); cut[0].rows[0].value = "₹15"; cut[1].sub = "Open till ten"; D.patch("posts", id, { design: JSON.stringify(cut) });
  await C.changeLook(id, "cards"); const back = Z.piecesOf(get()); assert.deepEqual([back[0].rows.length, back[0].rows[0].value, back[1].sub, get().photos], [5, "₹15", "Open till ten", '{"1":"a.jpg"}']);
  const short = Z.keepLook(Z.fixPieces([{ style: "bill", rows: [row("One", "₹10")] }, { style: "note" }], slides, false), slides, "note", false); assert.ok(short.every((x) => Z.LOOKS.note.of.includes(x.style)), "a slide stays in the style of its post");
});
test("a white highlight colour never makes the light parts of a drawing vanish on white", async () => {
  const M = await import("../src/motion.ts"), S = await import("../src/skins.ts"), { contrast } = await import("../src/design.ts"), b: any = { main: "#003DFB", dark: "#0A1F7A", accent: "#FEFEFE" };
  for (const n of [1, 2, 3, 4]) { const k: any = M.motion({ motion: M.startRecipe(n) } as any).inks(b); assert.ok(contrast(k.A, "#FFFFFF") > 1.2, `${n}: ${k.A}`); }
  assert.ok(contrast(S.second(b), "#FFFFFF") > 1.2); assert.equal(S.second({ ...b, accent: "#FFC94D" }), "#FFC94D", "a highlight that can be seen is used as it is");
});
