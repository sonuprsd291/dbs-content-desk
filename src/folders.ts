// Every business has its own named folder: photos and clips, references, and finished work ready to send.
import { constants, existsSync, mkdirSync } from "node:fs";
import { copyFile, mkdir, readdir, rename, rm, rmdir, stat } from "node:fs/promises";
import path from "node:path";
import { BLANK } from "./cut.ts";
import { BASE, MEDIA, all, db, one, patch, run, setSetting, setting } from "./db.ts";
import { busy } from "./learn.ts";
import { newestFile, videoOf } from "./video.ts";
import "./brand.ts";

export const PARTS = { folder: "Photos and clips", refs_folder: "References" } as const, DONE = "Finished";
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
    for (const p of all("SELECT * FROM profiles WHERE home='' AND archived=''")) {
      mkdirSync(BASE, { recursive: true });
      const home = free(BASE, safeName(p.name) || `Business ${p.id}`), o: Record<string, string> = { home };
      mkdirSync(path.join(home, DONE), { recursive: true });
      for (const [k, name] of Object.entries(PARTS)) if (!p[k]) mkdirSync((o[k] = path.join(home, name)));
      patch("profiles", p.id, o);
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
async function put(home: string, k: Kind, id: number) {
  const x = ready(k, id), old = filed(k, id); if (!x) return;
  const sig = `${x.name}|${x.sig}`; if (old?.sig === sig) return; // also when the person moved the file away: it does not come back
  const done = path.join(home, DONE), tmp = path.join(done, `.saving-${k}-${id}`);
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
  for (const p of all("SELECT id, home FROM profiles WHERE home!='' AND archived=''").filter((x) => mine(x.home))) for (const k of ["reel", "post"] as const)
    for (const r of all(`SELECT id FROM ${k}s WHERE profile_id=? AND archived=''`, p.id)) await put(p.home, k, r.id).catch((e) => { bad = e; });
  if (bad) failed(bad); else if (all("SELECT 1 FROM profiles WHERE home='' AND archived=''").length === 0) trouble = "";
});
let timer: NodeJS.Timeout | undefined;
export const fileSoon = () => { clearTimeout(timer); timer = setTimeout(() => void fileFinished(), 1500); timer.unref(); };

/** Deleted in the app: its copy goes too. Call it after the row is gone. */
export const takeBack = (k: Kind, id: number) => line(async () => { await removeCopies(filed(k, id)); run("DELETE FROM settings WHERE k=?", key(k, id)); });
/** A deleted business: only folders with nothing in them are removed. */
export const dropHome = (home: string) => line(async () => { if (home && mine(home)) for (const d of [...Object.values(PARTS), DONE].map((x) => path.join(home, x)).concat(home)) await dropEmpty(d); });
/** The folder to open in Finder. */
export const placeOf = (p: any, what: string) => (what === "done" ? p.home && path.join(p.home, DONE) : what === "folder" ? p.folder : what === "refs" ? p.refs_folder : "") as string;
