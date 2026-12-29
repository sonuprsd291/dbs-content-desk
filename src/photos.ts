// What each business should photograph and film itself. The app never uses stock pictures.
import { randomBytes } from "node:crypto";
import { createWriteStream } from "node:fs";
import { rename, rm, stat } from "node:fs/promises";
import type { IncomingMessage } from "node:http";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { folder } from "./brand.ts";
import { all, setSetting, setting } from "./db.ts";
import { mine } from "./folders.ts";
import { probe, sh } from "./media.ts";

export type Shot = { name: string; how: string; kind: "photo" | "clip"; creative?: boolean };
type List = { business: string; items: Shot[] };
const KEY = "photos:", keyOf = (p: any) => KEY + (p.hub_id || `p${p.id}`);
const read = (k: string): List | null => JSON.parse(setting(k, "null"));
export const saveList = (id: string, x: List) => setSetting(KEY + id, JSON.stringify(x));

/** "Lead sheet on laptop 2.jpg" is a second photo of "Lead sheet on laptop". */
const base = (f: string) => path.basename(f, path.extname(f)).replace(/ \d+$/, "").toLowerCase();
export async function photoList(p: any) {
  const x = read(keyOf(p)); if (!x) return null;
  const have = (await folder(p)).items;
  return x.items.map((i) => ({ ...i, files: have.filter((f) => f.type === i.kind && base(f.path) === i.name.toLowerCase()).map((f) => f.path) }));
}
/** Lists of businesses that are not in the app yet. */
export function otherLists(): List[] {
  const here = new Set(all("SELECT * FROM profiles WHERE archived=''").map(keyOf));
  return all<{ k: string }>("SELECT k FROM settings WHERE k LIKE 'photos:%'").filter((x) => !here.has(x.k)).map((x) => read(x.k)!).sort((a, b) => a.business.localeCompare(b.business));
}

const MAX = { photo: 60e6, clip: 1e9 }, ENDS = { photo: [".jpg", ".jpeg", ".png", ".webp", ".heic"], clip: [".mp4", ".mov", ".m4v"] };
/** Saves one photo or clip in the business folder under the name on the list. A file that is already there is never replaced. */
export async function addPhoto(req: IncomingMessage, p: any, name: string, file: string) {
  const shot = read(keyOf(p))?.items.find((x) => x.name === name), ext = path.extname(file).toLowerCase();
  if (!shot) throw new Error("This one is not on the list any more. Refresh the page.");
  if (!p.folder) throw new Error("Choose your photo folder first.");
  const clip = shot.kind === "clip", most = MAX[shot.kind];
  if (!ENDS[shot.kind].includes(ext)) throw new Error(clip ? "Choose a video." : "Choose a photo.");
  if (!mine(path.join(p.folder, "x"))) throw new Error("A test copy never writes in your own folders.");
  const tmp = path.join(p.folder, `.adding-${randomBytes(6).toString("hex")}`), raw = tmp + ext, jpg = tmp + ".jpg";
  let size = 0;
  try {
    await pipeline(req, async function* (src) { for await (const c of src) { size += c.length; if (size > most) throw new Error(clip ? "This clip is over 1 GB. Make it shorter." : "This photo is over 60 MB."); yield c; } }, createWriteStream(raw));
    // Reading its size proves that it is a real picture.
    if (clip) { const m = await probe(raw).catch(() => null); if (!m?.video || !(m.duration >= 0.5)) throw new Error("We could not open this clip. Try another one."); }
    else if (!/pixelWidth: \d/.test(await sh("sips", ["-g", "pixelWidth", raw]).catch(() => ""))) throw new Error("We could not open this photo. Try another one.");
    // iPhone photos in HEIC are saved as JPG, because videos cannot use HEIC.
    if (ext === ".heic") await sh("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "90", raw, "--out", jpg]);
    const end = ext === ".heic" || ext === ".jpeg" ? ".jpg" : ext;
    let to = path.join(p.folder, name + end); for (let i = 2; await stat(to).catch(() => null); i++) to = path.join(p.folder, `${name} ${i}${end}`);
    await rename(ext === ".heic" ? jpg : raw, to);
    await folder(p, true);
    return { file: path.basename(to) };
  } finally { await rm(raw, { force: true }); await rm(jpg, { force: true }); }
}
