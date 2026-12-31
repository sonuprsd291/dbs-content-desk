// Every business has its own named folder: photos and clips, references, videos to shoot, and finished work ready to send.
import { createHash } from "node:crypto";
import { type Stats, constants, existsSync, mkdirSync } from "node:fs";
import { access, copyFile, mkdir, readdir, rename, rm, rmdir, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { BLANK } from "./cut.ts";
import { BASE, MEDIA, all, db, one, patch, run, setSetting, setting } from "./db.ts";
import { busy } from "./learn.ts";
import { fullPlan } from "./reels.ts";
import { newestFile, videoOf } from "./video.ts";
import { spoken } from "./voice.ts";
import { DONE, doneOf, within } from "./brand.ts";
import { sh } from "./media.ts";

export const PARTS = { folder: "Photos and clips", refs_folder: "References", ad_refs_folder: "Ad references" } as const;
if (!all("PRAGMA table_info(profiles)").some((x) => x.name === "home")) db.exec("ALTER TABLE profiles ADD COLUMN home TEXT NOT NULL DEFAULT ''");

/** A name that works on a Mac, on Windows and in Google Drive. */
export function safeName(s: string, max = 60) {
  const t = s.normalize("NFC").replace(/[\p{Cc}/\\:*?"<>|]+/gu, " ").replace(/\s+/g, " ").trim(), c = Array.from(t);
  const cut = c.length <= max ? t : c.slice(0, max).join("").replace(/\s\S*$/u, "");
  return cut.replace(/^[.\s]+|[.,\s]+$/g, "");
}
const free = (dir: string, name: string, ext = "") => { let f = path.join(dir, name + ext); for (let i = 2; existsSync(f); i++) f = path.join(dir, `${name} ${i}${ext}`); return f; };

/** A copy of the app made for testing keeps the addresses of the real folders. It must never write or delete there. */
export const mine = (f: string) => !process.env.CONTENT_HUB_DATA || f.startsWith(BASE + path.sep);

let trouble = "";
export const folderTrouble = () => trouble;
const failed = (e: unknown) => { const m = (e as Error).message; if (m !== trouble) console.error("Business folders:", m); trouble = m; };
/** Makes the folder of every business that has none. A folder the person already chose stays the one in use. */
export function makeHomes() {
  try {
    // A backup opened on another Mac brings the addresses of the old one. Those folders can never be there, so new ones are made.
    for (const p of all("SELECT * FROM profiles WHERE home LIKE '/Users/%' AND archived=''")) {
      if (existsSync(p.home) || p.home.startsWith(homedir() + path.sep) || process.env.CONTENT_HUB_DATA) continue;
      patch("profiles", p.id, Object.fromEntries(["home", "done_folder", ...Object.keys(PARTS)].filter((k) => within(p.home, p[k])).map((k) => [k, ""])));
    }
    for (const p of all("SELECT * FROM profiles WHERE home='' AND archived=''")) {
      mkdirSync(BASE, { recursive: true });
      const home = free(BASE, safeName(p.name) || `Business ${p.id}`), o: Record<string, string> = { home };
      mkdirSync(path.join(home, DONE), { recursive: true });
      for (const [k, name] of Object.entries(PARTS)) if (!p[k]) mkdirSync((o[k] = path.join(home, name)));
      patch("profiles", p.id, o);
    }
    // Businesses from before there was a folder for ads get it too.
    for (const p of all("SELECT * FROM profiles WHERE home!='' AND ad_refs_folder='' AND archived=''")) {
      const dir = path.join(p.home, PARTS.ad_refs_folder); if (!mine(p.home) || !existsSync(p.home)) continue;
      mkdirSync(dir, { recursive: true }); patch("profiles", p.id, { ad_refs_folder: dir });
    }
  } catch (e) { failed(e); }
}

// ---------- finished work ----------
type Kind = "reel" | "post";
type Filed = { sig: string; dir: string; files: { f: string; size: number; at: number }[] };
const key = (k: Kind, id: number) => `filed:${k}:${id}`;
const filed = (k: Kind, id: number): Filed | null => JSON.parse(setting(key(k, id), "null"));
const local = (at: string) => new Date(at).toLocaleDateString("en-CA");
/** One job at a time, so a copy is never taken back while it is being written. */
let last: Promise<unknown> = Promise.resolve();
const line = <T>(fn: () => Promise<T>): Promise<T> => { const r = last.then(fn); last = r.catch(() => {}); return r; };

/** Removes the copies the app made. A copy the person has changed since then is theirs, and stays. */
async function removeCopies(x: Filed | null) {
  for (const { f, size, at } of x?.files ?? []) { if (!mine(f)) continue; const s = await stat(f).catch(() => null); if (s?.size === size && s.mtimeMs === at) await rm(f, { force: true }); }
  if (x?.dir && mine(x.dir)) await dropEmpty(x.dir);
}
async function dropEmpty(dir: string) {
  const left = await readdir(dir).catch(() => null); if (!left || left.some((n) => n !== ".DS_Store")) return;
  await rm(path.join(dir, ".DS_Store"), { force: true }); await rmdir(dir).catch(() => {});
}
/** What is ready to send: a Reel with its newest video, or a post that was kept. */
function ready(k: Kind, id: number) {
  const r = one(`SELECT * FROM ${k}s WHERE id=? AND archived=''`, id); if (!r || busy(`${k}:${id}`)) return null;
  const name = (title: string, at: string) => `${at} ${safeName(title) || (k === "reel" ? "Reel" : "Post")}`;
  if (k === "reel") {
    const v = videoOf(r); if (!v?.at || v.stale) return null;
    return { sig: v.at, name: name(BLANK.test(r.topic) && v.hook ? v.hook : r.topic.replace(/\[[^\]]*\]/g, ""), r.posted_at || r.date || local(v.at)), from: [newestFile(id, "video")] };
  }
  if (!["kept", "posted"].includes(r.status) || r.render !== "ready") return null;
  const from = (JSON.parse(r.files) as string[]).filter((f) => !f.endsWith(".jpg")).map((f) => path.join(MEDIA, path.basename(f))); // a JPG is the cover of a clip
  return from.length ? { sig: from.map((f) => path.basename(f)).join(), name: name(r.title || r.topic, r.posted_at || r.due || local(r.created_at.replace(" ", "T") + "Z")), from } : null;
}
async function put(p: any, k: Kind, id: number) {
  const x = ready(k, id), old = filed(k, id); if (!x) return;
  const sig = `${x.name}|${x.sig}`; if (old?.sig === sig) return; // also when the person moved the file away: it does not come back
  const done = doneOf(p); if (p.done_folder && !existsSync(done)) throw new Error(`The folder for finished work is not there: ${done}`); // a disk that is not connected: never make a new folder in its place
  const tmp = path.join(done, `.saving-${k}-${id}`);
  await rm(tmp, { recursive: true, force: true }); await mkdir(tmp, { recursive: true });
  try {
    // On a Mac disk a copy made this way takes no extra space.
    for (const [i, f] of x.from.entries()) await copyFile(f, path.join(tmp, `${i + 1}${path.extname(f)}`), constants.COPYFILE_FICLONE);
    await removeCopies(old);
    const many = x.from.length > 1, ext = path.extname(x.from[0]), to = free(done, x.name, many ? "" : ext);
    await rename(many ? tmp : path.join(tmp, `1${ext}`), to);
    const files = await Promise.all((many ? x.from.map((f, i) => path.join(to, `${i + 1}${path.extname(f)}`)) : [to]).map(async (f) => { const s = await stat(f); return { f, size: s.size, at: s.mtimeMs }; }));
    setSetting(key(k, id), JSON.stringify({ sig, dir: many ? to : "", files } satisfies Filed));
  } finally { await rm(tmp, { recursive: true, force: true }); }
}
export const fileFinished = () => line(async () => {
  makeHomes(); let bad: unknown = null;
  for (const p of all("SELECT id, home, done_folder FROM profiles WHERE home!='' AND archived=''").filter((x) => mine(x.home) && mine(doneOf(x)))) for (const k of ["reel", "post"] as const)
    for (const r of all(`SELECT id FROM ${k}s WHERE profile_id=? AND archived=''`, p.id)) { await put(p, k, r.id).catch((e) => { bad = e; }); if (k === "reel") await shootFolder(r.id).catch((e) => { bad = e; }); }
  if (bad) failed(bad); else if (all("SELECT 1 FROM profiles WHERE home='' AND archived=''").length === 0) trouble = "";
});
let timer: NodeJS.Timeout | undefined;
export const fileSoon = () => { clearTimeout(timer); timer = setTimeout(() => void fileFinished(), 1500); timer.unref(); };

/** The person chooses where finished work is saved, or goes back to the folder of the business. What the app saved before moves along; a copy they changed or moved away is theirs and stays. */
export async function setDone(p: any, given?: string, usual = false) {
  let dir = "";
  if (!usual) {
    dir = given ?? "";
    if (!dir) try { dir = (await sh("osascript", ["-e", 'tell application "System Events" to activate', "-e", 'tell application "System Events" to return POSIX path of (choose folder with prompt "Choose the folder for your finished work")'], 5 * 60_000)).trim(); } catch (e) { if (/-128/.test(String(e))) return { cancelled: true }; throw new Error("The folder window could not open."); }
    dir = path.resolve(dir);
    if (!(await stat(dir).catch(() => null))?.isDirectory()) throw new Error("That folder was not found.");
    await access(dir, constants.W_OK).catch(() => { throw new Error("The app is not allowed to save in this folder. Choose another one."); });
    if (dir === p.folder) throw new Error("This folder holds your photos and clips. Choose another one, or make a new folder inside it.");
    if (within(dir, p.refs_folder) || within(dir, p.ad_refs_folder)) throw new Error("The app learns from the videos in this folder, so finished work cannot go there. Choose another one.");
    const other = all("SELECT * FROM profiles WHERE id!=?", p.id).find((o) => [o.home, o.refs_folder, o.ad_refs_folder, o.done_folder].some((x) => within(dir, x)) || dir === o.folder);
    if (other) throw new Error(`This folder belongs to ${other.name}. Choose another one, so the work of each business stays apart.`);
    if (dir === path.join(p.home, DONE)) dir = "";
  }
  if (dir === p.done_folder) return { ok: true };
  await line(async () => {
    patch("profiles", p.id, { done_folder: dir }); if (!dir && p.home && mine(p.home)) await mkdir(path.join(p.home, DONE), { recursive: true });
    for (const k of ["reel", "post"] as const) for (const r of all(`SELECT id FROM ${k}s WHERE profile_id=?`, p.id)) {
      const x = filed(k, r.id); if (!x?.files.length) continue;
      const same = await Promise.all(x.files.map(async ({ f, size, at }) => { const s = await stat(f).catch(() => null); return s?.size === size && s.mtimeMs === at; }));
      if (same.every(Boolean)) setSetting(key(k, r.id), JSON.stringify({ ...x, sig: "" })); // it is saved again in the new place first, and only then is the old copy removed
    }
  });
  await fileFinished();
  return { ok: true };
}

/** Deleted in the app: its copy goes too, and its shoot folder when nothing of the person's is in it. Call it after the row is gone. */
export const takeBack = (k: Kind, id: number) => line(async () => {
  await removeCopies(filed(k, id)); run("DELETE FROM settings WHERE k=?", key(k, id)); if (k !== "reel") return;
  const x = shootOf(id); if (x) await clearShoot(x); for (const s of [shootKey(id), takenKey(id)]) run("DELETE FROM settings WHERE k=?", s);
});
/** A deleted business: only folders with nothing in them are removed. */
export const dropHome = (home: string) => line(async () => { if (home && mine(home)) for (const d of [...Object.values(PARTS), DONE, SHOOT].map((x) => path.join(home, x)).concat(home)) await dropEmpty(d); });
/** The folder to open in Finder. */
export const placeOf = (p: any, what: string) => (what === "done" ? doneOf(p) : what === "folder" ? p.folder : what === "refs" ? p.refs_folder : what === "adrefs" ? p.ad_refs_folder : "") as string;

// ---------- videos the person shoots ----------
export const SHOOT = "Shoot", SHEET = "Script and shot list.txt";
/** The folders of one video. Each of them is read when the app edits it. */
export const BINS = { raw: "Raw clips", voice: "Voiceover", extra: "Extra shots", music: "Music" } as const;
export type Bin = keyof typeof BINS;
type Shoot = { dir: string; name: string; ino: number; own: boolean; sheet: { sig: string; size: number; at: number } | null };
/** A file that is in the app already, so it is not taken twice. */
export type Taken = { bin: Bin; f: string; ino: number; size: number; at: number; clip?: number };
const shootKey = (id: number) => `shoot:reel:${id}`, takenKey = (id: number) => `taken:reel:${id}`;
const shootOf = (id: number): Shoot | null => { const x = JSON.parse(setting(shootKey(id), "null")); return x && mine(x.dir) ? x : null; };
export const takenOf = (id: number): Taken[] => JSON.parse(setting(takenKey(id), "[]"));
export const keepTaken = (id: number, list: Taken[]) => setSetting(takenKey(id), JSON.stringify(list));

const order = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
export type Seen = { f: string; s: Stats };
/** The files in a folder and the folders below it, counted the way a person does: 2 comes before 10. Hidden files and half downloads are left out. */
export async function filesIn(dir: string, deep = 5, out: Seen[] = []): Promise<Seen[]> {
  for (const x of (await readdir(dir, { withFileTypes: true }).catch(() => [])).sort((a, b) => order.compare(a.name, b.name))) {
    if (out.length >= 400 || /^\.|^Icon\r$|\.(part|crdownload|download|tmp)$/i.test(x.name)) continue;
    const f = path.join(dir, x.name);
    if (x.isDirectory()) { if (deep > 1) await filesIn(f, deep - 1, out); }
    else if (x.isFile()) { const s = await stat(f).catch(() => null); if (s) out.push({ f, s }); }
  }
  return out;
}
/** Finder gives a file this birthday while it is still copying it. */
const COPYING = 443779200000;
/** Nobody is writing in it: no file was changed in these seconds. */
export const still = (x: Seen, seconds: number, now = Date.now()) => x.s.birthtimeMs !== COPYING && !(x.s.ctimeMs > now - seconds * 1000 && x.s.ctimeMs <= now + 2000); // the clock of the disk may be a moment ahead

/** Where the folder is now. One the person renamed is still found, and keeps their name. */
async function whereNow(x: Shoot): Promise<Shoot | null> {
  const s = await stat(x.dir).catch(() => null); if (s?.isDirectory()) return { ...x, ino: s.ino };
  const root = path.dirname(x.dir);
  for (const n of await readdir(root).catch(() => [])) { const f = path.join(root, n), d = await stat(f).catch(() => null); if (d?.isDirectory() && d.ino === x.ino) return { ...x, dir: f, own: n !== x.name }; }
  return null;
}
/** The folder of this video, or nothing when there is none. */
export const shootDir = async (id: number) => { const x = shootOf(id); return (x && (await whereNow(x))?.dir) || ""; };
export const hasShoot = (id: number) => !!shootOf(id);

const SIZE: Record<string, string> = { ECU: "Detail", CU: "Close", MCU: "Medium close", MS: "Medium", MWS: "Medium wide", MLS: "Medium wide", WS: "Wide", FS: "Full", LS: "Wide", EWS: "Very wide" };
/** What the person needs on the day, in a file that opens everywhere. */
export function sheetOf(r: any) {
  let plan: ReturnType<typeof fullPlan> = null; try { plan = fullPlan(JSON.parse(r.shots || "null")); } catch { /* a plan that cannot be read is left out */ }
  const part = (title: string, text: string) => (text.trim() ? `${title}\n${"-".repeat(title.length)}\n${text.trim()}\n` : ""), list = (x: string[] = []) => x.filter(Boolean).map((t) => `- ${t}`).join("\n");
  const shot = (n: number) => { const s = plan!.shots.find((x) => x.n === n); return s ? [`${s.n}. ${[SIZE[s.size] ?? s.size, s.angle, s.move].filter(Boolean).map((t, i) => (i ? t.charAt(0).toLowerCase() + t.slice(1) : t)).join(", ")}`, s.scene, s.action, s.line && `Say: ${s.line}`, s.text && `On screen: ${s.text}`, s.props && `Have ready: ${s.props}`].filter(Boolean).join("\n   ") : ""; };
  const day = r.date ? new Date(`${r.date}T12:00:00`) : null;
  return [`${r.topic}\n${day && !Number.isNaN(day.getTime()) ? `Goes out on ${day.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}\n` : ""}`,
    part("Where your files go", `${BINS.raw}: everything you film for this video.\n${BINS.voice}: your voice, if you record it on its own. Leave it empty if you talk in the clips.\n${BINS.extra}: hands, products, the place. They are shown while you talk.\n${BINS.music}: one song, if you want one.\n\nThen open this video in Content Desk and press Edit what I shot.`),
    part("What to say", spoken(r.script).split("\n").filter((x) => x !== "...").join("\n")),
    part("What to film", (plan?.setups ?? []).map((u) => [[u.name, u.location, u.look].filter(Boolean).join(". "), u.notes, ...u.shots.map(shot)].filter(Boolean).join("\n")).join("\n\n")),
    part("What to bring", list([...(plan?.props ?? []), ...(plan?.wardrobe ?? []), ...(plan?.kit ?? [])])),
    part("The whole script", r.script)].filter(Boolean).join("\n");
}
/** The text file follows the approved script. One the person changed or threw away is theirs. */
async function keepSheet(x: Shoot, r: any) {
  const text = `\uFEFF${sheetOf(r)}`, sig = createHash("sha1").update(text).digest("hex"); if (x.sheet?.sig === sig) return;
  const f = path.join(x.dir, SHEET), s = await stat(f).catch(() => null);
  if (x.sheet ? !s || s.size !== x.sheet.size || s.mtimeMs !== x.sheet.at : s) return;
  await writeFile(f, text); const n = await stat(f); x.sheet = { sig, size: n.size, at: n.mtimeMs };
}
/** Removes the folder when nothing of the person's is in it. With one file of theirs inside, nothing is touched. */
async function clearShoot(old: Shoot) {
  const x = await whereNow(old); if (!x) return true;
  const s = await stat(path.join(x.dir, SHEET)).catch(() => null), bins = Object.values(BINS) as string[];
  if (s && !(x.sheet && s.size === x.sheet.size && s.mtimeMs === x.sheet.at)) return false;
  for (const e of await readdir(x.dir, { withFileTypes: true })) {
    if (e.name === ".DS_Store" || e.name === SHEET) continue;
    if (!e.isDirectory() || !bins.includes(e.name) || (await readdir(path.join(x.dir, e.name))).some((n) => n !== ".DS_Store")) return false;
  }
  await rm(path.join(x.dir, SHEET), { force: true });
  for (const d of [...bins.map((b) => path.join(x.dir, b)), x.dir, path.dirname(x.dir)]) await dropEmpty(d);
  return true;
}
const makeBins = async (dir: string) => { for (const b of Object.values(BINS)) await mkdir(path.join(dir, b), { recursive: true }); };
/** Made when a script the person shoots is approved. It follows a new date or title, and never comes back by itself after they threw it away. */
async function shootFolder(id: number, again = false) {
  const r = one("SELECT * FROM reels WHERE id=? AND archived=''", id), old = shootOf(id); if (!r) return "";
  if (r.way !== "film") { if (old && await clearShoot(old)) run("DELETE FROM settings WHERE k=?", shootKey(id)); return ""; }
  const name = [r.date, safeName(r.topic.replace(/\[[^\]]*\]/g, "")) || "Reel"].filter(Boolean).join(" ");
  let x = old && await whereNow(old);
  if (!x) {
    const home = one("SELECT home FROM profiles WHERE id=?", r.profile_id)!.home as string, root = path.join(home, SHOOT);
    if (!home || !mine(home) || !(again || (!old && ["approved", "shot"].includes(r.stage) && !videoOf(r)?.at))) return "";
    await mkdir(root, { recursive: true }); const dir = free(root, name); await makeBins(dir);
    x = { dir, name, ino: (await stat(dir)).ino, own: false, sheet: null };
  } else {
    if (again) await makeBins(x.dir);
    // It keeps its old name while files are coming in or a video is being made from it.
    if (x.name !== name && !x.own && !busy(`reel:${id}`) && (await filesIn(x.dir)).every((e) => path.basename(e.f) === SHEET || still(e, 10))) {
      const root = path.dirname(x.dir), to = path.join(root, name), dir = to.toLowerCase() === x.dir.toLowerCase() ? to : free(root, name);
      await rename(x.dir, dir); x = { ...x, dir, name };
    }
  }
  if (["approved", "shot", "edited", "scheduled"].includes(r.stage)) await keepSheet(x, r);
  const now = JSON.stringify(x); if (now !== JSON.stringify(old)) setSetting(shootKey(id), now);
  return x.dir;
}
/** Called after the choice, the date, the title or the approval changed. A folder that cannot be made never stops the work. */
export const keepShoot = (id: number) => line(async () => { makeHomes(); await shootFolder(id).catch(failed); });
/** The person asked for it, so it is made again if it is gone. */
export const openShoot = (id: number) => line(async () => { makeHomes(); return shootFolder(id, true); });
