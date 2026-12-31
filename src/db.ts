import { AsyncLocalStorage } from "node:async_hooks";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
export const DATA = process.env.CONTENT_HUB_DATA || process.env.CONTENT_DESK_HOME || path.join(ROOT, "data"); // the Mac app keeps its data outside itself
/** Where every business gets its own folder. A test copy keeps them inside its own data. */
export const BASE = process.env.CONTENT_DESK_FOLDER || (process.env.CONTENT_HUB_DATA ? path.join(DATA, "Content Desk") : path.join(homedir(), "Desktop", "Content Desk"));
export const MEDIA = path.join(DATA, "media");
mkdirSync(MEDIA, { recursive: true });

export const db = new DatabaseSync(path.join(DATA, "content-hub.db"));
db.exec(`
PRAGMA busy_timeout = 4000;
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS workspaces (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
INSERT OR IGNORE INTO workspaces (id, name) VALUES (1, 'My workspace');
CREATE TABLE IF NOT EXISTS profiles (
  id INTEGER PRIMARY KEY, workspace_id INTEGER NOT NULL DEFAULT 1 REFERENCES workspaces(id),
  name TEXT NOT NULL, kind TEXT NOT NULL, language TEXT NOT NULL, handle TEXT NOT NULL DEFAULT '',
  audience TEXT NOT NULL DEFAULT '', offers TEXT NOT NULL DEFAULT '', avoid TEXT NOT NULL DEFAULT '', voice TEXT NOT NULL DEFAULT '',
  goal TEXT NOT NULL DEFAULT 'leads', weekly INTEGER NOT NULL DEFAULT 3, color TEXT NOT NULL DEFAULT '#1746FF',
  is_client INTEGER NOT NULL DEFAULT 0, token TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS questions (
  id INTEGER PRIMARY KEY, profile_id INTEGER NOT NULL REFERENCES profiles(id), theme TEXT NOT NULL, text TEXT NOT NULL, title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open', source TEXT NOT NULL DEFAULT 'bank', created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS answers (
  id INTEGER PRIMARY KEY, profile_id INTEGER NOT NULL REFERENCES profiles(id), question_id INTEGER REFERENCES questions(id),
  kind TEXT NOT NULL DEFAULT 'answer', note TEXT NOT NULL DEFAULT '', file TEXT NOT NULL, media TEXT NOT NULL DEFAULT 'video', duration REAL,
  status TEXT NOT NULL DEFAULT 'queued', step TEXT NOT NULL DEFAULT '', error TEXT NOT NULL DEFAULT '', words TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY, profile_id INTEGER NOT NULL REFERENCES profiles(id), answer_id INTEGER REFERENCES answers(id),
  type TEXT NOT NULL, theme TEXT NOT NULL DEFAULT '', title TEXT NOT NULL DEFAULT '', caption TEXT NOT NULL DEFAULT '',
  lines TEXT NOT NULL DEFAULT '[]', slides TEXT NOT NULL DEFAULT '[]', files TEXT NOT NULL DEFAULT '[]', length REAL,
  status TEXT NOT NULL DEFAULT 'check', render TEXT NOT NULL DEFAULT 'queued', error TEXT NOT NULL DEFAULT '', rev INTEGER NOT NULL DEFAULT 0,
  made_by TEXT NOT NULL DEFAULT 'rules', warn TEXT NOT NULL DEFAULT '', client_state TEXT NOT NULL DEFAULT '', client_note TEXT NOT NULL DEFAULT '',
  posted_at TEXT, views INTEGER, saves INTEGER, leads INTEGER, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS ai_usage (id INTEGER PRIMARY KEY, profile_id INTEGER, purpose TEXT, model TEXT, input INTEGER, output INTEGER, usd REAL, created_at TEXT NOT NULL DEFAULT (datetime('now')));
`);

type V = string | number | null;
export const all = <T = any>(sql: string, ...p: V[]) => db.prepare(sql).all(...p) as T[];
export const one = <T = any>(sql: string, ...p: V[]) => db.prepare(sql).get(...p) as T | undefined;
export const run = (sql: string, ...p: V[]) => db.prepare(sql).run(...p);
/** A number is never given twice. Marketing Hub, folders and costs know a Reel or post by its number, so a new one must not look like a deleted one. */
const ONCE = new Set(["reels", "posts", "profiles", "refs", "looks", "looks3"]);
function nextId(table: string) {
  const top = one<{ n: number | null }>(`SELECT MAX(id) n FROM ${table}`)!.n ?? 0, last = one<{ v: string }>("SELECT v FROM settings WHERE k=?", `last_id:${table}`);
  // Work from before this was counted may have had a few deleted at the end, so the count starts a little higher there.
  const id = Math.max(top, last ? Number(last.v) : top ? top + 20 : 0) + 1; setSetting(`last_id:${table}`, String(id)); return id;
}
export const insert = (table: string, o: Record<string, V>) => {
  if (ONCE.has(table) && o.id === undefined) o = { id: nextId(table), ...o };
  const k = Object.keys(o);
  return Number(run(`INSERT INTO ${table} (${k.join(",")}) VALUES (${k.map(() => "?").join(",")})`, ...Object.values(o)).lastInsertRowid);
};
export const patch = (table: string, id: number, o: Record<string, V>) => {
  const k = Object.keys(o);
  if (k.length) run(`UPDATE ${table} SET ${k.map((x) => x + "=?").join(",")} WHERE id=?`, ...Object.values(o), id);
};
export const setting = (k: string, d = "") => one<{ v: string }>("SELECT v FROM settings WHERE k=?", k)?.v ?? d;
export const setSetting = (k: string, v: string) => run("INSERT INTO settings (k,v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", k, v);
/** What is being made right now, such as "reel:3", so each use of Claude or a voice is counted for the right video. */
export const making = new AsyncLocalStorage<string>();
if (!all("PRAGMA table_info(ai_usage)").some((x) => x.name === "made_for")) db.exec("ALTER TABLE ai_usage ADD COLUMN made_for TEXT NOT NULL DEFAULT ''");
export const used = (o: Record<string, V>) => insert("ai_usage", { ...o, made_for: making.getStore() ?? "" });
/** What one Reel used so far, by kind of work. */
export const spentOn = (reel: number) => all("SELECT purpose, COUNT(*) n, SUM(usd) usd FROM ai_usage WHERE made_for=? GROUP BY purpose ORDER BY usd DESC", `reel:${reel}`);
