import { coreText } from "./core.ts";
import { inLook, plainPieces } from "./posters.ts";
import { withBook } from "./learn.ts";
import { aiOn, draftDay, explain } from "./ai.ts";
import { closeRefs, folderFile, photosFor, readiness } from "./brand.ts";
import { KNOWN_TO, productFor, sayFor, shift, upcoming, type Planned, type Product } from "./days.ts";
import { all, db, insert, one, patch, run } from "./db.ts";
import { askOf, warnings, work } from "./pipeline.ts";

/** Posts are made this many days before they should go out, so there is time to check them. */
const AHEAD = 21;
db.exec(`CREATE TABLE IF NOT EXISTS products (id INTEGER PRIMARY KEY, profile_id INTEGER NOT NULL REFERENCES profiles(id), name TEXT NOT NULL, worry TEXT NOT NULL DEFAULT '', what TEXT NOT NULL DEFAULT '', photo TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS plan (profile_id INTEGER NOT NULL REFERENCES profiles(id), key TEXT NOT NULL, state TEXT NOT NULL DEFAULT '', product_id INTEGER, PRIMARY KEY (profile_id, key));`);
const cols = new Set(all<{ name: string }>("PRAGMA table_info(posts)").map((x) => x.name));
for (const c of ["plan_key", "day_name", "due"]) if (!cols.has(c)) db.exec(`ALTER TABLE posts ADD COLUMN ${c} TEXT NOT NULL DEFAULT ''`);

export const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
export const productsOf = (id: number) => all<Product>("SELECT * FROM products WHERE profile_id=? ORDER BY id", id);

export async function saveProduct(p: any, b: any, id?: number) {
  const s = (v: unknown, n: number) => String(v ?? "").trim().replace(/\s+/g, " ").slice(0, n);
  const o = { name: s(b.name, 60), worry: s(b.worry, 160), what: s(b.what, 220), photo: String(b.photo ?? "") };
  if (!o.name) throw new Error("Write the name of the product or service.");
  if (o.photo && (await folderFile(p, o.photo))?.type !== "photo") throw new Error("That photo is no longer in the folder.");
  if (id) patch("products", id, o); else id = insert("products", { profile_id: p.id, ...o });
  void makeAhead();
  return id;
}
export const removeProduct = (id: number) => { run("UPDATE plan SET product_id=NULL WHERE product_id=?", id); run("DELETE FROM products WHERE id=?", id); };

type Row = { x: Planned; on: boolean; product: Product | null; post: any; need: string };
async function rows(p: any): Promise<Row[]> {
  const list = productsOf(p.id), text = [p.name, p.niche, p.offers, p.audience, ...list.map((q) => `${q.name} ${q.what}`)].join(" . ");
  const saved = new Map(all("SELECT * FROM plan WHERE profile_id=?", p.id).map((r) => [r.key, r]));
  const posts = new Map(all("SELECT id, plan_key, CASE WHEN archived!='' THEN 'dropped' ELSE status END status, render, title FROM posts WHERE profile_id=? AND plan_key!='' ORDER BY id", p.id).map((r) => [r.plan_key, r]));
  const used = new Map<number, number>();
  const out: Row[] = [];
  for (const x of upcoming(p, text, today())) {
    const r = saved.get(x.key), on = !x.day.quiet && (r?.state ? r.state === "on" : x.fits);
    const product = !on || !list.length ? null : list.find((q) => q.id === r?.product_id) ?? productFor(x, list, used);
    if (product) used.set(product.id, (used.get(product.id) ?? 0) + 1);
    const gone = product?.photo && !(await folderFile(p, product.photo));
    const need = !product ? "" : !product.worry || !product.what ? "words" : !product.photo || gone ? "photo" : "";
    out.push({ x, on, product, post: posts.get(x.key) ?? null, need });
  }
  return out;
}

export async function planOf(p: any) {
  const t = today();
  return {
    knownTo: KNOWN_TO, short: shift(t, 365).slice(0, 4) > String(KNOWN_TO),
    items: (await rows(p)).map(({ x, on, product, post, need }) => ({
      key: x.key, name: x.name, from: x.day.from, date: x.date, or: x.or, unsure: !!x.day.unsure, on, quiet: !!x.day.quiet, need, product: product?.id ?? null,
      hook: post && post.status !== "dropped" ? post.title : product ? sayFor(x, p.language, product, "").hook : "", post_on: x.post, make_on: shift(x.post, -AHEAD) < t ? t : shift(x.post, -AHEAD), post: post && { id: post.id, status: post.status, render: post.render },
    })),
  };
}
export function setDay(p: any, key: string, b: any) {
  const old = one("SELECT * FROM plan WHERE profile_id=? AND key=?", p.id, key);
  const state = b.on === undefined ? old?.state ?? "" : b.on ? "on" : "off";
  const product = b.product === undefined ? old?.product_id ?? null : one("SELECT id FROM products WHERE id=? AND profile_id=?", Number(b.product), p.id)?.id ?? null;
  run("INSERT INTO plan (profile_id, key, state, product_id) VALUES (?,?,?,?) ON CONFLICT(profile_id, key) DO UPDATE SET state=excluded.state, product_id=excluded.product_id", p.id, key, state, product);
}
const find = async (p: any, key: string) => { const r = (await rows(p)).find((r) => r.x.key === key); if (r && !r.on) throw new Error("This day is not in your plan."); if (!r?.product) throw new Error("Add a product on the Brand page first."); return r as Row & { product: Product }; };

const making = new Set<string>();
/** One planned day becomes one carousel to check. It needs the finished brand, the product's own words and its real photo. */
export async function makeDay(p: any, key: string) {
  const id = `${p.id}/${key}`;
  if (making.has(id)) return;
  making.add(id);
  try {
    if (!(await readiness(p)).ready) throw new Error("The brand is not finished yet, so this post would come out generic. Complete the Brand page first.");
    const { x, product, need, post } = await find(p, key);
    if (post && post.status !== "dropped") throw new Error("This post is already made.");
    if (need) throw new Error(need === "photo" ? `Add a photo of ${product.name} on the Brand page first.` : `Write what customers ask about ${product.name}, and what you tell them, on the Brand page first.`);
    let d: { slides: string[]; caption: string; photoSlide: number } = { ...sayFor(x, p.language, product, askOf(p)), photoSlide: 2 }, madeBy = "rules", note = "";
    if (aiOn()) {
      try {
        const ai = await draftDay(withBook(p), x.name, x.date, x.moment, product, closeRefs(p.id, `${product.name} ${product.worry} ${x.name}`, 4), coreText(["carousel", "days"]));
        const slides = ai.slides.map((s) => s.trim()).filter(Boolean).slice(0, 7);
        if (slides.length >= 3) { d = { slides, caption: ai.caption, photoSlide: Math.min(Math.max(1, ai.product_slide), slides.length - 1) }; madeBy = "ai"; }
      } catch (e) { note = `Made without Claude: ${explain(e)}`; }
    }
    // The product's photo is always used. A second photo of it is added only when its name says it fits.
    const [mine, other] = p.look === "photo" ? [0, d.photoSlide] : [d.photoSlide, 0];
    const photos: Record<number, string> = { [mine]: product.photo };
    const more = Object.values(await photosFor(p, [product.name, product.name])).find((f) => f !== product.photo);
    if (more) photos[other] = more;
    const warn = [...warnings(p, null, d.slides[0], d.caption, d.slides), x.or || x.day.unsure ? "Some calendars give this festival a day earlier or later. Check the date near you." : "", note].filter(Boolean).join("\n");
    // The photo of the product is always there, so the whole post keeps to the style of real photos.
    const design = inLook(plainPieces(d.slides, p.id, false), d.slides, "photo", false);
    insert("posts", { profile_id: p.id, type: "carousel", theme: "day", look: "photo", design: JSON.stringify(design), title: d.slides[0], caption: d.caption, slides: JSON.stringify(d.slides), photos: JSON.stringify(photos), made_by: madeBy, warn, plan_key: key, day_name: x.name, due: x.post });
    setDay(p, key, { product: product.id });
    void work();
  } finally { making.delete(id); }
}
/** For people who would rather talk: the day becomes the next question. */
export async function askDay(p: any, key: string) {
  const { x, product } = await find(p, key), { hook, talk } = sayFor(x, p.language, product, "");
  if (!one("SELECT 1 FROM questions WHERE profile_id=? AND text=? AND status='open'", p.id, talk)) insert("questions", { profile_id: p.id, theme: "day", text: talk, title: hook.slice(0, 60), source: "day" });
}

let running = false, again = false;
/** Runs at start, every hour and after a change. A day that was made once, even if dropped, is not made again by itself. */
export async function makeAhead() {
  if (running) { again = true; return; }
  running = true;
  try {
    do {
      again = false;
      for (const p of all("SELECT * FROM profiles WHERE archived=''")) {
        if (!productsOf(p.id).length || !(await readiness(p)).ready) continue;
        const limit = shift(today(), AHEAD);
        for (const r of await rows(p)) if (r.on && r.product && !r.need && !r.post && r.x.post <= limit) await makeDay(p, r.x.key).catch((e) => console.error("plan", r.x.key, e));
      }
    } while (again);
  } finally { running = false; }
}
