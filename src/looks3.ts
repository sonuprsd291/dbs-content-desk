// The 3D looks: how the toy people are drawn, the light, the place around them and the camera. The people stay the same, so a viewer still knows the brand. Everything is made on this Mac, for free.
import { existsSync } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { DATA, all, db, insert, one, patch, run, setSetting, setting } from "./db.ts";
import { canFilm, filmLook, lookVersion } from "./film.ts";
import { brandOf } from "./brand.ts";
import "./learn.ts"; // makes the table of the Reels
import { castOfBrand } from "./cast.ts";

db.exec("CREATE TABLE IF NOT EXISTS looks3 (id INTEGER PRIMARY KEY, profile_id INTEGER NOT NULL, kind TEXT NOT NULL, made TEXT NOT NULL DEFAULT '')");
for (const t of ["reels", "profiles"]) if (!all(`PRAGMA table_info(${t})`).some((x) => x.name === "look3_id")) db.exec(`ALTER TABLE ${t} ADD COLUMN look3_id INTEGER`);

export type Art = { surface: "own" | "tone" | "ink" | "satin"; light: "day" | "stage" | "duo" | "sunset" | "hard"; set: "room" | "mini" | "poster"; camera: "talk" | "hero" | "above" | "orbit" };
type Kind = { name: string; idea: string; art: Art };
const A = (surface: Art["surface"], light: Art["light"], set: Art["set"], camera: Art["camera"]): Art => ({ surface, light, set, camera });
/** Every look that has been judged by eye. The first is how the characters are normally filmed. */
export const KINDS3: Record<string, Kind> = {
  day: { name: "Daylight", idea: "Your people in their own rooms, in soft daylight.", art: A("own", "day", "room", "talk") },
  onestage: { name: "One colour stage", idea: "One colour, an empty stage and a camera that moves around.", art: A("tone", "hard", "poster", "orbit") },
  twolights: { name: "Two lights", idea: "Your colour from one side and warm light from the other.", art: A("own", "duo", "room", "orbit") },
  model: { name: "Shiny model", idea: "A small polished model room and a camera that moves around it.", art: A("satin", "day", "mini", "above") },
  comic: { name: "Printed comic", idea: "Flat colours, dark outlines and printed dots, like a comic page.", art: A("ink", "day", "room", "hero") },
};
export const LOOKS3 = path.join(DATA, "looks3");
export const look3File = (id: number, kind: "mp4" | "jpg") => path.join(LOOKS3, `${id}.${kind}`);
export const looks3Of = (pid: number) => all<{ id: number; profile_id: number; kind: string; made: string }>("SELECT * FROM looks3 WHERE profile_id=? ORDER BY id", pid).filter((x) => KINDS3[x.kind]);
export const goneOf = (pid: number): string[] => JSON.parse(setting(`looks3_gone:${pid}`, "[]"));
/** Every business has the same looks, except the ones it deleted. Rows of looks that are no longer there go, with their films. */
export function startLooks3(pid: number) {
  for (const x of all("SELECT * FROM looks3 WHERE profile_id=?", pid)) if (!KINDS3[x.kind]) { run("DELETE FROM looks3 WHERE id=?", x.id); void clean(x.id); }
  const have = looks3Of(pid).map((x) => x.kind), gone = goneOf(pid); for (const kind of Object.keys(KINDS3)) if (!have.includes(kind) && !gone.includes(kind)) insert("looks3", { profile_id: pid, kind });
  return looks3Of(pid);
}
/** Brings the deleted looks back. */
export function moreLooks3(p: any): number[] { const had = startLooks3(p.id).map((x) => x.id); if (!goneOf(p.id).length) throw new Error("You have every 3D look there is."); setSetting(`looks3_gone:${p.id}`, "[]"); return startLooks3(p.id).map((x) => x.id).filter((id) => !had.includes(id)); }
export function chosenLook3(reel: any) { const l = startLooks3(reel.profile_id), by = (id: any) => l.find((x) => x.id === Number(id)); return by(reel.look3_id) ?? by(one("SELECT look3_id FROM profiles WHERE id=?", reel.profile_id)?.look3_id) ?? l[0]; }
/** Nothing for the daylight look, so films from before there was a choice are not made again. */
export const artOf = (kind: string): Art | undefined => (kind === "day" ? undefined : KINDS3[kind]?.art);
const clean = async (id: number) => { for (const k of ["mp4", "jpg"] as const) await rm(look3File(id, k), { force: true }); };
export async function dropLook3(pid: number, id: number) {
  const l = looks3Of(pid), x = l.find((y) => y.id === id); if (!x) throw new Error("That look was not found."); if (l.length < 2) throw new Error("This is the only look. Add another one first, then delete it.");
  setSetting(`looks3_gone:${pid}`, JSON.stringify([...new Set([...goneOf(pid), x.kind])]));
  run("DELETE FROM looks3 WHERE id=?", id); run("UPDATE reels SET look3_id=NULL WHERE look3_id=?", id); run("UPDATE profiles SET look3_id=NULL WHERE look3_id=?", id); await clean(id);
}
export async function dropLooks3(pid: number) { for (const x of looks3Of(pid)) await clean(x.id); run("DELETE FROM looks3 WHERE profile_id=?", pid); run("DELETE FROM settings WHERE k IN (?,?)", `looks3_gone:${pid}`, `looks3_face:${pid}`); }
export const looks3ForScreen = (pid: number) => startLooks3(pid).map((x) => ({ id: x.id, name: KINDS3[x.kind].name, idea: KINDS3[x.kind].idea, made: x.made, film: !!x.made && existsSync(look3File(x.id, "mp4")) }));
/** The previews show the people, the world and the colours of the brand. When one of them changes, they are filmed again. */
const faceOf = (p: any) => { const c = castOfBrand(p); return JSON.stringify([lookVersion(c), p.color, p.accent, p.dark, c?.world, c?.kind, c?.at]); };
export const oldPreviews3 = (p: any) => { const c = castOfBrand(p); return canFilm() && !!c && !c.off && setting(`looks3_face:${p.id}`) !== faceOf(p); };
export const drawnNow3 = (p: any) => setSetting(`looks3_face:${p.id}`, faceOf(p));
export async function look3Preview(p: any, id: number) {
  const x = looks3Of(p.id).find((y) => y.id === id), c = castOfBrand({ id: p.id }); if (!x) return; if (!c) throw new Error("Make your characters first. The previews show them.");
  await mkdir(LOOKS3, { recursive: true }); await filmLook({ ...c, art: artOf(x.kind) }, brandOf(p), look3File(id, "mp4"), look3File(id, "jpg")); patch("looks3", id, { made: new Date().toISOString() });
}
