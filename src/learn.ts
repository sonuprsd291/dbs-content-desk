import { coreText } from "./core.ts";
import os from "node:os";
import { TOOLS } from "./toolpath.ts";
import { mkdir, readFile, readdir, rm, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { DATA, all, db, insert, making, one, patch, run } from "./db.ts";
import { canStop, goOn, over, stopWork } from "./stop.ts";
import { ff, kit, kitReady, locales, sh, transcribe } from "./media.ts";
import { measure, type Facts } from "./measure.ts";
import { aiOn, explain } from "./ai.ts";
import { brandOf, closeRefs, doneOf, notDone, within } from "./brand.ts";
import { adResults } from "./ads.ts";
import { apart, fixLook, startLook, type Look } from "./look.ts";
import { worldOf } from "./world.ts";
import type { Playbook, Study } from "./write.ts";
import * as write from "./write.ts";
import { better, judge, performText, statsOf, type Perform } from "./perform.ts";

export const REFS = path.join(DATA, "refs");
await mkdir(REFS, { recursive: true });

// ---------- storage ----------
export function upgradeLearn() {
  const add = (table: string, cols: Record<string, string>) => {
    const have = new Set(all<{ name: string }>(`PRAGMA table_info(${table})`).map((x) => x.name));
    for (const [c, t] of Object.entries(cols)) if (!have.has(c)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${c} ${t}`);
  };
  const text = "TEXT NOT NULL DEFAULT ''", NO = "INTEGER NOT NULL DEFAULT 0";
  add("profiles", { refs_folder: text, ad_refs_folder: text, instructions: text, instructions_at: text, video_look: text }); // video_look: choices the person made by hand
  // verdict: use (fits this business), format (copy the format only), skip (ignore), or empty (not decided)
  add("refs", { key: text, video: text, format: text, language: text, structure: text, words: text, facts: text, study: text, verdict: text, why: text, likes: "INTEGER", comments: "INTEGER", views: "INTEGER", usual: "INTEGER", asks: "INTEGER", posted: text, stats_at: text, studied_by: text, studied_at: text, ad: NO }); // ad: saved to learn ads from. Ads and organic content never learn from each other
  db.exec(`
CREATE TABLE IF NOT EXISTS playbooks (id INTEGER PRIMARY KEY, profile_id INTEGER NOT NULL REFERENCES profiles(id), data TEXT NOT NULL, based_on INTEGER NOT NULL DEFAULT 0, by TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS lessons (id INTEGER PRIMARY KEY, profile_id INTEGER NOT NULL REFERENCES profiles(id), text TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS skills (id INTEGER PRIMARY KEY, profile_id INTEGER NOT NULL REFERENCES profiles(id), key TEXT NOT NULL DEFAULT '', name TEXT NOT NULL, page TEXT NOT NULL DEFAULT '', length TEXT NOT NULL DEFAULT '', use_when TEXT NOT NULL DEFAULT '', hook TEXT NOT NULL DEFAULT '', steps TEXT NOT NULL DEFAULT '[]', skeleton TEXT NOT NULL DEFAULT '', example TEXT NOT NULL DEFAULT '', refs TEXT NOT NULL DEFAULT '[]');
CREATE TABLE IF NOT EXISTS hooks (id INTEGER PRIMARY KEY, profile_id INTEGER NOT NULL REFERENCES profiles(id), topic TEXT NOT NULL, text TEXT NOT NULL, pattern TEXT NOT NULL DEFAULT '', why TEXT NOT NULL DEFAULT '', ref_id INTEGER, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS reels (
  id INTEGER PRIMARY KEY, profile_id INTEGER NOT NULL REFERENCES profiles(id), key TEXT NOT NULL DEFAULT '', topic TEXT NOT NULL, page TEXT NOT NULL DEFAULT '', date TEXT NOT NULL DEFAULT '', stage TEXT NOT NULL DEFAULT 'idea',
  script TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', skill_id INTEGER, ref_id INTEGER, viral TEXT NOT NULL DEFAULT '', shots TEXT NOT NULL DEFAULT '', edit TEXT NOT NULL DEFAULT '', buffer INTEGER NOT NULL DEFAULT 0,
  url TEXT NOT NULL DEFAULT '', posted_at TEXT, views INTEGER, saves INTEGER, leads INTEGER, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);`);
  db.exec("CREATE TABLE IF NOT EXISTS asks (id INTEGER PRIMARY KEY, profile_id INTEGER NOT NULL REFERENCES profiles(id), text TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')))"); // changes asked for, so wishes that repeat become rules
  if (!all<{ name: string }>("PRAGMA table_info(posts)").some((x) => x.name === "archived")) { // posts dropped before there was an archive go into it
    add("posts", { archived: text });
    run("UPDATE posts SET archived=?, status=CASE WHEN caption='' AND slides='[]' AND lines='[]' THEN 'plan' ELSE 'check' END WHERE status='dropped'", new Date().toISOString());
  }
  for (const t of ["reels", "posts"]) add(t, { ad: text }); // the goal, the offer and the words of an ad, or empty for organic content
  for (const t of ["reels", "refs", "profiles"]) add(t, { archived: text }); // when it was archived, or empty
  db.exec("CREATE TABLE IF NOT EXISTS hidden (profile_id INTEGER NOT NULL REFERENCES profiles(id), topic TEXT NOT NULL, PRIMARY KEY (profile_id, topic))"); // ideas put away
  db.exec("CREATE TABLE IF NOT EXISTS ideas (id INTEGER PRIMARY KEY, profile_id INTEGER NOT NULL REFERENCES profiles(id), topic TEXT NOT NULL, why TEXT NOT NULL DEFAULT '', skill_id INTEGER, ref_id INTEGER, created_at TEXT NOT NULL DEFAULT (datetime('now')))"); // asked for on the Ideas page
  db.exec("CREATE TABLE IF NOT EXISTS thoughts (id INTEGER PRIMARY KEY, profile_id INTEGER NOT NULL REFERENCES profiles(id), text TEXT NOT NULL, more TEXT NOT NULL DEFAULT '', result TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT (datetime('now')))"); // the person's own ideas, as they wrote them
  for (const t of ["playbooks", "skills"]) add(t, { ad: NO });
  add("reels", { video: text, way: text }); // video: the clips and their edit. way: film, voice, or empty while nothing is chosen
}
upgradeLearn();
/** A backup opened in another place still has the old address of the videos the app keeps itself. */
for (const r of all("SELECT id, video FROM refs WHERE video LIKE '%/refs/%'")) { const f = path.join(REFS, `${r.id}.mp4`); if (r.video !== f && path.basename(r.video) === `${r.id}.mp4` && !existsSync(r.video) && existsSync(f)) patch("refs", r.id, { video: f }); }

// ---------- longer work runs in the background; the screen shows it ----------
type Job = { label: string; error: string; busy: boolean; at: number; stop?: boolean };
const jobs = new Map<string, Job>();
export const jobsOf = () => Object.fromEntries(jobs);
export const busy = (key: string) => !!jobs.get(key)?.busy;
/** stop: false is for work that must not end halfway, like sending something out or moving files. */
export function job(key: string, label: string, fn: () => Promise<unknown>, stop = true) {
  if (busy(key)) return;
  const j: Job = { label, error: "", busy: true, at: Date.now(), stop }, c = stop ? canStop(key) : null;
  jobs.set(key, j);
  void making.run(key, fn).finally(() => { if (c) over(key, c); }).then(() => jobs.delete(key), (e) => { if (c?.signal.aborted) { jobs.delete(key); return; } j.busy = false; j.error = explain(e); console.error(key, j.error); });
}
/** Longer work says which part it is on. */
export const step = (key: string) => (text: string) => { goOn(); const j = jobs.get(key); if (j) j.label = text; };
export const stopJob = (key: string) => { const j = jobs.get(key); if (!j?.busy || !j.stop) return false; j.stop = false; j.label = "Stopping"; return stopWork(key); };
export const clearJob = (key: string) => { if (!busy(key)) jobs.delete(key); };

// ---------- references ----------
const J = (v: string, d: any) => { try { return v ? JSON.parse(v) : d; } catch { return d; } };
export const refFile = (id: number, what: string) => path.join(REFS, `${id}-${what}.jpg`);
const exists = async (f: string) => !!(await stat(f).catch(() => null))?.isFile();
export const refFull = (r: any) => ({ ...r, video: !!r.video, study: J(r.study, null) as Study | null, facts: J(r.facts, null) as Facts | null });
/** The short form for lists. The full study is sent only for the one that is open. */
/** How every reference of a profile did, judged together. */
export function performOf(profileId: number): Map<number, Perform> {
  const rows = all("SELECT id, source, likes, comments, views, usual, posted, stats_at, asks, ad FROM refs WHERE profile_id=?", profileId);
  return new Map(rows.map((r) => [r.id, judge(r, rows.filter((x) => x.ad === r.ad))]));
}
const withPerform = (id: number, rows: any[]) => { const how = performOf(id); return rows.map((r) => ({ ...r, perform: performText(r, how.get(r.id)!) })); };
export function refCards(profileId: number) {
  const how = performOf(profileId);
  return all("SELECT * FROM refs WHERE profile_id=? AND archived='' ORDER BY id DESC", profileId).map((r) => {
    const s: Study | null = J(r.study, null), f: Facts | null = J(r.facts, null);
    return { id: r.id, ad: !!r.ad, title: r.title, link: r.link, source: r.source, hook: r.hook, learn: r.learn, format: r.format, verdict: r.verdict, likes: r.likes, comments: r.comments, did: how.get(r.id), length: f?.length ?? null, score: s?.scores?.hook ?? null, studied: !!s, pic: existsSync(refFile(r.id, "cover")), ideas: s?.ideas?.length ?? 0 };
  });
}

/** Free and on this Mac: facts, frames, sound picture, cover, and the words when speech is supported. */
export async function look(id: number) {
  const r = one("SELECT * FROM refs WHERE id=?", id), p = one("SELECT * FROM profiles WHERE id=?", r.profile_id);
  if (!r.video || !(await exists(r.video))) throw new Error("The video file is not there any more. Add it again.");
  const f = await measure(r.video, refFile(id, "sheet"), refFile(id, "wave"));
  await ff("-ss", String(Math.min(1.5, f.length / 3)), "-i", r.video, "-frames:v", "1", "-vf", "scale=360:-2", "-q:v", "4", refFile(id, "cover"));
  let words = r.words;
  if (!words && f.sound && kitReady()) {
    const want = p.language === "english" ? "en_IN" : p.language === "hindi" ? "hi_IN" : "mul_IN", have = (await locales()).installed;
    // Words are an extra. Without them the pictures and the sound still get studied.
    words = await transcribe(r.video, have.includes(want) ? want : "en_IN").then((w) => w.map((x) => x.t).join(" ").trim().slice(0, 8000), () => "");
  }
  patch("refs", id, { facts: JSON.stringify(f), words });
  return f;
}
const INSTAGRAM = /^https:\/\/(www\.)?instagram\.com\/(reel|reels|p)\//, checking = new Set<number>();
/** The post's own public numbers, read again. The video is not downloaded and no login is used. */
export async function refreshStats(id: number) {
  const r = one("SELECT id, link FROM refs WHERE id=?", id);
  if (!YTDLP || !r?.link || checking.has(id)) return false;
  checking.add(id);
  try {
    const said = await sh(YTDLP, ["--ignore-config", "--no-playlist", "--use-extractors", "default,-generic", "--skip-download", "--socket-timeout", "20", "--no-warnings", "--print", "%(.{description,like_count,comment_count,view_count,upload_date})j", "--", r.link], 90_000);
    const i = J(said.trim().split("\n").at(-1) ?? "", null); if (!i) return false;
    patch("refs", id, { ...statsOf(i), stats_at: new Date().toISOString() });
    return true;
  } catch (e: any) { console.error("numbers", String(e.message ?? e).slice(0, 200)); return false; }
  finally { checking.delete(id); }
}
let restUntil = 0;
/** Once a week for each reference, one at a time. When the site says no, it rests for six hours. */
export async function keepNumbers(now = Date.now()) {
  if (now < restUntil || !YTDLP || checking.size) return 0;
  const old = new Date(now - 7 * 86_400_000).toISOString();
  const r = all("SELECT id, link FROM refs WHERE archived='' AND link!='' AND stats_at<? ORDER BY stats_at, id DESC", old).find((x) => INSTAGRAM.test(x.link));
  if (!r) return 0;
  if (await refreshStats(r.id)) return r.id;
  restUntil = now + 6 * 3_600_000; return 0;
}
const b64 = async (f: string) => (await readFile(f)).toString("base64");
/** The public video behind a link, with the free tool yt-dlp when this Mac has it. It never uses a login. */
const YTDLP = [path.join(TOOLS, "bin", "yt-dlp"), "/opt/homebrew/bin/yt-dlp", "/usr/local/bin/yt-dlp"].find((f) => existsSync(f)) ?? "";
export const canFetch = () => !!YTDLP;
async function fetchLink(id: number) {
  const r = one("SELECT * FROM refs WHERE id=?", id), out = path.join(REFS, `${id}.mp4`), other = "Save the video in your reference folder, or add it here with Add its video.";
  if (!YTDLP) throw new Error(`This Mac cannot open links by itself. ${other}`);
  const said = await sh(YTDLP, ["--ignore-config", "--no-playlist", "--use-extractors", "default,-generic", "--max-filesize", "600M", "--socket-timeout", "20", "--no-warnings", "--force-overwrites", "-S", "vcodec:h264,res:1080", "--merge-output-format", "mp4", "--no-simulate", "--print", "%(.{title,description,uploader,channel,like_count,comment_count,view_count,upload_date,duration})j", "-o", out, "--", r.link], 4 * 60_000)
    .catch((e) => { console.error("link", String(e.message ?? e).slice(0, 400)); throw new Error(`The link did not give us its video. Some posts are private or blocked. ${other}`); });
  if (!(await exists(out))) throw new Error(`The link did not give us a video. ${other}`);
  const i = J(said.trim().split("\n").at(-1) ?? "", {});
  patch("refs", id, { video: out, facts: "", source: r.source || String(i.uploader ?? i.channel ?? "").slice(0, 80), ...statsOf(i), stats_at: new Date().toISOString(), title: String(i.description || i.title || r.title).split("\n")[0].slice(0, 120) || r.title });
}
/** Full study by Claude. The old study stays until the new one is complete. */
export async function study(id: number) {
  let r0 = one("SELECT * FROM refs WHERE id=?", id);
  if (!r0.video && r0.link && !r0.words && !(await exists(refFile(id, "sheet")))) { step(`ref:${id}`)("Getting the video from the link"); await fetchLink(id); r0 = one("SELECT * FROM refs WHERE id=?", id); step(`ref:${id}`)("Studying it. This takes a minute or two"); }
  if (r0.link && !(Date.parse(r0.stats_at) > Date.now() - 86_400_000)) { step(`ref:${id}`)("Checking how it performed"); await refreshStats(id); step(`ref:${id}`)("Studying it. This takes a minute or two"); }
  if (r0.video && !(r0.facts && (await exists(refFile(id, "sheet"))))) await look(id);
  if (!aiOn()) return;
  const r = one("SELECT * FROM refs WHERE id=?", id), p = one("SELECT * FROM profiles WHERE id=?", r.profile_id), facts: Facts | null = J(r.facts, null), pics = [];
  for (const [k, name] of [["sheet", facts ? "Frames, left to right. The first five are from the first three seconds, the rest are evenly spread." : r.ad ? "The ad" : "Screenshots, left to right"], ["wave", "Picture of the sound: time goes left to right, low sounds are at the bottom, bright is loud."]]) if (await exists(refFile(id, k))) pics.push({ name, data: await b64(refFile(id, k)) });
  if (!pics.length && !r.words) throw new Error("Add the video or a few screenshots first. There is nothing to study yet.");
  const s = await write.studyRef(p, withPerform(p.id, [r])[0], facts, pics);
  const { title, format, hook, structure, verdict, why, ...rest } = s;
  patch("refs", id, { title: title || r.title, format, hook, structure, verdict: r.verdict || verdict, why, learn: s.takeaways.join(" "), study: JSON.stringify(rest), studied_by: "Claude", studied_at: new Date().toISOString() });
}
export function addRef(p: any, o: Record<string, any>) {
  const id = insert("refs", { profile_id: p.id, title: o.title || "New reference", link: o.link ?? "", source: o.source ?? "", learn: o.learn ?? "", video: o.video ?? "", key: o.key ?? "", likes: o.likes ?? null, comments: o.comments ?? null, words: o.words ?? "", ad: o.ad ? 1 : 0 });
  return id;
}
export const startStudy = (id: number) => job(`ref:${id}`, aiOn() ? "Studying it. This takes a minute or two" : "Reading the cuts, sound and frames", () => study(id));
/** Up to six screenshots, when there is no video. */
export async function shotsToSheet(id: number, files: string[]) {
  const n = files.length, g = files.map((_, i) => `[${i}:v]${n > 1 ? "scale=270:480:force_original_aspect_ratio=decrease,pad=270:480:(ow-iw)/2:(oh-ih)/2:black" : "scale=1080:1350:force_original_aspect_ratio=decrease"},setsar=1[v${i}]`).join(";");
  await ff(...files.flatMap((f) => ["-i", f]), "-filter_complex", n > 1 ? `${g};${files.map((_, i) => `[v${i}]`).join("")}hstack=inputs=${n}[o]` : g.replace("[v0]", "[o]"), "-map", "[o]", "-frames:v", "1", "-q:v", "4", refFile(id, "sheet"));
  await ff("-i", files[0], "-frames:v", "1", "-vf", "scale=360:-2", "-q:v", "4", refFile(id, "cover"));
}
export async function removeRef(id: number) {
  run("UPDATE reels SET ref_id=NULL WHERE ref_id=?", id); run("UPDATE hooks SET ref_id=NULL WHERE ref_id=?", id); run("DELETE FROM refs WHERE id=?", id);
  for (const k of ["cover", "sheet", "wave"]) await rm(refFile(id, k), { force: true });
  await rm(path.join(REFS, `${id}.mp4`), { force: true });
}

const code = (s: string) => /\/(?:reel|reels|p|shorts)\/([\w-]+)/.exec(s)?.[1] ?? "";
/** The files in a folder. For ads also those in its subfolders, four deep, because people sort ads by campaign. */
async function filesIn(dir: string, ok: RegExp, deep: number, skip: string[], at = ""): Promise<string[]> {
  const out: string[] = [];
  for (const e of await readdir(path.join(dir, at), { withFileTypes: true }).catch(() => [])) {
    const f = path.join(at, e.name); if (e.name.startsWith(".") || out.length >= 2000) continue;
    if (e.isFile() && ok.test(e.name)) out.push(f); else if (deep && e.isDirectory() && !/^(info|node_modules)$/i.test(e.name) && !skip.includes(path.join(dir, f))) out.push(...(await filesIn(dir, ok, deep - 1, skip, f)));
  }
  return out;
}
const unread = new Set<string>(); // pictures that could not be opened are not tried again until the app starts anew
let looking = false;
/** New files in the two reference folders become references by themselves: videos for organic content, videos and pictures for ads. The files are only read. */
export async function pickUp() {
  if (looking) return 0;
  looking = true; let added = 0;
  try {
    const everyone = all("SELECT id, home, refs_folder, ad_refs_folder, done_folder FROM profiles");
    for (const p of all("SELECT * FROM profiles WHERE (refs_folder!='' OR ad_refs_folder!='') AND archived=''")) for (const ad of [0, 1]) {
      const dir: string = ad ? p.ad_refs_folder : p.refs_folder, sign = ad ? "ad/" : ""; if (!dir) continue;
      const names = await filesIn(dir, ad ? /\.(mp4|mov|m4v|jpe?g|png|webp)$/i : /\.(mp4|mov|m4v)$/i, ad ? 4 : 0, [p.refs_folder, p.folder, doneOf(p), ...everyone.filter((o) => o.id !== p.id).flatMap((o) => [o.home, o.refs_folder, o.ad_refs_folder, o.done_folder])]); if (!names.length) continue;
      const known = all("SELECT key, link, video, ad FROM refs WHERE profile_id=?", p.id), gone = new Set(all("SELECT k FROM settings WHERE k LIKE ?", `noref:${p.id}:%`).map((x) => x.k.slice(`noref:${p.id}:`.length)).filter((k) => k.startsWith("ad/") === !!ad).map((k) => k.slice(sign.length)));
      const sizes = new Set<number>(), sizeOf = async (f: string) => (await stat(f).catch(() => null))?.size ?? -1;
      for (const k of known) if (k.ad === ad) sizes.add(await sizeOf(k.video || (k.key ? path.join(dir, k.key.slice(sign.length)) : "")));
      for (const n of gone) sizes.add(await sizeOf(path.join(dir, n))); // a copy of a deleted one stays away too
      for (const n of names) {
        const f = path.join(dir, n), id = path.basename(n).replace(/\.\w+$/, ""), short = id.split("_").slice(1).join("_"), st = await stat(f).catch(() => null), pic = /\.(jpe?g|png|webp)$/i.test(n);
        if (!st || known.some((k) => k.key === sign + n || k.video === f || (short && code(k.link) === short)) || gone.has(n) || sizes.has(st.size) || unread.has(f) || Date.now() - st.mtimeMs < 20_000) continue;
        sizes.add(st.size);
        const info = J(await readFile(path.join(path.dirname(f), "info", id + ".info.json"), "utf8").catch(() => ""), {});
        const text = String(info.description ?? "").split("\n")[0].slice(0, 120), num = (v: unknown) => (Number.isInteger(v) && Number(v) >= 0 ? Number(v) : null);
        const rid = addRef(p, { title: text || id.replace(/[_-]+/g, " "), link: /^https?:\/\//.test(info.webpage_url ?? "") ? String(info.webpage_url).slice(0, 400) : "", source: String(info.uploader ?? info.channel ?? "").slice(0, 80), video: pic ? "" : f, key: sign + n, likes: num(info.like_count), comments: num(info.comment_count), ad });
        if (pic) try { await shotsToSheet(rid, [f]); } catch { unread.add(f); await removeRef(rid); continue; }
        added++; if (!pic || aiOn()) startStudy(rid);
        while (busy(`ref:${rid}`)) await new Promise((r) => setTimeout(r, 300));
      }
    }
  } finally { looking = false; }
  return added;
}
/** The other business this folder belongs to, if any. What one client saves must never teach another client's videos. */
function ownerOf(p: any, dir: string, ad: boolean) {
  return all("SELECT name, home, refs_folder, ad_refs_folder FROM profiles WHERE id!=?", p.id).find((o) => [o.home, o.ad_refs_folder].some((x) => within(dir, x)) || o.refs_folder === dir || (ad && [o.home, o.refs_folder, o.ad_refs_folder].some((x) => within(x, dir))))?.name as string | undefined;
}
/** One folder for Reels to learn organic content from, and a separate one for ads. */
export async function setRefsFolder(p: any, dir: string, ad = false) {
  const ask = ad ? "Choose the folder where you save ads you like" : "Choose the folder where you save Reels you like";
  if (!dir) try { dir = (await sh("osascript", ["-e", 'tell application "System Events" to activate', "-e", `tell application "System Events" to return POSIX path of (choose folder with prompt "${ask}")`], 5 * 60_000)).trim(); } catch (e) { if (/-128/.test(String(e))) return { cancelled: true }; throw new Error("The folder window could not open."); }
  dir = path.resolve(dir);
  if (!(await stat(dir).catch(() => null))?.isDirectory()) throw new Error("That folder was not found.");
  notDone(dir);
  if (dir === (ad ? p.refs_folder : p.ad_refs_folder)) throw new Error(ad ? "This folder is already used for organic Reels. Choose another one for ads." : "This folder is already used for ads. Choose another one for organic Reels.");
  // Folders inside it are read as well, so a folder that holds everything would bring in files that are no ads.
  const has = (x: string) => within(x, dir), home = os.homedir();
  if (ad && (["Desktop", "Documents", "Downloads"].map((x) => path.join(home, x)).some(has) || has(p.home) || dir === p.folder)) throw new Error("This folder holds more than ads. Choose a folder that has only ads in it.");
  const owner = ownerOf(p, dir, ad); if (owner) throw new Error(`This folder belongs to ${owner}. Each business learns only from its own references, so choose another one.`);
  patch("profiles", p.id, { [ad ? "ad_refs_folder" : "refs_folder"]: dir });
  void pickUp().catch((e) => console.error("references", e));
  return { ok: true };
}
/** Puts a reference with the ads or with the organic ones. It counts as new there, so that side learns from it. */
export const moveRef = (id: number, ad: boolean) => { if (!!one("SELECT ad FROM refs WHERE id=?", id)!.ad !== ad) patch("refs", id, { ad: ad ? 1 : 0, ...(one("SELECT study FROM refs WHERE id=?", id)!.study ? { studied_at: new Date().toISOString() } : {}) }); };

// ---------- what we learned ----------
// Ads and organic content each have their own playbook, formats and references. The person's own instructions and corrections count for both.
const bit = (ad: boolean) => (ad ? 1 : 0), jobKey = (id: number, ad: boolean) => `${ad ? "adbook" : "book"}:${id}`;
/** The studied references that one side learns from. */
export const taught = (id: number, ad: boolean) => all("SELECT * FROM refs WHERE profile_id=? AND ad=? AND study!='' AND verdict!='skip' AND archived='' ORDER BY id", id, bit(ad));
export const skillsOf = (id: number, ad?: boolean) => all("SELECT * FROM skills WHERE profile_id=? ORDER BY name", id).filter((s) => ad === undefined || !!s.ad === ad).map((s) => ({ ...s, steps: J(s.steps, []), refs: J(s.refs, []) }));
export const lessonsOf = (id: number) => all("SELECT id, text FROM lessons WHERE profile_id=? ORDER BY id", id);
export function playbookOf(id: number, ad = false): (Playbook & { id: number; based_on: number; by: string; created_at: string; fresh: number }) | null {
  const b = one("SELECT * FROM playbooks WHERE profile_id=? AND ad=? ORDER BY id DESC LIMIT 1", id, bit(ad));
  if (!b) return null;
  const at = String(b.created_at), iso = at.replace(" ", "T") + "Z", data = J(b.data, {}), count = (q: string, ...a: any[]) => Number(one(q, id, ...a)!.n);
  const refs = taught(id, ad).filter((r) => r.studied_at > iso).length, own = count("SELECT COUNT(*) n FROM lessons WHERE profile_id=? AND created_at>?", at) + Math.max(0, count("SELECT COUNT(*) n FROM asks WHERE profile_id=? AND created_at>?", at) - 2) + (one("SELECT instructions_at a FROM profiles WHERE id=?", id)!.a > iso ? 1 : 0);
  const posted = postedOf(id, ad);
  return { ...data, id: b.id, based_on: b.based_on, by: b.by, created_at: b.created_at, fresh: refs + own + Math.max(0, posted - (data.results ?? 0)) + (data.look ? 0 : 1) };
}
/** What an ad may do differently from the brand's other videos: pace, captions, movement and sound. Colours, letters and shapes stay the brand's. */
const AD_LOOK = ["words", "place", "box", "hook", "enter", "join", "change", "punch", "mark", "sound"] as const;
const adLook = (id: number) => { const l = learnedLook(id, true); return l ? Object.fromEntries(AD_LOOK.map((k) => [k, l[k]])) : {}; };
/** How this client's videos look: learned from their references, then changed by their own choices, and never the same as another client's.
 *  That difference is settled when this client's own style is learned, so what another client saves later changes nothing here. */
export function lookOf(p: any, ad = false): Look {
  const others = all("SELECT id FROM profiles WHERE workspace_id=? AND id<? ORDER BY id", p.workspace_id ?? 1, p.id).slice(-8).map((x) => startLook(x.id));
  const w = worldOf(p); return { ...fixLook({ ...(learnedLook(p.id) ?? apart(startLook(p.id), others)), ...(ad ? adLook(p.id) : {}), ...J(one("SELECT video_look v FROM profiles WHERE id=?", p.id)?.v ?? "", {}) }, p.id), world: w.id, kind: w.kind };
}
const learnedLook = (id: number, ad = false): Look | null => { const b = one("SELECT data FROM playbooks WHERE profile_id=? AND ad=? ORDER BY id DESC LIMIT 1", id, bit(ad)), l = b && J(b.data, {}).look; return l ? fixLook(l, id) : null; };
/** Your own numbers, compared with your own usual. Needs four posts before it says anything. */
export function results(id: number) {
  const rows = all("SELECT r.topic, r.views, r.saves, r.leads, r.script, s.name skill, s.id skill_id FROM reels r LEFT JOIN skills s ON s.id=r.skill_id WHERE r.profile_id=? AND r.ad='' AND r.stage='posted' AND r.views IS NOT NULL ORDER BY r.views DESC", id);
  if (rows.length < 4) return { count: rows.length, skills: [], lines: [] as string[] };
  const mid = (a: number[]) => { const b = [...a].sort((x, y) => x - y), n = b.length >> 1; return b.length % 2 ? b[n] : (b[n - 1] + b[n]) / 2; };
  const usual = mid(rows.map((r) => r.views)) || 1, by = new Map<string, number[]>();
  for (const r of rows) if (r.skill) by.set(r.skill, [...(by.get(r.skill) ?? []), r.views]);
  return { count: rows.length, skills: [...by].map(([name, v]) => ({ name, count: v.length, times: mid(v) / usual })).sort((a, b) => b.times - a.times),
    lines: [...rows.slice(0, 6), ...rows.slice(6).slice(-3)].map((r) => `${r.topic} (${r.skill ?? "no format"}): ${(r.views / usual).toFixed(1)}x usual views, ${r.saves ?? "?"} saves, ${r.leads ?? "?"} enquiries. Opening: ${String(r.script).replace(/^HOOK\s*/i, "").split("\n").filter(Boolean)[0]?.slice(0, 140) ?? ""}`) };
}
const instructionsOf = (id: number): string => one("SELECT instructions FROM profiles WHERE id=?", id)?.instructions ?? "";
const middle = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : null; };
/** How the saved ads are really cut, measured on this Mac. It helps before there are enough of them for a playbook. */
export function adPace(id: number) {
  const f = all("SELECT facts FROM refs WHERE profile_id=? AND ad=1 AND facts!='' AND verdict!='skip' AND archived=''", id).map((r) => J(r.facts, null) as Facts | null).filter((x) => !!x); if (!f.length) return "";
  const first = middle(f.flatMap((x) => x!.firstCut ?? []));
  return `${f.length} saved ${f.length === 1 ? "ad" : "ads"}, middle values: ${middle(f.map((x) => x!.length))}s long, ${first == null ? "no hard cuts" : `first cut at ${first}s`}, average shot ${middle(f.map((x) => x!.shot))}s, longest shot ${middle(f.map((x) => x!.longest))}s.`;
}
/** Everything learned that a new piece of writing should use. An ad gets only what ads taught, and its closest saved ad when none was chosen. The chosen reference comes in full, close ones in short. */
export function learned(p: any, topic: string, skillId?: number | null, refId?: number | null, ad = false): write.Learned {
  let main = refId ? one("SELECT * FROM refs WHERE id=? AND profile_id=?", refId, p.id) : null;
  const how = performOf(p.id), weak = (r: any) => (how.get(r.id)?.level === "weak" ? 1 : 0);
  const near = closeRefs(p.id, topic, 8, ad).filter((r: any) => r.id !== refId && r.verdict !== "skip" && r.study).sort((a: any, b: any) => weak(a) - weak(b)).slice(0, 4);
  if (ad && !main) main = near.shift() ?? null;
  return { core: coreText("reel", ad, topic), instructions: instructionsOf(p.id), look: lookOf(p, ad), book: playbookOf(p.id, ad), pace: ad ? adPace(p.id) : "", lessons: lessonsOf(p.id).map((x) => x.text), skill: skillId ? skillsOf(p.id).find((s) => s.id === skillId) ?? null : null, ref: main ? refFull(main) : null, near: near.slice(0, 3).map(refFull), results: ad ? adResults(p.id) : results(p.id).lines };
}
export async function updatePlaybook(p: any, ad = false) {
  const refs = taught(p.id, ad).map(refFull);
  if (refs.length < 3) throw new Error(`Study at least 3 ${ad ? "ads" : "references"} first.`);
  const old = playbookOf(p.id, ad), how = performOf(p.id), b = await write.makePlaybook(p, withPerform(p.id, refs).sort((x, y) => better(how.get(x.id)!, how.get(y.id)!)), old, skillsOf(p.id, ad), lessonsOf(p.id).map((x) => x.text), ad ? adResults(p.id) : results(p.id).lines, ad);
  const ok = new Set(refs.map((r) => r.id)), clean = (a: number[]) => a.filter((x) => ok.has(x));
  const { skills, ...made } = b, book: Playbook = { ...made, look: old?.look, lately: old?.lately, results: postedOf(p.id, ad) };
  book.parts = book.parts.map((s) => ({ ...s, rules: s.rules.map((r) => ({ ...r, refs: clean(r.refs) })) }));
  insert("playbooks", { profile_id: p.id, data: JSON.stringify(book), based_on: refs.length, by: "Claude", ad: bit(ad) });
  // New formats are added. Formats already there stay, because Reels point to them.
  const have = new Set(skillsOf(p.id, ad).map((s) => s.name.toLowerCase()));
  for (const s of skills) if (!have.has(s.name.toLowerCase())) insert("skills", { profile_id: p.id, ad: bit(ad), name: s.name, length: s.length, use_when: s.use_when, hook: s.hook, steps: JSON.stringify(s.steps), skeleton: s.skeleton, example: s.example, refs: JSON.stringify(clean(s.refs)) });
}

/** For ads a result is what an enquiry cost, for the rest it is the views. */
const postedOf = (id: number, ad = false) => (ad ? adResults(id).length : Number(one("SELECT COUNT(*) n FROM reels WHERE profile_id=? AND ad='' AND views IS NOT NULL", id)!.n));
/** Older studies did not note captions, movement and reactions. Nine at a time, once. */
async function deepen(p: any, say: (t: string) => void, ad: boolean) {
  const todo = taught(p.id, ad).map(refFull).filter((r) => !r.study.captions && existsSync(refFile(r.id, "sheet")));
  const packs = Array.from({ length: Math.ceil(todo.length / 9) }, (_, i) => todo.slice(i * 9, i * 9 + 9));
  if (packs.length) say("Looking at captions, movement and reactions in your references");
  await Promise.all(packs.map(async (pack) => {
    const pics = await Promise.all(pack.map(async (r) => ({ name: `Video ${r.id}`, data: await b64(refFile(r.id, "sheet")) })));
    for (const x of await write.craftOf(p, pack, pics)) { const r = pack.find((y) => y.id === x.id); if (r) patch("refs", r.id, { study: JSON.stringify({ ...J(one("SELECT study FROM refs WHERE id=?", r.id)!.study, {}), captions: x.captions, motion: x.motion, engage: x.engage }) }); }
  }));
}
/** The app teaches itself: new references, corrections, requests and results go into the instructions and the style. */
export async function grow(p: any, say: (t: string) => void = () => {}, ad = false) {
  const book = playbookOf(p.id, ad); if (!book) { say("Reading every study"); await updatePlaybook(p, ad); return grow(p, say, ad); } // rules first, then the style built on them
  await deepen(p, say, ad); say(ad ? "Updating what your ads follow" : "Updating the instructions and the style");
  const since = String(book.created_at), iso = since.replace(" ", "T") + "Z", from = new Date().toISOString().slice(0, 19).replace("T", " ");
  // The first style looks at every reference. After that only new ones are read, which keeps it cheap.
  const refs = taught(p.id, ad).filter((r) => !book.look || r.studied_at > iso).sort((a, b) => (a.studied_at < b.studied_at ? -1 : 1)).map(refFull).slice(0, book.look ? 12 : 60);
  const how = performOf(p.id), top = (r: any) => (how.get(r.id)?.level === "strong" ? 3 : how.get(r.id)?.level === "weak" ? -3 : 0), best = [...refs].sort((a, b) => top(b) - top(a) + (b.study.scores?.visual ?? 0) - (a.study.scores?.visual ?? 0)).filter((r) => existsSync(refFile(r.id, "sheet"))).slice(0, 6), pics = await Promise.all(best.map(async (r) => ({ name: `Frames of reference ${r.id}`, data: await b64(refFile(r.id, "sheet")) })));
  const others = ad ? [] : all("SELECT id FROM profiles WHERE workspace_id=? AND id!=? ORDER BY id", p.workspace_id ?? 1, p.id).flatMap((x) => learnedLook(x.id) ?? []).slice(0, 8), b = brandOf(p);
  const g = await write.growPlaybook(p, book, { refs: withPerform(p.id, refs), proof: withPerform(p.id, taught(p.id, ad)).map((r) => `${r.id}: ${r.perform.split(". ")[0]}`), instructions: instructionsOf(p.id), lessons: lessonsOf(p.id).map((x) => x.text), asks: all("SELECT text FROM asks WHERE profile_id=? ORDER BY id DESC LIMIT 20", p.id).map((x) => x.text), results: ad ? adResults(p.id) : results(p.id).lines, skills: skillsOf(p.id, ad).map((s) => s.name), look: book.look ? fixLook(book.look, p.id) : ad ? lookOf(p) : null, others, colours: `main ${b.main}, accent ${b.accent || "none"}, dark ${b.dark || "none"}` }, pics, ad);
  const ok = new Set(all("SELECT id FROM refs WHERE profile_id=? AND ad=?", p.id, bit(ad)).map((x) => x.id)), { id: _i, based_on: _b, by: _y, created_at: _c, fresh: _f, ...old } = book, next = write.applyGrowth(old, g, ok, ad), look = apart(fixLook(g.look, p.id), others);
  const lines = g.learned.map((x) => x.trim()).filter(Boolean).slice(0, 4);
  Object.assign(next, { look: { ...look, why: look.why.map((x) => ({ ...x, refs: x.refs.filter((y) => ok.has(y)) })) }, lately: [...(lines.length ? [{ at: new Date().toISOString(), lines }] : []), ...(old.lately ?? [])].slice(0, 12), results: postedOf(p.id, ad) });
  // Dated from before Claude started reading, so anything added meanwhile still counts as new.
  insert("playbooks", { profile_id: p.id, data: JSON.stringify(next), based_on: taught(p.id, ad).length, by: "Claude", created_at: from, ad: bit(ad) });
  const have = new Set(skillsOf(p.id, ad).map((s) => s.name.toLowerCase()));
  for (const s of g.skills) if (!have.has(s.name.toLowerCase())) insert("skills", { profile_id: p.id, ad: bit(ad), name: s.name, length: s.length, use_when: s.use_when, hook: s.hook, steps: JSON.stringify(s.steps), skeleton: s.skeleton, example: s.example, refs: JSON.stringify(s.refs.filter((x) => ok.has(x))) });
}
export const startGrow = (p: any, ad = false) => { const key = jobKey(p.id, ad); return job(key, "Learning from what is new", async () => { tried.set(key, Date.now()); try { await grow(p, step(key), ad); fails.delete(key); } catch (e) { const of = newest(p.id), was = fails.get(key); fails.set(key, { n: was?.of === of ? was.n + 1 : 1, of }); throw e; } }); };
/** Changes when something new is there to learn from. */
const newest = (pid: number) => JSON.stringify(one("SELECT (SELECT MAX(id) FROM refs WHERE profile_id=?1) r, (SELECT COUNT(*) FROM refs WHERE profile_id=?1 AND study!='') s, (SELECT MAX(id) FROM lessons WHERE profile_id=?1) l", pid));
const tried = new Map<string, number>(), fails = new Map<string, { n: number; of: string }>();
/** Every minute: if something new was studied, said or posted, Claude learns from it. New things that arrive together are read together. */
export function keepLearning(now = Date.now()) {
  if (!aiOn()) return [];
  const started: number[] = [];
  for (const p of all("SELECT * FROM profiles WHERE archived='' ORDER BY id")) for (const ad of [false, true]) {
    const key = jobKey(p.id, ad), failed = !!jobs.get(key)?.error;
    const bad = fails.get(key); if (bad && bad.n >= 3 && bad.of === newest(p.id)) continue; // three failures cost enough; the button still works
    if (busy(key) || now - (tried.get(key) ?? 0) < (failed ? 60 : 10) * 60_000) continue;
    if (all("SELECT id FROM refs WHERE profile_id=?", p.id).some((r) => busy(`ref:${r.id}`))) continue; // wait until the whole group is studied
    const b = playbookOf(p.id, ad), studied = taught(p.id, ad).length;
    if (b ? !b.fresh || (!b.look && studied < 1) : studied < 3) continue;
    startGrow(p, ad); started.push(p.id);
  }
  return started;
}

/** The parts of the playbook that also help posts made from spoken answers and planned days. */
export function withBook(p: any, ad = false) {
  const b = playbookOf(p.id, ad), own = [...instructionsOf(p.id).split("\n").filter(Boolean), ...lessonsOf(p.id).map((x) => x.text)].map((x) => `- ${x}`);
  const text = (b?.parts ?? []).filter((x) => ["Topics", "Hook", "Storytelling", "Engagement", "Captions", "The ask", "Avoid", ...(ad ? ["Concept", "Presentation", "Product placement", "Offer", "Proof", "Doubts", "Visuals"] : [])].includes(x.name)).map((x) => `${x.name}:\n${x.rules.map((r) => `- ${r.text}`).join("\n")}`);
  if (own.length) text.unshift(`Corrections from the person, these come first:\n${own.join("\n")}`);
  return { ...p, playbook: text.join("\n") };
}
