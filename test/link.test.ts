import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

// A made-up Marketing Hub on this computer, and an empty database: nothing real is read or changed.
const calls: any[] = []; let requests: any[] = [], withSync = true, canWrite = true;
const hub = http.createServer(async (req, res) => {
  let s = ""; for await (const c of req) s += c;
  // Signing in: where it is, this app introduces itself, and it gets its pass.
  const at = `http://${req.headers.host}`, page: Record<string, unknown> = { "/.well-known/oauth-authorization-server": { authorization_endpoint: `${at}/ask`, token_endpoint: `${at}/token`, registration_endpoint: `${at}/new` }, "/new": { client_id: "c" }, "/token": { access_token: "a", refresh_token: "r", expires_in: 3600 } };
  if (page[req.url!]) { res.writeHead(200, { "content-type": "application/json" }); return void res.end(JSON.stringify(page[req.url!])); }
  const m = JSON.parse(s || "{}"), a = m.params?.arguments, text = (v: unknown) => ({ content: [{ type: "text", text: JSON.stringify(v) }] });
  if (m.method === "tools/call") calls.push({ name: m.params.name, ...a });
  if (m.params?.name === "content_hub_sync" && a.taken) requests = requests.filter((r) => !a.taken.some((t: any) => t.id === r.id));
  const result = m.method === "tools/list" ? { tools: [...(canWrite ? [{ name: "create_social_post", inputSchema: { properties: { external_ref: {} } } }] : []), ...(withSync ? [{ name: "content_hub_sync" }] : [])] } : m.params?.name === "content_hub_sync" ? text({ requests }) : m.params?.name === "create_social_post" ? text({ id: "h1", status: "needs_approval" }) : {};
  res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ jsonrpc: "2.0", id: m.id, result }));
});
await new Promise<void>((ok) => hub.listen(0, "127.0.0.1", ok)); hub.unref();
const keys = mkdtempSync(path.join(tmpdir(), "link-keys-"));
Object.assign(process.env, { MARKETING_HUB_URL: `http://127.0.0.1:${(hub.address() as any).port}`, CONTENT_HUB_KEYS: keys, CONTENT_HUB_DATA: mkdtempSync(path.join(tmpdir(), "link-data-")) });
writeFileSync(path.join(keys, "marketing-hub.json"), JSON.stringify({ client: "c", access: "a", refresh: "r", until: Date.now() + 3600_000 }));
const { all, insert, one, patch } = await import("../src/db.ts"), { itemsOf, syncAll } = await import("../src/link.ts"), H = await import("../src/hub.ts");
const make = (name: string, hub_id: string) => insert("profiles", { name, kind: "service", language: "english", token: name.toLowerCase().padEnd(32, "0"), hub_id });
const a = make("Aaaa", "client-a"); make("Bbbb", "");
const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;

test("work goes to the Hub and requests come back once", async () => {
  insert("reels", { profile_id: a, topic: "Own Reel", stage: "edited", date: "2099-01-02" }); insert("reels", { profile_id: a, topic: "Spare", buffer: 1 });
  requests = [{ id: id(1), kind: "reel", topic: "From the Hub", note: "Show the box", date: "2099-02-01" }, { id: id(2), kind: "carousel", topic: "Five tips", note: "For parents", date: null }, { id: id(3), kind: "nonsense", topic: "x", note: "", date: null }];
  await syncAll(4310);
  assert.deepEqual(calls.map((c) => c.client), ["client-a", "client-a"], "only the linked profile");
  assert.deepEqual(calls[0].items, [{ ref: "content-hub:aaaa0000:reels:1", kind: "reel", title: "Own Reel", stage: "ready", link: "http://localhost:4310/go/r1", date: "2099-01-02" }]);
  const r = one("SELECT * FROM reels WHERE hub_request=?", id(1)), p = one("SELECT * FROM posts WHERE hub_request=?", id(2));
  assert.deepEqual([r.topic, r.notes, r.date, r.stage], ["From the Hub", "Show the box", "2099-02-01", "idea"]); assert.deepEqual([p.type, p.title, p.topic, p.status], ["carousel", "Five tips", "Five tips\nFor parents", "plan"]);
  assert.deepEqual(calls[1].taken.map((t: any) => t.ref), [H.refOf({ token: "aaaa0000" }, "reels", r.id), H.refOf({ token: "aaaa0000" }, "posts", p.id)]); assert.equal(calls[1].items.length, 3);
  requests.unshift({ id: id(1), kind: "reel", topic: "From the Hub", note: "", date: null }); await syncAll(4310); // the answer was lost, so it is asked again
  assert.equal(all("SELECT id FROM reels WHERE hub_request=?", id(1)).length, 1);
});
test("states are told as they are, and old or archived work is left out", () => {
  const p = one("SELECT * FROM profiles WHERE id=?", a), reel = one("SELECT id FROM reels WHERE topic='Own Reel'");
  const stage = () => itemsOf(p, 1).find((x) => x.title === "Own Reel")?.stage;
  patch("reels", reel.id, { hub_sent: '{"id":"x"}' }); assert.equal(stage(), "sent"); patch("reels", reel.id, { stage: "posted", posted_at: new Date().toISOString().slice(0, 10) }); assert.equal(stage(), "posted");
  patch("reels", reel.id, { posted_at: "2020-01-01" }); assert.equal(stage(), undefined); patch("reels", reel.id, { stage: "idea", hub_sent: "", archived: "x" }); assert.equal(stage(), undefined);
});
test("words sent without files keep their reference, so sending again replaces them", async () => {
  const s = await H.sendToHub({ hub_id: "client-a" }, { ref: "content-hub:x:posts:1", kind: "carousel", text: "Hi", date: "2099-01-01", time: "10:00", media: [] });
  const c = calls.at(-1); assert.deepEqual([c.external_ref, c.kind, c.media, s.full, s.again], ["content-hub:x:posts:1", undefined, undefined, false, true]);
});
test("an older Hub without the tool is left alone", async () => {
  H.leaveHub(); withSync = false; writeFileSync(path.join(keys, "marketing-hub.json"), JSON.stringify({ client: "c", access: "a", refresh: "r", until: Date.now() + 3600_000 }));
  const n = calls.length; await syncAll(4310); assert.equal(calls.length, n);
});
test("a connection that may only look says so, and sends nothing", async () => {
  H.leaveHub(); canWrite = false; writeFileSync(path.join(keys, "marketing-hub.json"), JSON.stringify({ client: "c", access: "a", refresh: "r", until: Date.now() + 3600_000 }));
  assert.equal(H.lookOnly(), false, "not claimed before the Hub has answered"); await H.hubCan(); assert.equal(H.lookOnly(), true);
  const n = calls.length; await assert.rejects(H.sendToHub({ hub_id: "client-a" }, { ref: "x", kind: "text", text: "Hi", date: "2099-01-01", time: "10:00", media: [] }), /connect again/); assert.equal(calls.length, n);
});
test("after signing in again the person comes back to the page they were on", async () => {
  const signIn = async (from?: string) => { const u = new URL(await H.startHub(4310, from)); return H.finishHub(new URLSearchParams({ state: u.searchParams.get("state")!, code: "x" })); };
  H.leaveHub(); assert.equal(H.hubOn(), false); assert.equal(await signIn("publish/r4"), "publish/r4"); assert.equal(H.hubOn(), true);
  assert.equal(await signIn(), ""); for (const bad of ['"><script>', "//evil.example", "https://evil.example", "a b", "publish/r4/"]) assert.equal(await signIn(bad), "", bad);
});
