// Finds the right photo or clip of a business for each slide. What is in a picture is read on this Mac, and only its words are kept; no photo is sent anywhere.
import path from "node:path";
import { folder, thumb } from "./brand.ts";
import { all, db, run } from "./db.ts";
import { kit } from "./media.ts";

db.exec("CREATE TABLE IF NOT EXISTS seen (k TEXT PRIMARY KEY, labels TEXT NOT NULL)");
const SMALL = new Set("the and for with from your you this that they them have has are was not but out our his her its who how why what when where being same front back close view shot photo photos picture clip clips video image business".split(" "));
const stem = (w: string) => (w.length > 4 ? w.replace(/(ing|ers|er|es|s)$/, "") : w.replace(/s$/, ""));
export const wordsIn = (t: string) => new Set(t.toLowerCase().split(/[^\p{L}\p{M}]+/u).filter((w) => w.length > 2 && !SMALL.has(w)).map(stem));
/** The words of a file name that say something. Names given by a phone or by WhatsApp say nothing. */
export const nameWords = (f: string) => wordsIn(f.replace(/\.[a-z0-9]+$/i, "").replace(/whatsapp (image|video|photo)[^/]*/gi, " ").replace(/\b(img|dsc|pxl|vid|mvi|dji|gopr|screenshot|screen shot|untitled|final|copy)\b/gi, " ").replace(/[/_\-\d]+/g, " "));
/** A logo, a screenshot or a code is not a photo of the business. */
const NOT = /(^|[^a-z])(logo|icon|favicon|screenshot|screen shot|qr|watermark|banner)([^a-z]|$)/i;
/** Looks at new files, a part of a very full folder at a time. */
export async function look(p: any, most = 240) {
  const items = (await folder(p)).items.filter((x) => !NOT.test(path.basename(x.path))), have = new Map(all<{ k: string; labels: string }>("SELECT * FROM seen").map((x) => [x.k, x.labels])), keyOf = (x: { path: string; at: number }) => `${p.folder}/${x.path}|${x.at}`;
  const fresh = items.filter((x) => !have.has(keyOf(x))).slice(0, most);
  for (let i = 0; i < fresh.length; i += 24) {
    const part = fresh.slice(i, i + 24), small = await Promise.all(part.map((x) => thumb(p, x.path).catch(() => null))), ok = part.map((x, j) => ({ x, f: small[j] })).filter((y) => y.f);
    const got: string[][] = ok.length ? JSON.parse(await kit("labels", ...ok.map((y) => y.f!)).catch(() => "{}")).labels ?? [] : [];
    for (const x of part) { const l = (got[ok.findIndex((y) => y.x === x)] ?? []).join(" ").replace(/_/g, " "); run("INSERT OR REPLACE INTO seen (k, labels) VALUES (?,?)", keyOf(x), l); have.set(keyOf(x), l); }
  }
  return items.map((x) => ({ ...x, labels: have.get(keyOf(x)) ?? "" }));
}
/** One file for each slide where one really fits; a wrong photo is worse than none. see: what it should show. used: files of the last posts, taken only when nothing else fits. */
export function choose(items: { path: string; type: string; labels: string }[], slides: string[], see: string[], used: Set<string>, tall: boolean) {
  const out: Record<number, string> = {}, taken = new Set<string>(), list = items.map((x) => ({ x, n: nameWords(x.path), l: wordsIn(x.labels) }));
  const all = slides.flatMap((t, i) => { const want = wordsIn(see[i] ?? ""), say = new Set([...want, ...nameWords(t)]); return list.map(({ x, n, l }) => { const hit = [...n].filter((w) => say.has(w)).length * 3 + [...l].filter((w) => want.has(w)).length * 2; return { i, x, hit, score: hit - (used.has(x.path) ? 1.5 : 0) + (x.type === "clip" && tall ? 0.5 : 0) }; }); }).filter((y) => y.hit > 0).sort((a, b) => b.score - a.score);
  for (const y of all) if (!out[y.i] && !taken.has(y.x.path)) { out[y.i] = y.x.path; taken.add(y.x.path); }
  return out;
}
export async function mediaFor(p: any, type: string, slides: string[], see: string[]) {
  if (!p.folder) return {}; const items = (await look(p)).filter((x) => x.type === "photo" || type !== "picture");
  const used = new Set(all<{ photos: string }>("SELECT photos FROM posts WHERE profile_id=? ORDER BY id DESC LIMIT 8", p.id).flatMap((x) => Object.values(JSON.parse(x.photos)) as string[]));
  return choose(items, slides, see, used, type === "story");
}
