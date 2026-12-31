import { dropLooks } from "./looks.ts";
import { dropLooks3 } from "./looks3.ts";
import { PICS, castOfBrand, picName } from "./cast.ts";
import { rm } from "node:fs/promises";
import path from "node:path";
import { BRAND } from "./brand.ts";
import { MEDIA, all, one, patch, run } from "./db.ts";
import { dropHome, takeBack } from "./folders.ts";
import { busy, removeRef } from "./learn.ts";
import { removeReel } from "./reels.ts";
import { removeAll } from "./video.ts";

/** Archived things are hidden everywhere but keep all their work. Deleted things are gone, with the files this app made or copied. The person's own folders are never touched. */
const TABLE = { reel: "reels", post: "posts", ref: "refs", profile: "profiles" } as const;
export type Kind = keyof typeof TABLE;
export const isKind = (k: unknown): k is Kind => typeof k === "string" && Object.hasOwn(TABLE, k);
const WAIT = "Wait until it is finished.";

const get = (kind: Kind, id: number) => { const r = Number.isInteger(id) ? one(`SELECT * FROM ${TABLE[kind]} WHERE id=?`, id) : null; if (!r) throw new Error("It is not there any more. Refresh the page."); return r; };
function free(kind: Kind, r: any) {
  if (kind !== "profile") {
    const a = kind === "post" && r.answer_id ? one("SELECT status FROM answers WHERE id=?", r.answer_id) : null;
    if (busy(`${kind}:${r.id}`) || (kind === "post" && r.render === "working") || ["queued", "working"].includes(a?.status)) throw new Error(WAIT);
    return;
  }
  if (["book", "adbook", "looks", "looks3", "cast", "site"].some((k) => busy(`${k}:${r.id}`)) || busy(`hooks:${r.id}`) || busy(`ideas:${r.id}`) || all("SELECT id FROM thoughts WHERE profile_id=?", r.id).some((x) => busy(`think:${x.id}`)) || one("SELECT 1 FROM answers WHERE profile_id=? AND status IN ('queued','working')", r.id)) throw new Error(WAIT);
  for (const k of ["reel", "post", "ref"] as const) for (const x of all(`SELECT * FROM ${TABLE[k]} WHERE profile_id=?`, r.id)) free(k, x);
}
/** Everything is looked at first, so a list is archived whole or not at all. */
export function archive(kind: Kind, ids: number[], back = false) {
  const rows = ids.map((id) => get(kind, id));
  if (!back) {
    for (const r of rows) free(kind, r);
    if (kind === "profile" && !one(`SELECT 1 FROM profiles WHERE archived='' AND id NOT IN (${ids.map(Number).join(",")})`)) throw new Error("This is your only profile. Add another one first.");
  }
  for (const r of rows) patch(TABLE[kind], r.id, { archived: back ? "" : new Date().toISOString() });
}

const drop = (f: string) => rm(f, { force: true });
async function eraseAnswer(a: any) {
  for (const f of [a.file, a.file.replace(/\.[^.]+$/, "") + ".clean.mp4"]) await drop(path.join(MEDIA, path.basename(f)));
}
async function erasePost(p: any, all_ = false) {
  for (const f of JSON.parse(p.files) as string[]) await drop(path.join(MEDIA, path.basename(f)));
  // A festival post leaves an empty mark, so the calendar does not make the same post again by itself.
  if (p.plan_key && !all_) patch("posts", p.id, { status: "dropped", archived: "", render: "ready", title: "", topic: "", caption: "", body: "", slides: "[]", lines: "[]", photos: "{}", files: "[]", warn: "", hub_sent: "" });
  else run("DELETE FROM posts WHERE id=?", p.id);
  await takeBack("post", p.id);
  if (p.answer_id && !one("SELECT 1 FROM posts WHERE answer_id=?", p.answer_id)) { // nothing uses the recording now
    await eraseAnswer(one("SELECT * FROM answers WHERE id=?", p.answer_id)); patch("answers", p.answer_id, { status: "removed", words: "[]" });
  }
}
const eraseReel = async (id: number) => { removeReel(id); await removeAll(id); await takeBack("reel", id); };
async function eraseRef(r: any) {
  if (r.key) run("INSERT OR REPLACE INTO settings (k,v) VALUES (?,'1')", `noref:${r.profile_id}:${r.key}`); // so the folder does not bring it back
  await removeRef(r.id);
}
async function eraseProfile(p: any) {
  if (!p.archived) throw new Error("Archive this profile first.");
  for (const r of all("SELECT id FROM reels WHERE profile_id=?", p.id)) await eraseReel(r.id);
  for (const x of all("SELECT * FROM posts WHERE profile_id=?", p.id)) await erasePost(x, true);
  for (const r of all("SELECT * FROM refs WHERE profile_id=?", p.id)) await removeRef(r.id);
  for (const a of all("SELECT * FROM answers WHERE profile_id=?", p.id)) await eraseAnswer(a);
  for (const v of [p.logo, p.logo_dark, p.font]) if (v) await drop(path.join(BRAND, path.basename(JSON.parse(v).f)));
  for (let i = 0; i < 10; i++) await drop(path.join(BRAND, `sample-${p.id}-${i}.png`));
  await dropLooks(p.id); await dropLooks3(p.id); const cast = castOfBrand(p); if (cast) for (const i of cast.people.keys()) await drop(path.join(PICS, picName(p.id, i, cast)));
  for (const t of ["answers", "questions", "plan", "products", "playbooks", "lessons", "skills", "hooks", "asks", "hidden", "ideas", "thoughts"]) run(`DELETE FROM ${t} WHERE profile_id=?`, p.id);
  run("DELETE FROM settings WHERE k LIKE ?", `noref:${p.id}:%`);
  for (const k of ["site:", "style:", "looks_read:", "looks_alone:", "looks_face:", "noworld:"]) run("DELETE FROM settings WHERE k=? OR k LIKE ?", k + p.id, `${k}${p.id}:%`);
  run("DELETE FROM settings WHERE k=? OR k LIKE ? ESCAPE '!'", `photos:p${p.id}`, `voice!_${p.id}!_%`);
  await dropHome(p.home);
  run("DELETE FROM profiles WHERE id=?", p.id); // what Claude cost stays in Usage, as Deleted profile
}
export async function erase(kind: Kind, ids: number[]) {
  const rows = ids.map((id) => get(kind, id));
  for (const r of rows) free(kind, r);
  for (const r of rows) {
    if (kind === "reel") await eraseReel(r.id); else if (kind === "post") await erasePost(r); else if (kind === "ref") await eraseRef(r); else await eraseProfile(r);
  }
}
/** An idea belongs to its reference, so it is only hidden. */
export const hideIdea = (profileId: number, topic: string, back = false) => run(back ? "DELETE FROM hidden WHERE profile_id=? AND topic=?" : "INSERT OR IGNORE INTO hidden (profile_id, topic) VALUES (?,?)", profileId, topic);

export function archived(profileId: number) {
  const of = (sql: string, kind: Kind) => all(sql, profileId).map((x) => ({ kind, ...x }));
  return {
    items: [...of("SELECT id, topic title, 'reel' type, archived at FROM reels WHERE profile_id=? AND archived!=''", "reel"), ...of("SELECT id, title, type, archived at FROM posts WHERE profile_id=? AND archived!=''", "post"), ...of("SELECT id, title, 'ref' type, archived at FROM refs WHERE profile_id=? AND archived!=''", "ref")].sort((a: any, b: any) => (a.at < b.at ? 1 : -1)),
    ideas: all("SELECT topic FROM hidden WHERE profile_id=? ORDER BY rowid DESC", profileId).map((x) => x.topic),
    profiles: all("SELECT id, name title, archived at FROM profiles WHERE archived!='' ORDER BY archived DESC").map((x) => ({ kind: "profile", type: "profile", ...x })),
  };
}
