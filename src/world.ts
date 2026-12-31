// What the 3D characters of every brand are made of. There is one style, the toy studio, and every brand uses it.
import { all, db, one, patch, run } from "./db.ts";

export type World = { id: string; kind: number };
export const TOY: World = { id: "toy", kind: 0 };
if (!all("PRAGMA table_info(profiles)").some((x) => x.name === "world")) db.exec("ALTER TABLE profiles ADD COLUMN world TEXT NOT NULL DEFAULT ''");
const parse = (t: any) => { try { return JSON.parse(t || "null"); } catch { return null; } };
const isToy = (w: any) => !w || ((w.id ?? "toy") === "toy" && !Number(w.kind ?? 0));
/** The toy people that are there already. A brand without people of its own gets the same ones. */
export function sharedPeople(not = 0): any { for (const x of all("SELECT id, characters, world FROM profiles WHERE characters!='' AND id!=? ORDER BY id", not)) { const c = parse(x.characters); if (c?.people?.length && isToy(parse(x.world)) && isToy({ id: c.world, kind: c.kind })) return c; } return null; }
/** Brands from the time of other styles come over to the toy studio. Without toy people to share, they keep their own names and faces. */
export function toToys(): number {
  let n = 0;
  for (const x of all("SELECT id, characters, world FROM profiles")) {
    const w = parse(x.world), c = parse(x.characters); if (isToy(w) && isToy(c && { id: c.world, kind: c.kind })) continue;
    const s = c?.people?.length ? sharedPeople(x.id) ?? { ...c, finish: "soft" } : null; patch("profiles", x.id, { world: JSON.stringify(TOY), ...(s ? { characters: JSON.stringify({ ...s, world: "toy", kind: 0, off: c.off, at: new Date().toISOString() }) } : {}) }); n++;
  }
  run("DELETE FROM settings WHERE k LIKE 'noworld:%'"); return n;
}
if (one("SELECT name FROM sqlite_master WHERE type='table' AND name='settings'") && all("PRAGMA table_info(profiles)").some((x) => x.name === "characters")) toToys();
