// A copy of everything this app made, in a folder the person chose. Only what changed is copied, once a day.
// The copy is a complete data folder: "Use another data folder" in the Mac app opens it, on this Mac or another one.
import { existsSync, realpathSync, statSync } from "node:fs";
import { mkdir, readdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { DATA, db, one, setSetting, setting } from "./db.ts";
import { sh } from "./media.ts";

export const NAME = "Content Desk backup", KEEP = 7, OLD = 3;
const MARK = "This is a Content Desk backup.txt";
/** Left out: the open database, which is copied in its own way, files of a video that is being made, and copies made by hand. */
const SKIP = ["/content-hub.db*", "/before-*", "/reel-*-before*", "/app.log", "drawing/", "project-new/", "making.mp4", "*.fixing.mp4", ".DS_Store"];
const day = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
/** After two at night, once for each day. A Mac that slept makes it up when it wakes. */
export const due = (last: string, now: Date) => { const from = new Date(now.getTime() - 2 * 3600_000); return !last || day(new Date(new Date(last).getTime() - 2 * 3600_000)) < day(from); };
export function backupState(now = new Date()) {
  const folder = setting("backup_folder"), last = setting("backup_last"), days = last ? Math.floor((now.getTime() - new Date(last).getTime()) / 864e5) : null;
  return { folder, last, error: setting("backup_error"), late: !folder || days === null || days >= OLD, there: !!folder && existsSync(folder) };
}
const real = (f: string) => { try { return realpathSync(f); } catch { return path.resolve(f); } };
const inside = (a: string, b: string) => { const r = path.relative(real(a), real(b)); return !r || (!r.startsWith("..") && !path.isAbsolute(r)); };
export async function chooseBackup(folder: string) {
  if (!folder) { setSetting("backup_folder", ""); setSetting("backup_error", ""); return; }
  if (!path.isAbsolute(folder) || !existsSync(folder) || !statSync(folder).isDirectory()) throw new Error("This folder is not there. Choose another one.");
  if (inside(DATA, folder) || inside(path.join(folder, NAME), DATA)) throw new Error("Choose a folder outside the app's own data, best on another disk.");
  const to = path.join(folder, NAME); if (existsSync(to) && (await readdir(to)).some((x) => x !== ".DS_Store") && !existsSync(path.join(to, MARK))) throw new Error(`There is another folder called "${NAME}" in it. Choose a different place.`);
  setSetting("backup_folder", folder); setSetting("backup_last", ""); setSetting("backup_error", "");
}
let running = false;
export async function backUp(now = new Date()) {
  const { folder } = backupState(); if (!folder || running) return; running = true; let again = false;
  try {
    // A disk that is not connected must never become a new folder on this Mac.
    if (!existsSync(folder)) throw new Error("The backup folder is not there. Connect its disk, or choose another folder.");
    const to = path.join(folder, NAME);
    // The backup folder itself can be the one in use, when it was opened instead of a copy. Writing the backup would then replace the open database.
    if (inside(DATA, to) || inside(to, DATA)) throw new Error("Content Desk is working inside its own backup folder. Choose another place for the backup.");
    const mark = path.join(to, MARK), older = path.join(to, "older"), had = path.join(to, "content-hub.db");
    if (existsSync(had) && !one("SELECT id FROM profiles LIMIT 1")) throw new Error("This app is empty, so the full backup was left as it is.");
    await mkdir(older, { recursive: true }); if (!existsSync(mark)) await writeFile(mark, "Made by Content Desk, once a day. Do not change anything in here.\nTo use it: open Content Desk, then File, Use another data folder, and choose a copy of this folder.\nThe folder \"older\" has the database of the last days. Your keys for Claude and the voice services are not in here.\n");
    // The database is copied in one piece, also while the app is writing to it.
    const fresh = path.join(to, "content-hub.new.db"); await rm(fresh, { force: true }); db.prepare("VACUUM INTO ?").run(fresh);
    await sh("/usr/bin/rsync", ["-a", "--delete", ...SKIP.flatMap((x) => ["--exclude", x]), "--exclude", "/older", "--exclude", `/${MARK}`, "--exclude", "/content-hub.new.db", `${DATA}/`, `${to}/`], 3 * 3600_000);
    if (existsSync(had)) await rename(had, path.join(older, `content-hub ${day(statSync(had).mtime)}.db`)); await rename(fresh, had);
    const many = (await readdir(older)).filter((x) => /^content-hub \d{4}-\d\d-\d\d\.db$/.test(x)).sort(); for (const x of many.slice(0, -KEEP)) await rm(path.join(older, x), { force: true });
    if (setting("backup_folder") !== folder) again = true; // another folder was chosen meanwhile, and it has nothing yet
    else { setSetting("backup_last", now.toISOString()); setSetting("backup_error", ""); }
  } catch (e) { setSetting("backup_error", (e as Error).message.slice(0, 300)); throw e; } finally { running = false; }
  if (again) await backUp(now);
}
