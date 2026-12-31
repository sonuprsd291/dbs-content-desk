// The 3D character looks of a business: how its own people are drawn, the light, the place around them and the camera. The people stay the same, so a viewer still knows the brand. Everything is made on this Mac, for free.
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
/** What a business can feel like. The words of its profile decide. */
const FEEL: Record<string, RegExp> = {
  care: /clinic|doctor|dentist|hospital|health|hygien|skin|baby|pregnan|ngo|foundation|charity|trust|yoga|wellness|water/,
  fine: /jewel|perfume|fragrance|luxury|wedding|bridal|hotel|hospitality|resort|interior|architect|premium/,
  tech: /software|app\b|laptop|computer|electronic|repair|website|\bads?\b|\bseo\b|marketing|crm|digital|data|tracking/,
  craft: /packag|bottle|factory|manufactur|plant\b|printing|furniture|textile|craft|handmade|machin|agri|farm/,
  taste: /food|bak(?:er|ing)|cake|restaurant|cafe|sweet|kitchen|cater|snack|tea\b|coffee/,
  show: /photo|studio|brand|design|content|creator|influencer|film|video|music|event|fashion|salon|beauty/,
  learn: /school|teach|tutor|coach|course|class|training|book|finance|insurance|tax|account|legal|law/,
};
type Kind = { name: string; idea: string; art: Art; for: string[] };
const A = (surface: Art["surface"], light: Art["light"], set: Art["set"], camera: Art["camera"]): Art => ({ surface, light, set, camera });
/** Every look that has been judged by eye. The first is how the characters are normally filmed. */
export const KINDS3: Record<string, Kind> = {
  day: { name: "Daylight", idea: "Your people in their own rooms, in soft daylight.", art: A("own", "day", "room", "talk"), for: [] },
  comic: { name: "Printed comic", idea: "Flat colours, dark outlines and printed dots, like a comic page.", art: A("ink", "day", "room", "hero"), for: ["taste", "learn", "tech"] },
  comicstage: { name: "Comic cover", idea: "Outlined people on one plain colour, like the cover of a comic.", art: A("ink", "day", "poster", "hero"), for: ["show", "taste"] },
  onecolour: { name: "One colour", idea: "People and rooms in shades of your brand colour only.", art: A("tone", "day", "room", "talk"), for: ["tech", "learn", "care"] },
  onestage: { name: "One colour stage", idea: "One colour, an empty stage and a camera that moves around.", art: A("tone", "hard", "poster", "orbit"), for: ["fine", "show"] },
  spotlight: { name: "Spotlight", idea: "A dark room and one bright lamp on the person.", art: A("own", "stage", "room", "orbit"), for: ["show", "fine"] },
  spotstage: { name: "On stage", idea: "A dark empty stage, seen from a low camera.", art: A("own", "stage", "poster", "hero"), for: ["show", "learn"] },
  twolights: { name: "Two lights", idea: "Your colour from one side and warm light from the other.", art: A("own", "duo", "room", "orbit"), for: ["tech", "show"] },
  evening: { name: "Shiny evening", idea: "Polished people and rooms in two coloured lights.", art: A("satin", "duo", "room", "talk"), for: ["fine", "tech"] },
  golden: { name: "Golden hour", idea: "Low warm sun and long soft shadows.", art: A("own", "sunset", "room", "orbit"), for: ["care", "craft", "taste"] },
  goldstage: { name: "Warm backdrop", idea: "Warm evening light on a plain backdrop in your colour.", art: A("own", "sunset", "poster", "talk"), for: ["fine", "taste"] },
  smallroom: { name: "Small room", idea: "The room is a little model that you look into from above.", art: A("own", "day", "mini", "above"), for: ["craft", "tech", "learn"] },
  model: { name: "Shiny model", idea: "A small polished model room and a camera that moves around it.", art: A("satin", "day", "mini", "above"), for: ["craft", "care"] },
  poster: { name: "Colour poster", idea: "A pale backdrop, one big circle in your colour and your people in front.", art: A("own", "hard", "poster", "hero"), for: ["show", "taste", "care"] },
  sunny: { name: "Bright sun", idea: "Hard sunlight, sharp shadows and a low camera.", art: A("own", "hard", "room", "hero"), for: ["craft", "care"] },
  comicmodel: { name: "Comic model", idea: "A small room with outlines and flat colours, seen from above.", art: A("ink", "day", "mini", "above"), for: ["learn", "tech"] },
};
export const LOOKS3 = path.join(DATA, "looks3");
export const look3File = (id: number, kind: "mp4" | "jpg") => path.join(LOOKS3, `${id}.${kind}`);
export const looks3Of = (pid: number) => all<{ id: number; profile_id: number; kind: string; made: string }>("SELECT * FROM looks3 WHERE profile_id=? ORDER BY id", pid).filter((x) => KINDS3[x.kind]);
const feels = (p: any) => { const t = `${p.niche} ${p.offers} ${p.name}`.toLowerCase(); return Object.keys(FEEL).filter((k) => FEEL[k].test(t)); };
/** The looks that suit this business best and that no other business has. Only when all are taken does one come twice. */
export function fitting(p: any, n: number): string[] {
  const mine = new Set(looks3Of(p.id).map((x) => x.kind)), gone = new Set<string>(JSON.parse(setting(`looks3_gone:${p.id}`, "[]"))), taken = all("SELECT kind FROM looks3 WHERE profile_id!=? AND kind!='day'", p.id).map((x) => x.kind), f = feels(p), out: string[] = [];
  const ways = [...mine].map((k) => KINDS3[k].art), worth = (k: string) => KINDS3[k].for.filter((x) => f.includes(x)).length * 2 - taken.filter((x) => x === k).length * 9 - ways.filter((a) => a.surface === KINDS3[k].art.surface).length - ways.filter((a) => a.light === KINDS3[k].art.light).length * (KINDS3[k].art.light === "day" ? 1 : 4) - ways.filter((a) => a.set === KINDS3[k].art.set).length * (KINDS3[k].art.set === "room" ? 1 : 4);
  while (out.length < n) { const k = Object.keys(KINDS3).filter((x) => x !== "day" && !mine.has(x) && !gone.has(x) && !out.includes(x)).sort((a, b) => worth(b) - worth(a))[0]; if (!k) break; out.push(k); ways.push(KINDS3[k].art); }
  return out;
}
const put = (pid: number, kind: string) => insert("looks3", { profile_id: pid, kind });
export const START3 = 4;
/** Every business starts with the plain daylight and four looks of its own. */
export function startLooks3(pid: number) { if (!looks3Of(pid).length) { const p = one("SELECT * FROM profiles WHERE id=?", pid); put(pid, "day"); for (const k of fitting(p, START3)) put(pid, k); } return looks3Of(pid); }
export function moreLooks3(p: any): number[] { const list = fitting(p, 2); if (!list.length) throw new Error("You have every 3D look there is. Delete one to make room for ideas later."); return list.map((k) => put(p.id, k)); }
export function chosenLook3(reel: any) { const l = startLooks3(reel.profile_id), by = (id: any) => l.find((x) => x.id === Number(id)); return by(reel.look3_id) ?? by(one("SELECT look3_id FROM profiles WHERE id=?", reel.profile_id)?.look3_id) ?? l[0]; }
/** Nothing for the daylight look, so films from before there was a choice are not made again. */
export const artOf = (kind: string): Art | undefined => (kind === "day" ? undefined : KINDS3[kind]?.art);
const clean = async (id: number) => { for (const k of ["mp4", "jpg"] as const) await rm(look3File(id, k), { force: true }); };
export async function dropLook3(pid: number, id: number) {
  const l = looks3Of(pid), x = l.find((y) => y.id === id); if (!x) throw new Error("That look was not found."); if (l.length < 2) throw new Error("This is the only look. Add another one first, then delete it.");
  setSetting(`looks3_gone:${pid}`, JSON.stringify([...new Set([...JSON.parse(setting(`looks3_gone:${pid}`, "[]")), x.kind])]));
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
