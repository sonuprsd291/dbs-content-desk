import { createWriteStream, mkdirSync } from "node:fs";
import { readFile, readdir, rm, stat } from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import { createHash, randomBytes } from "node:crypto";
import type { IncomingMessage } from "node:http";
import path from "node:path";
import { BASE, DATA, all, db, insert, one, patch, run } from "./db.ts";
import { ff, kit, sh } from "./media.ts";
import { sampleSlides, type Brand } from "./design.ts";
import { drawPosters, plainPieces } from "./posters.ts";

export const BRAND = path.join(DATA, "brand");
export const THUMBS = path.join(DATA, "thumbs");
mkdirSync(BRAND, { recursive: true }); mkdirSync(THUMBS, { recursive: true });

// ---------- what a profile must have before any post is made ----------
const lines = (s: string) => s.split("\n").map((x) => x.replace(/^[\s\-*•\d.)]+(?=\D)/, "").trim()).filter((x) => x.length > 3);
export const customerQuestions = (p: any) => lines(p.asks);
export type Step = { key: string; ok: boolean; need: string };

export async function readiness(p: any): Promise<{ ready: boolean; steps: Step[]; photos: number; clips: number }> {
  const f = await folder(p), refs = one("SELECT COUNT(*) n FROM refs WHERE profile_id=? AND ad=0 AND archived=''", p.id).n, asks = customerQuestions(p).length;
  const photos = f.items.filter((x) => x.type === "photo").length, clips = f.items.length - photos;
  const steps: Step[] = [
    { key: "look", ok: !!(p.logo || p.nologo) && !!p.look, need: p.logo || p.nologo ? "Choose a design style" : "Add the logo" },
    // An empty folder is fine: a post is then drawn in the design of the brand, and the photos are used once they are there.
    { key: "folder", ok: !!p.folder && !f.error, need: f.error || "Choose your photo folder" },
    { key: "refs", ok: refs >= 3, need: !p.refs_folder ? "Choose the folder of Reels you like" : `Save ${3 - refs} more ${refs === 2 ? "Reel" : "Reels"} in it` },
    { key: "audience", ok: p.audience.length > 8 && p.pains.length > 8, need: p.audience.length > 8 ? "Write what worries them" : "Write who they are" },
    { key: "niche", ok: p.niche.length > 8 && asks >= 3, need: p.niche.length > 8 ? `Add ${3 - asks} more customer ${asks === 2 ? "question" : "questions"}` : "Write what you do" },
  ];
  return { ready: steps.every((x) => x.ok), steps, photos, clips };
}

// ---------- the person's own words ----------
const TEXT: Record<string, number> = { audience: 600, pains: 1500, niche: 600, offers: 600, asks: 6000, cta: 120, website: 80, rules: 3000, voice: 6000, avoid: 400, handle: 60 };
const COLORS = ["color", "dark", "accent"];
export function saveBrand(p: any, b: any) {
  const o: Record<string, any> = {};
  for (const [k, max] of Object.entries(TEXT)) if (typeof b[k] === "string") o[k] = b[k].trim().slice(0, max);
  if (o.website) o.website = o.website.replace(/^https?:\/\//, "").replace(/\/$/, "");
  if (o.handle) o.handle = o.handle.replace(/^@/, "");
  for (const k of COLORS) if (b[k] !== undefined) { const c = String(b[k]).toUpperCase(); if (!/^#[0-9A-F]{6}$/.test(c) && (c || k === "color")) throw new Error("Pick a colour."); o[k] = c; }
  if (["bold", "clean", "photo"].includes(b.look)) o.look = b.look;
  if (b.follow !== undefined) o.follow = b.follow ? 1 : 0;
  if (["", "off", "supplements", "pharma", "finance", "education", "general"].includes(b.claims)) o.claims = b.claims;
  if (["", "high", "all", "small"].includes(b.buyers)) o.buyers = b.buyers;
  if (b.nologo !== undefined) o.nologo = b.nologo ? 1 : 0;
  if (b.remove === "logo_dark" || b.remove === "font") o[b.remove] = "";
  patch("profiles", p.id, o);
  if (o.asks !== undefined) syncQuestions(p.id);
}

const theme = (q: string) => /price|charges?\b|fees|₹|how much|kitne (ka|ki|mein|paise)|कीमत|कितने/i.test(q) ? "price" : /\bvs\b|\bor\b|\bya\b|better|choose|which|kaunsa|first/i.test(q) ? "choose" : /mistake|galti|wrong/i.test(q) ? "mistake" : /how|kaise|कैसे/i.test(q) ? "howto" : "faq";
/** Each question customers really ask becomes one question to answer. */
export function syncQuestions(id: number) {
  const want = customerQuestions(one("SELECT * FROM profiles WHERE id=?", id));
  const have = all<{ id: number; text: string; status: string }>("SELECT id, text, status FROM questions WHERE profile_id=? AND source='customer'", id);
  for (const h of have) if (h.status === "open" && !want.includes(h.text)) run("DELETE FROM questions WHERE id=? AND NOT EXISTS (SELECT 1 FROM answers WHERE question_id=questions.id)", h.id);
  for (const text of want) if (!have.some((h) => h.text === text)) insert("questions", { profile_id: id, theme: theme(text), text, title: text.length > 60 ? text.slice(0, 57) + "..." : text, source: "customer" });
}

// ---------- logo, font and guide files ----------
const KINDS: Record<string, string[]> = { logo: [".png", ".svg", ".jpg", ".jpeg", ".webp", ".pdf"], logo_dark: [".png", ".svg", ".webp"], font: [".ttf", ".otf"], guide: [".pdf", ".docx", ".doc", ".rtf", ".txt", ".md"] };
export async function brandFile(req: IncomingMessage, p: any, kind: string, name: string) {
  const ext = path.extname(name).toLowerCase();
  if (!KINDS[kind]?.includes(ext)) throw new Error(KINDS[kind] ? `Use one of these: ${KINDS[kind].join(", ")}` : "Unknown file.");
  const raw = path.join(BRAND, randomBytes(10).toString("hex") + ext), out = randomBytes(10).toString("hex") + (kind === "font" ? ext : ".png");
  let size = 0, keep = false;
  try {
    await pipeline(req, async function* (src) { for await (const c of src) { size += c.length; if (size > 60e6) throw new Error("This file is over 60 MB."); yield c; } }, createWriteStream(raw));
    if (kind === "guide") {
      const text = (ext === ".pdf" ? JSON.parse(await kit("pdftext", raw)).text : [".txt", ".md"].includes(ext) ? await readFile(raw, "utf8") : await sh("textutil", ["-convert", "txt", "-stdout", raw])).replace(/[ \t]+/g, " ").trim();
      const found = [...new Set((text.match(/#[0-9a-f]{6}\b/gi) ?? []).map((x: string) => x.toUpperCase()))].slice(0, 12);
      patch("profiles", p.id, { guide_name: name.slice(0, 120), guide_text: text.slice(0, 12000), found: merge(p, found as string[]) });
      return { found, empty: text.length < 40 };
    }
    if (kind === "font") {
      keep = true; const old = p.font ? JSON.parse(p.font).f : "";
      patch("profiles", p.id, { font: JSON.stringify({ f: path.basename(raw), name: name.slice(0, 80) }) });
      if (old) await rm(path.join(BRAND, old), { force: true });
      return {};
    }
    const j = JSON.parse(await kit("logo", raw, path.join(BRAND, out)).catch(() => { throw new Error("We could not open this picture. Try a PNG file."); }));
    const old = p[kind] ? JSON.parse(p[kind]).f : "";
    patch("profiles", p.id, { [kind]: JSON.stringify({ f: out, w: j.w, h: j.h, solid: j.solid }), found: merge(p, j.colors) });
    if (old) await rm(path.join(BRAND, old), { force: true });
    return { found: j.colors };
  } finally { if (!keep) await rm(raw, { force: true }); }
}
const merge = (p: any, add: string[]) => JSON.stringify([...new Set([...add, ...JSON.parse(p.found || "[]")])].slice(0, 12));

// ---------- finished work ----------
export const DONE = "Finished";
/** Where the finished work of a business is saved: the folder the person chose, or the one in its own business folder. */
export const doneOf = (p: any): string => p.done_folder || (p.home ? path.join(p.home, DONE) : "");
export const within = (f: string, dir: string) => !!f && !!dir && (f === dir || f.startsWith(dir === path.sep ? dir : dir + path.sep));
/** Finished work must never come back as a photo, a clip or something to learn from. */
export function notDone(dir: string) {
  if (all("SELECT home, done_folder FROM profiles").some((x) => within(dir, doneOf(x)))) throw new Error("Finished work is saved in this folder. Choose another one.");
}

// ---------- content folder: only read, never changed ----------
type Item = { path: string; type: "photo" | "clip"; at: number };
const PHOTO = /\.(jpe?g|png|webp|heic)$/i, CLIP = /\.(mp4|mov|m4v)$/i;
// "Reference" folders hold other people's posts, and "storyboard" folders hold sketches. Neither may end up in a post.
const SKIP = /^(\.|_|node_modules$|wp-content$|(ads? )?reference|storyboard)/i;
const cache = new Map<string, { at: number; items: Item[]; error: string }>();
export async function folder(p: any, fresh = false): Promise<{ items: Item[]; error: string }> {
  if (!p.folder) return { items: [], error: "" };
  const old = cache.get(p.folder);
  if (!fresh && old && Date.now() - old.at < 30_000) return old;
  const items: Item[] = [], done = new Set(all("SELECT done_folder FROM profiles WHERE done_folder!=''").map((x) => x.done_folder)); let error = "", looked = 0;
  const walk = async (dir: string, deep: number) => {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      if (++looked > 20_000 || items.length >= 3000) return;
      if (SKIP.test(e.name) || e.isSymbolicLink()) continue;
      const f = path.join(dir, e.name); if (done.has(f) || ((e.name === DONE || e.name === "Shoot") && path.dirname(dir) === BASE)) continue; // posts that are already made, and clips for one video only
      if (e.isDirectory()) { if (deep < 6) await walk(f, deep + 1).catch(() => {}); continue; }
      const type = PHOTO.test(e.name) ? "photo" : CLIP.test(e.name) ? "clip" : null;
      if (type) items.push({ path: path.relative(p.folder, f), type, at: (await stat(f)).mtimeMs });
    }
  };
  try { await walk(p.folder, 0); } catch { error = "We cannot open this folder. Was it moved or renamed?"; }
  items.sort((a, b) => b.at - a.at);
  const r = { at: Date.now(), items, error };
  cache.set(p.folder, r);
  return r;
}
export async function setFolder(p: any, given?: string) {
  let dir = given ?? "";
  if (!dir) {
    // The normal Mac folder window.
    try { dir = (await sh("osascript", ["-e", 'tell application "System Events" to activate', "-e", `tell application "System Events" to return POSIX path of (choose folder with prompt "Choose the folder with your photos and clips")`], 5 * 60_000)).trim(); }
    catch (e) { if (/-128/.test(String(e))) return { cancelled: true }; throw new Error("The folder window could not open."); }
  }
  dir = path.resolve(dir);
  if (!(await stat(dir).catch(() => null))?.isDirectory()) throw new Error("That folder was not found.");
  notDone(dir);
  patch("profiles", p.id, { folder: dir });
  const f = await folder({ folder: dir }, true);
  return { photos: f.items.filter((x) => x.type === "photo").length, clips: f.items.filter((x) => x.type === "clip").length };
}
/** Only files that the scan listed can be opened, so no other path on this Mac can be asked for. */
export async function folderFile(p: any, rel: string) {
  const hit = (await folder(p)).items.find((x) => x.path === rel);
  return hit ? { ...hit, full: path.join(p.folder, hit.path) } : null;
}
export async function thumb(p: any, rel: string) {
  const x = await folderFile(p, rel); if (!x) return null;
  const out = path.join(THUMBS, createHash("sha1").update(`${x.full}|${x.at}`).digest("hex") + ".jpg");
  if (!(await stat(out).catch(() => null))) {
    if (x.type === "photo") await kit("thumb", x.full, out);
    else await ff("-i", x.full, "-frames:v", "1", "-vf", "scale=400:-2", "-q:v", "4", out);
  }
  return out;
}
/** Words that fit any picture say nothing about what is in it. */
const EMPTY = new Set("with from your this that they them have being beside same close front back together photo photos clips".split(" "));
const words = (s: string) => new Set(s.toLowerCase().replace(/\.[a-z0-9]+$/, "").split(/[^\p{L}\p{M}]+/u).filter((w) => w.length > 3 && !EMPTY.has(w)));
/** Picks a photo only when its name or folder says it fits. A wrong photo is worse than none. */
export async function photosFor(p: any, slides: string[]) {
  const items = (await folder(p)).items.filter((x) => x.type === "photo"), used = new Set<string>(), out: Record<string, string> = {};
  slides.forEach((t, i) => {
    const w = words(t);
    const best = items.filter((x) => !used.has(x.path)).map((x) => ({ x, n: [...words(x.path.replace(/[/_-]/g, " "))].filter((y) => w.has(y)).length })).sort((a, b) => b.n - a.n)[0];
    if (best?.n) { out[i] = best.x.path; used.add(best.x.path); }
  });
  return out;
}
export async function photoFiles(p: any, photos: Record<string, string>) {
  const out: Record<number, string> = {};
  for (const [i, rel] of Object.entries(photos)) { const f = await folderFile(p, rel); if (f?.type === "photo") out[+i] = f.full; }
  return out;
}

// ---------- references ----------
export const refsOf = (id: number) => all("SELECT * FROM refs WHERE profile_id=? AND archived='' ORDER BY id DESC", id);
export function saveRef(p: any, b: any) {
  const s = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
  const link = s(b.link, 400), learn = s(b.learn, 1500);
  if (link && !/^https?:\/\/\S+$/.test(link)) throw new Error("The link should start with https://");
  if (!learn && !link && !b.file) throw new Error("Paste a link or choose a video.");
  const code = /\/(?:reel|reels|p|shorts)\/([\w-]+)/.exec(link)?.[1];
  if (code && all("SELECT link FROM refs WHERE profile_id=?", p.id).some((r) => r.link.includes(`/${code}`))) throw new Error("This one is already in your references or your Archive.");
  return insert("refs", { profile_id: p.id, title: s(b.title, 160) || learn.slice(0, 80) || "New reference", link, source: s(b.source, 80), hook: s(b.hook, 120), learn, ad: b.ad ? 1 : 0 });
}
/** The saved references closest to a topic: saved ads for an ad, the others for everything else. */
export function closeRefs(id: number, text: string, n: number, ad = false) {
  const w = words(text);
  return refsOf(id).filter((r) => !!r.ad === ad && r.verdict !== "skip").map((r) => ({ r, n: [...words(`${r.title} ${r.learn} ${r.hook}`)].filter((x) => w.has(x)).length })).sort((a, b) => b.n - a.n || b.r.id - a.r.id).slice(0, n).map((x) => x.r);
}

// ---------- how it all looks ----------
export function brandOf(p: any): Brand {
  const file = (v: string) => { if (!v) return null; const j = JSON.parse(v); return { ...j, f: path.join(BRAND, j.f) }; };
  return { name: p.name, handle: p.handle, website: p.website, main: p.color, dark: p.dark || "", accent: p.accent || "", look: p.look || "clean", logo: file(p.logo), logoDark: file(p.logo_dark), font: file(p.font)?.f ?? "" };
}
export const sampleName = (id: number, i: number) => `sample-${id}-${i}.png`;
export async function makeSample(p: any) {
  const slides = sampleSlides(p, customerQuestions(p)), own = (await folder(p)).items.filter((x) => x.type === "photo").slice(0, 3);
  // Each style shows how it really uses photos: everywhere, or inside one slide.
  const photo = await photoFiles(p, p.look === "photo" ? Object.fromEntries(own.map((x, i) => [i, x.path])) : own[0] ? { 1: own[0].path } : {});
  await drawPosters({ b: brandOf(p), pid: p.id, slides, pieces: plainPieces(slides, 0, false), label: "", photos: photo, clips: {}, people: {}, tall: false, seed: 0 }, slides.map((_, i) => path.join(BRAND, sampleName(p.id, i))));
  return { files: slides.map((_, i) => `/brandfile/${sampleName(p.id, i)}?${Date.now()}`), photo: !!own.length };
}
export const isBrandFile = (name: string) => /^sample-\d+-\d\.png$/.test(name) || all("SELECT logo, logo_dark FROM profiles").some((p) => [p.logo, p.logo_dark].some((v) => v && JSON.parse(v).f === name));

// ---------- older databases get the new columns ----------
export function upgrade() {
  const have = new Set(all<{ name: string }>("PRAGMA table_info(profiles)").map((x) => x.name));
  for (const c of ["niche", "pains", "asks", "cta", "website", "dark", "accent", "look", "rules", "guide_name", "guide_text", "found", "logo", "logo_dark", "font", "folder", "done_folder"])
    if (!have.has(c)) db.exec(`ALTER TABLE profiles ADD COLUMN ${c} TEXT NOT NULL DEFAULT ''`);
  if (!have.has("follow")) db.exec("ALTER TABLE profiles ADD COLUMN follow INTEGER NOT NULL DEFAULT 1");
  if (!have.has("buyers")) db.exec("ALTER TABLE profiles ADD COLUMN buyers TEXT NOT NULL DEFAULT ''");
  if (!have.has("claims")) db.exec("ALTER TABLE profiles ADD COLUMN claims TEXT NOT NULL DEFAULT ''");
  if (!have.has("nologo")) db.exec("ALTER TABLE profiles ADD COLUMN nologo INTEGER NOT NULL DEFAULT 0");
  if (!all<{ name: string }>("PRAGMA table_info(posts)").some((x) => x.name === "report")) db.exec("ALTER TABLE posts ADD COLUMN report TEXT NOT NULL DEFAULT ''");
  if (!all<{ name: string }>("PRAGMA table_info(posts)").some((x) => x.name === "photos")) db.exec("ALTER TABLE posts ADD COLUMN photos TEXT NOT NULL DEFAULT '{}'");
  db.exec("CREATE TABLE IF NOT EXISTS refs (id INTEGER PRIMARY KEY, profile_id INTEGER NOT NULL REFERENCES profiles(id), title TEXT NOT NULL, link TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT '', hook TEXT NOT NULL DEFAULT '', learn TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')))");
}
upgrade();
