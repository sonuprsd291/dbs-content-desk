// The connection to DBS Marketing Hub: clients come in, their calendar is shown here, and finished posts go there as drafts.
// The person signs in on the Hub's own page. This app only keeps the pass it gets, in a private file outside the project.
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { saveBrand } from "./brand.ts";
import { all, insert, one, patch } from "./db.ts";

const HUB = new URL(process.env.MARKETING_HUB_URL || "https://app.marketingwithdbs.com").origin;
const DIR = process.env.CONTENT_HUB_KEYS || path.join(homedir(), ".config/content-hub"), FILE = path.join(DIR, "marketing-hub.json");
type Saved = { client: string; access: string; refresh: string; until: number };
const read = (): Saved | null => { try { return JSON.parse(readFileSync(FILE, "utf8")); } catch { return null; } };
const save = (s: Saved) => { mkdirSync(DIR, { recursive: true, mode: 0o700 }); writeFileSync(FILE + ".new", JSON.stringify(s), { mode: 0o600 }); renameSync(FILE + ".new", FILE); };
export const hubOn = () => !!read();
export function leaveHub() { rmSync(FILE, { force: true }); session = ""; ready = false; tools = null; cache.clear(); }

const GONE = "Marketing Hub asks you to connect again. Open Settings.";
const post = (url: string, body: string, type: string, more: Record<string, string> = {}) => fetch(url, { method: "POST", body, headers: { "content-type": type, accept: "application/json, text/event-stream", ...more }, redirect: "error", signal: AbortSignal.timeout(30_000) }).catch(() => { throw new Error("Marketing Hub did not answer. Check the internet and try again."); });

// ---------- signing in ----------
let waiting: { state: string; verifier: string; client: string; back: string; token: string; at: number; from: string } | null = null;
/** Where to send the person to sign in. Every address must belong to the Hub itself. `from`: the page of this app to go back to. */
export async function startHub(port: number, from = "") {
  const m: any = await fetch(HUB + "/.well-known/oauth-authorization-server", { signal: AbortSignal.timeout(15_000) }).then((r) => r.json()).catch(() => { throw new Error("Marketing Hub did not answer. Check the internet and try again."); });
  for (const k of ["authorization_endpoint", "token_endpoint", "registration_endpoint"]) if (!URL.canParse(m[k]) || new URL(m[k]).origin !== HUB) throw new Error("Marketing Hub gave an unexpected sign-in address.");
  const back = `http://localhost:${port}/hub/back`;
  const r = await post(m.registration_endpoint, JSON.stringify({ client_name: "Content Desk", redirect_uris: [back], grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: "none" }), "application/json"), c: any = await r.json().catch(() => ({}));
  if (!r.ok || !c.client_id) throw new Error("Marketing Hub did not accept the connection. Try again later.");
  waiting = { state: randomBytes(16).toString("hex"), verifier: randomBytes(32).toString("base64url"), client: c.client_id, back, token: m.token_endpoint, at: Date.now(), from: /^[a-z]+(\/[a-z0-9]+){0,3}$/i.test(from) ? from : "" };
  const u = new URL(m.authorization_endpoint);
  for (const [k, v] of Object.entries({ response_type: "code", client_id: c.client_id, redirect_uri: back, scope: "hub:read hub:write", state: waiting.state, code_challenge: createHash("sha256").update(waiting.verifier).digest("base64url"), code_challenge_method: "S256", resource: HUB + "/api/mcp" })) u.searchParams.set(k, v);
  return u.href;
}
export async function finishHub(q: URLSearchParams) {
  const w = waiting; if (!w || q.get("state") !== w.state || Date.now() - w.at > 15 * 60_000) throw new Error("This sign-in is too old. Press Connect again.");
  waiting = null; if (!q.get("code")) throw new Error("Marketing Hub was not connected.");
  await token(w.token, { grant_type: "authorization_code", code: q.get("code")!, redirect_uri: w.back, client_id: w.client, code_verifier: w.verifier, resource: HUB + "/api/mcp" }, w.client, "");
  session = ""; ready = false; tools = null; cache.clear(); return w.from;
}
async function token(url: string, form: Record<string, string>, client: string, refresh: string) {
  const r = await post(url, new URLSearchParams(form).toString(), "application/x-www-form-urlencoded"), t: any = await r.json().catch(() => ({}));
  if (!r.ok || !t.access_token) { if (refresh && [400, 401].includes(r.status) && /invalid_(grant|client|token)/.test(String(t.error ?? ""))) { leaveHub(); throw new Error(GONE); } throw new Error(refresh ? "Marketing Hub is busy. Try again in a minute." : "Marketing Hub did not finish the sign-in. Try again."); }
  save({ client, access: t.access_token, refresh: t.refresh_token || refresh, until: Date.now() + (Number(t.expires_in) || 3600) * 1000 });
}
let renewing: Promise<void> | null = null;
/** `old`: the pass that was just refused. If another request has renewed it meanwhile, the new one is used. */
async function pass(old = "") {
  const s = read(); if (!s) throw new Error("Connect Marketing Hub in Settings first.");
  if (s.access !== old && Date.now() < s.until - 60_000) return s.access;
  if (!s.refresh) { leaveHub(); throw new Error(GONE); }
  await (renewing ??= token(HUB + "/api/oauth/token", { grant_type: "refresh_token", refresh_token: s.refresh, client_id: s.client, resource: HUB + "/api/mcp" }, s.client, s.refresh).finally(() => { renewing = null; }));
  return read()!.access;
}

// ---------- asking the Hub ----------
let session = "", ready = false, n = 0, tools: { at: number; media: boolean; status: boolean; refs: boolean; sync: boolean; write: boolean } | null = null;
/** Reads a plain answer or an event stream. */
export function answerOf(text: string, id: number) {
  const list = text.trimStart().startsWith("{") ? [text] : text.split(/\r?\n\r?\n/).map((e) => e.split(/\r?\n/).filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trim()).join("\n"));
  for (const x of list) { try { const j = JSON.parse(x); if (j.id === id) return j; } catch { /* not for us */ } }
  return null;
}
async function rpc(method: string, params: any, again = true): Promise<any> {
  const id = ++n, key = await pass(), r = await post(HUB + "/api/mcp", JSON.stringify({ jsonrpc: "2.0", id, method, params }), "application/json", { authorization: `Bearer ${key}`, "mcp-protocol-version": "2025-06-18", ...(session ? { "mcp-session-id": session } : {}) });
  if (r.status === 401 && again) { await pass(key); return rpc(method, params, false); }
  if (r.status === 404 && session && again) { session = ""; ready = false; await hello(); return rpc(method, params, false); }
  if (r.status === 401) throw new Error(GONE);
  session = r.headers.get("mcp-session-id") || session;
  const j = answerOf(await r.text(), id);
  if (!r.ok || !j || j.error) { console.error("Marketing Hub", method, r.status, String(j?.error?.message ?? "").slice(0, 200)); throw new Error("Marketing Hub could not do this. Try again in a minute."); }
  return j.result;
}
async function hello() {
  if (ready) return;
  await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "content-hub", version: "1.0" } }); ready = true;
  await post(HUB + "/api/mcp", JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }), "application/json", { authorization: `Bearer ${await pass()}`, "mcp-protocol-version": "2025-06-18", ...(session ? { "mcp-session-id": session } : {}) });
}
async function tool(name: string, args: any) {
  await hello();
  const r = await rpc("tools/call", { name, arguments: args }), text = (r.content ?? []).filter((x: any) => x.type === "text").map((x: any) => x.text).join("\n");
  if (r.isError) throw new Error(`Marketing Hub: ${text.slice(0, 200) || "it did not work."}`);
  try { return JSON.parse(text); } catch { return r.structuredContent ?? text; }
}

/** What this Hub can take. Without the two media parts only the words of a post can be sent. */
export async function hubCan() {
  if (tools && Date.now() - tools.at < 10 * 60_000) return tools;
  await hello();
  const list: any[] = (await rpc("tools/list", {})).tools ?? [], has = (x: string) => list.find((t) => t.name === x);
  return (tools = { at: Date.now(), media: !!has("create_media_upload") && !!has("create_social_post")?.inputSchema?.properties?.media, status: !!has("social_post_status"), refs: !!has("create_social_post")?.inputSchema?.properties?.external_ref, sync: !!has("content_hub_sync"), write: !!has("create_social_post") });
}
/** The person let this app look but not change anything, on the Hub's sign-in page. Known only after the Hub has answered. */
export const lookOnly = () => hubOn() && !!tools && !tools.write;
/** How the Hub knows one post or Reel of this app, whatever changes in it. */
export const refOf = (p: any, table: "posts" | "reels", id: number) => `content-hub:${p.token.slice(0, 8)}:${table}:${id}`;
/** Used by link.ts: this app's list goes in, the open requests come back. */
export const syncTool = (client: string, items: unknown[], taken: unknown[]): Promise<any> => tool("content_hub_sync", { client, items, taken });

// ---------- clients ----------
export async function hubClients() {
  const list = await tool("list_clients", {}), have = new Map(all("SELECT id, hub_id FROM profiles WHERE hub_id!='' AND archived=''").map((x) => [x.hub_id, x.id]));
  return (Array.isArray(list) ? list : []).map((x: any) => ({ id: String(x.id), name: String(x.name), about: String(x.industry ?? ""), profile: have.get(String(x.id)) ?? null }));
}
const s = (v: unknown) => (v == null ? "" : Array.isArray(v) ? v.join(", ") : String(v)).trim();
/** What the Hub knows, in this app's own fields. */
export function fromClient(x: any) {
  const q = x.profile ?? {}, shop = /commerce|shop|retail|d2c/i.test(`${x.businessType} ${x.industry}`) && x.businessType !== "lead_gen";
  return {
    profile: { name: s(x.name).slice(0, 80), kind: shop ? "shop" : "service", language: /hindi|hinglish/i.test(s(q.languages)) || !q.languages ? "hinglish" : "english", goal: shop ? "sales" : "leads", weekly: 3, is_client: 1 },
    brand: { website: s(x.website), niche: [s(x.industry), s(q.differentiators)].filter(Boolean).join(". "), audience: s(q.audience), pains: s(q.painPoints), offers: [s(q.offerings), s(q.pricing) && `Prices: ${s(q.pricing)}`].filter(Boolean).join(" "), voice: s(x.brandVoice), avoid: s(q.avoid), rules: s(q.compliance) } as Record<string, string>,
  };
}
/** Adds the client as a profile, or links the profile with the same name. Words a person already wrote here stay. */
export async function takeClient(id: string, into = 0) {
  const x = await tool("client_profile", { client: id }); if (s(x?.id) !== id) throw new Error("That client is no longer in Marketing Hub.");
  const linked = one("SELECT id FROM profiles WHERE hub_id=?", id); if (linked) { patch("profiles", linked.id, { archived: "" }); return { id: linked.id, linked: true }; }
  const { profile, brand } = fromClient(x), same = into ? one("SELECT * FROM profiles WHERE hub_id='' AND id=?", into) : one("SELECT * FROM profiles WHERE hub_id='' AND lower(name)=lower(?)", profile.name);
  if (into && !same) throw new Error("This profile is already linked.");
  const pid = same?.id ?? insert("profiles", { ...profile, token: randomBytes(16).toString("hex") }), p = one("SELECT * FROM profiles WHERE id=?", pid);
  saveBrand(p, Object.fromEntries(Object.entries(brand).filter(([k, v]) => v && !p[k]))); patch("profiles", pid, { hub_id: id, archived: "" });
  return { id: pid, linked: !!same };
}

// ---------- calendar ----------
export type HubPost = { id: string; date: string; text: string; status: string };
const IST = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : Number.isNaN(Date.parse(v)) ? "" : new Date(Date.parse(v) + 5.5 * 3600_000).toISOString().slice(0, 10));
export function hubPost(x: any): HubPost {
  const pick = (...k: string[]) => s(k.map((y) => x?.[y]).find((y) => y != null && y !== ""));
  return { id: pick("id", "postId", "post_id"), date: IST(pick("scheduledAt", "scheduled_at", "scheduledFor", "date", "day", "when")), text: pick("text", "caption", "content", "title").slice(0, 300), status: pick("status", "state") };
}
/** Kept with each post and Reel. full: pictures or video went too. again: the Hub knows our reference, so sending again replaces it. */
export type Sent = { id: string; status: string; url: string; error: string; full: boolean; again?: boolean; at: string };
export const sentOf = (v: string): Sent | null => { try { return v ? JSON.parse(v) : null; } catch { return null; } };
const cache = new Map<string, { at: number; busy: boolean; posts: HubPost[]; error: string }>();
/** Shown at once from memory; looked up again in the background every five minutes. */
export function hubCalendar(p: any) {
  const id = p.hub_id; if (!id || !hubOn()) return { posts: [], error: "", media: false };
  const c = cache.get(id) ?? { at: 0, busy: false, posts: [], error: "" }; cache.set(id, c);
  if (!c.busy && Date.now() - c.at > 5 * 60_000) {
    c.busy = true;
    (async () => {
      const l = await tool("content_calendar", { client: id, days: 120 }); c.posts = (Array.isArray(l) ? l : l?.posts ?? []).map(hubPost).filter((x: HubPost) => x.date);
      if ((await hubCan()).status) await readBack(p);
    })().then(() => { c.error = ""; }, (e) => { c.error = e.message; }).finally(() => { c.at = Date.now(); c.busy = false; });
  }
  const mine = new Set([...all("SELECT hub_sent h FROM posts WHERE profile_id=? AND hub_sent!=''", p.id), ...all("SELECT hub_sent h FROM reels WHERE profile_id=? AND hub_sent!=''", p.id)].map((x) => sentOf(x.h)?.id));
  return { posts: c.posts.filter((x) => !mine.has(x.id)), error: c.error, media: !!tools?.media }; // what was sent from here is already in this calendar
}
/** Asks the Hub what became of the posts that were sent. A published one is marked as posted here, with its link. */
async function readBack(p: any) {
  const rows = [...all("SELECT id, hub_sent, 'posts' t FROM posts WHERE profile_id=? AND hub_sent!='' AND status='kept'", p.id), ...all("SELECT id, hub_sent, 'reels' t FROM reels WHERE profile_id=? AND hub_sent!='' AND stage!='posted'", p.id)].map((x) => ({ ...x, sent: sentOf(x.hub_sent)! })).filter((x) => x.sent?.id && x.sent.id !== "sent").slice(0, 50);
  if (!rows.length) return;
  const got = await tool("social_post_status", { client: p.hub_id, ids: rows.map((x) => x.sent.id) }), by = new Map((Array.isArray(got) ? got : got?.posts ?? []).map((x: any) => [s(x.id), x]));
  for (const x of rows) { const now: any = by.get(x.sent.id); if (now) applyStatus(x.t, x.id, x.sent, now); }
}
export function applyStatus(table: string, id: number, sent: Sent, now: any) {
  const status = s(now.status).toLowerCase(), url = /^https:\/\//.test(s(now.url)) ? s(now.url).slice(0, 400) : "", o: Record<string, any> = { hub_sent: JSON.stringify({ ...sent, status, url, error: s(now.error).slice(0, 300) }) };
  if (status === "published") Object.assign(o, table === "posts" ? { status: "posted" } : { stage: "posted", url }, { posted_at: IST(s(now.publishedAt)) || IST(new Date().toISOString()) });
  patch(table, id, o);
}

// ---------- scheduling ----------
export type Media = { file: string; type: "image/jpeg" | "video/mp4"; role: "media" | "cover" };
/** Sends the words, the date, the time and the files. It waits in the Hub for approval; after that the Hub posts it at that time.
 *  The same `ref` replaces the draft that was sent before, so sending again never makes a second post. */
export async function sendToHub(p: any, x: { ref: string; kind: string; text: string; date: string; time: string; media: Media[] }, say: (t: string) => void = () => {}): Promise<Sent> {
  if (!p.hub_id) throw new Error("This profile is not linked to a Marketing Hub client yet.");
  const can = await hubCan(), media: { id: string; role: string }[] = [];
  if (!can.write) throw new Error("Marketing Hub lets this app look, but not send. Open Settings and connect again.");
  if (can.media) for (const [i, m] of x.media.entries()) {
    say(x.media.length > 1 ? `Sending file ${i + 1} of ${x.media.length}` : "Sending the file");
    const size = (await stat(m.file)).size, sha256 = createHash("sha256").update(await readFile(m.file)).digest("hex");
    const u = await tool("create_media_upload", { client: p.hub_id, filename: path.basename(m.file), content_type: m.type, size, sha256 });
    if (!u?.media_id || !URL.canParse(u.upload_url) || new URL(u.upload_url).protocol !== (HUB.startsWith("https") ? "https:" : "http:")) throw new Error("Marketing Hub gave no place for the file.");
    const r = await fetch(u.upload_url, { method: "PUT", body: await readFile(m.file), headers: { "content-type": m.type, ...(u.headers ?? {}) }, redirect: "error", signal: AbortSignal.timeout(15 * 60_000) }).catch(() => null);
    if (!r?.ok) throw new Error("The file did not reach Marketing Hub. Try again."); media.push({ id: String(u.media_id), role: m.role });
  }
  say("Putting it in the Marketing Hub calendar");
  const got = await tool("create_social_post", { client: p.hub_id, text: x.text, date: x.date, time: x.time, platforms: x.kind === "text" ? ["facebook"] : ["instagram", "facebook"], ...(can.media ? { kind: x.kind, media } : {}), ...(can.refs ? { external_ref: x.ref } : {}) });
  cache.delete(p.hub_id);
  return { id: s(got?.id ?? got?.post?.id) || "sent", status: s(got?.status) || "draft", url: "", error: "", full: can.media, again: can.refs, at: new Date().toISOString() };
}
