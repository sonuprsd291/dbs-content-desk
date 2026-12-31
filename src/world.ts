// The world of a brand: what everything in its videos is made of. Characters, sets, movement, letters, cuts and tune all follow it.
import { existsSync } from "node:fs";
import path from "node:path";
import { all, db, one, patch, ROOT, setSetting } from "./db.ts";

export type World = { id: string; kind: number };
type Card = { name: string; line: string; idea: string; kinds: [string, string, string]; /** Its own idea, where a variation is a look of its own. */ also?: [string, string, string] };
/** Every world, in plain words for the screen. "idea" tells Claude what the scenes look like. */
export const WORLDS: Record<string, Card> = {
  toy: { name: "Toy studio", line: "Round 3D toys in a bright studio", idea: "Round, shining 3D toys in a bright studio. White cards with colour icons that pop and bounce.", kinds: ["Soft toys", "Vinyl", "Clay"], also: ["", "Shining vinyl figures and stickers that are slapped on, bold letters, hard shadows. Everything lands with a smack.", "Figures, cards and letters pressed from soft clay. Things squash, stretch and roll."] },
  studio: { name: "Modern studio", line: "Lifelike 3D people in a clean, modern studio", idea: "Lifelike 3D people with natural proportions in a clean, bright studio in the brand's colour. White tiles that fit together, large calm letters. Things glide in and settle, nothing wobbles.", kinds: ["Bright studio", "Daylight", "Evening"], also: ["", "Lifelike 3D people in a warm, airy room with sunlight from a window. White tiles, large calm letters, soft shadows. Things glide in and settle.", "Lifelike 3D people in a dark studio with lamps and glowing colour. Bright tiles, large letters, deep shadows. Things glide in and settle."] },
  fold: { name: "Paper", line: "Everything is folded and cut from paper", idea: "Everything is folded and cut from paper and card: paper people, paper streets, notes with a folded corner, ribbons. Things unfold, flip and slide.", kinds: ["Carton", "Cut paper", "Origami"] },
  grown: { name: "Garden", line: "Everything grows: leaves, fruit and seeds", idea: "Everything grows: people of flowers, fruit and seeds, a stem that joins the points, leaves for cards. Things sprout and sway.", kinds: ["Flowers", "Fruit", "Seeds"] },
  stitch: { name: "Cloth", line: "Everything is sewn from cloth and thread", idea: "Everything is sewn: cloth dolls, stitched patches, buttons, a washing line with pegs. Things swing and settle softly.", kinds: ["Rag dolls", "Cushions", "Knitted"] },
  wood: { name: "Wooden toys", line: "Turned and painted wood, like old Indian toys", idea: "Turned and painted wooden toys on shelves, blocks and bright lacquer bands. Things drop, knock and rock.", kinds: ["Round", "Slim", "Blocks"] },
  glass: { name: "Glass and gold", line: "Glass, gold and soft light", idea: "Glass figures with gold, dark velvet and soft light. Fine serif letters, thin gold lines, slim panels. Things glide and glow, nothing bounces.", kinds: ["Bottles", "Porcelain", "Gold wire"] },
  parts: { name: "Machines", line: "Built from screens, keys and circuits", idea: "Small machines of screens, keys and circuits. Windows, typed letters with a cursor, lists like a screen. Things move in exact steps.", kinds: ["Screens", "Pixel bots", "Retro machines"] },
};
/** What the scenes of a world look like, for Claude and for the style screen. */
export const ideaIn = (id: string, kind = 0) => WORLDS[id].also?.[kind] || WORLDS[id].idea;
const ok = (x: any): World | null => (x && typeof x.id === "string" && WORLDS[x.id] ? { id: x.id, kind: Math.min(2, Math.max(0, Math.round(Number(x.kind) || 0))) } : null);

if (!all("PRAGMA table_info(profiles)").some((x) => x.name === "world")) db.exec("ALTER TABLE profiles ADD COLUMN world TEXT NOT NULL DEFAULT ''");

/** Which worlds suit a trade, the best first. The first line that fits wins when two fit equally well. */
const TRADES: [RegExp, string][] = [
  [/perfum|attar|ittar|fragranc|cologne/gi, "glass0 grown0 glass2"],
  [/jewel|diamond|\bgold\b|\bwatch(es)?\b|luxury|bridal/gi, "glass2 glass1 wood0"],
  [/hotel|resort|salon|\bspa\b|parlou?r|make ?up|dermat/gi, "glass1 grown0 glass0"],
  [/carton|packag|packing|corrugat|\bbox(es)?\b|print(ing|er|ers|s)?\b|\bpaper/gi, "fold0 fold2 fold1"],
  [/station(e|a)ry|courier|deliver|logistic|shipping|travel|\btrips?\b|ticket|\btours?\b/gi, "fold1 fold2 toy1"],
  [/\bbooks?\b|publish|\bevents?\b|account(s|ant|ing)|\btax|\bgst\b|financ|\bloans?\b|insur|legal|\blaw(yer)?s?\b|consult/gi, "studio1 fold2 fold1"],
  [/ayurved|herbal|natural|organic|skin ?care|\bsoaps?\b|beauty|cosmetic|\bhair\b|wellness|\byoga\b/gi, "grown0 grown2 stitch0"],
  [/fruit|juice|vegetable|dairy|\bmilk\b|\bfoods?\b|restaurant|caf[eé]|kitchen|\bcook|\bbak(e|ery|ing)|tiffin|snack|pickle/gi, "grown1 wood0 stitch1"],
  [/\bfarm|\bseeds?\b|\bgrains?\b|\btea\b|coffee|\bplants?\b|plant-based|nurser(y|ies)|garden|biodegrad|compost|\beco\b/gi, "grown2 grown1 fold0"],
  [/doctor|clinic|hospital|\bdent(al|ist)|medic|pharma|physio/gi, "studio1 stitch1 fold2"],
  [/cloth|fashion|boutique|tailor|\bsar(ee|i)s?\b|kurt[ai]|garment|textile|fabric|embroider|hand ?made|handicraft/gi, "stitch0 stitch2 wood0"],
  [/\bbab(y|ies)\b|\bkids?\b|\btoys?\b|mattress|pillow|curtain|home decor|\bpets?\b/gi, "stitch1 stitch2 wood1"],
  [/\bwool|\bknit|winter wear|\byarn|carpet|\brugs?\b/gi, "stitch2 stitch0"],
  [/school|coaching|tuition|teach|\bcourses?\b|academy|college|education/gi, "studio1 wood0 fold2"],
  [/furniture|carpent|interior|\bbuild(er|ers|ing)\b|construct|real estate|property|architect|hardware|cement|\btiles?\b/gi, "studio2 wood2 fold2"],
  [/\bngos?\b|charit|foundation|\btrust\b|donat|social work|empower|welfare|volunteer/gi, "studio1 stitch0 wood0"],
  [/spice|masala|\bsweets?\b|mithai|heritage|temple|\bpooja|\bpuja|incense|agarbatti/gi, "wood0 wood1 grown2"],
  [/laptop|computer|\bmobiles?\b|electronic|gadget/gi, "parts0 parts2 parts1"],
  [/software|\bapps?\b|\bsaas\b|web ?site|hosting|\bcloud\b|cyber|\bit services\b/gi, "parts1 parts0 parts2"],
  [/repair|service cent(er|re)|solar|electric|machine|motor|\bcars?\b|\bbikes?\b|garage|industrial|engineer|factory/gi, "parts2 parts1 parts0"],
  [/\bgym\b|fitness|\bsports?\b|workout/gi, "parts2 wood2 toy1"],
  [/marketing|agency|creator|influencer|\bvideos?\b|branding/gi, "toy0 toy1 toy2 fold1 stitch0"],
];
/** The file that builds the people, the places and the light of a world. */
export const builderOf = (w: World) => (w.id === "toy" ? ["toy", "vinyl", "clay"][w.kind] : w.id);
/** Taken out of the choice: they made a brand look cheaper than it is. A brand that already uses one keeps it, so its old videos can still be made. In their place stands what suits the same trades. */
const RETIRED: Record<string, string> = { grown: "fold1 stitch0", wood: "toy2 stitch0", glass: "studio2 fold2", parts: "studio0 toy1" };
/** A brand only gets a world that is on offer and whose people can really be built. */
export const ready = (w: World) => !RETIRED[w.id] && existsSync(path.join(ROOT, "characters", "worlds", `${builderOf(w)}.py`));
const read = (s: string): World => ({ id: s.slice(0, -1), kind: Number(s.slice(-1)) }), key = (w: World) => `${w.id}${w.kind}`, ALL = Object.keys(WORLDS).flatMap((id) => [0, 1, 2].map((k) => `${id}${k}`));
/** How a world feels, so the screen can say why it fits. */
const FEEL: Record<string, string> = { toy: "Friendly and clear, good for explaining a service", studio: "Modern and trustworthy", fold: "Light and handmade, good for things that are planned, packed or sent", grown: "Fresh and natural", stitch: "Soft and caring", wood: "Warm, traditional and trusted", glass: "Fine and precious", parts: "Technical and exact" };
const hits = (t: string | undefined, r: RegExp) => String(t ?? "").match(r)?.length ?? 0;
/** The trades a brand belongs to, the clearest first. */
const tradesOf = (p: any) => TRADES.map(([r, w], i) => ({ r, w: [...new Set(w.split(" ").flatMap((x) => (RETIRED[x.slice(0, -1)] ?? x).split(" ")))], i, n: Math.min(1, hits(p.name, r)) * 5 + Math.min(2, hits(p.niche, r)) * 3 + Math.min(4, hits(p.offers, r)) })).filter((x) => x.n).sort((a, b) => b.n - a.n || a.i - b.i);
/** The worlds that suit this business, the best first, each with the word in its description that says so. */
export function suited(p: any): { id: string; kind: number; why: string }[] {
  const out: { id: string; kind: number; why: string }[] = [];
  for (const t of tradesOf(p).slice(0, 2)) for (const x of t.w.map(read)) { if (out.some((y) => y.id === x.id) || !ready(x) || out.length > 2) continue; const word = (`${p.niche ?? ""} ${p.offers ?? ""} ${p.name ?? ""}`.match(t.r)?.[0] ?? "").toLowerCase(); out.push({ ...x, why: `${FEEL[x.id]}. Suits ${word || "your trade"}.` }); }
  return out;
}
/** The best free world for this brand: one that suits what it sells, and that no other brand has. */
export function pickWorld(p: { id?: number; name?: string; niche?: string; offers?: string }, others: World[], can = ready): World {
  const fits = tradesOf(p);
  const taken = new Set(others.map(key)), worlds = new Set(others.map((x) => x.id)), good = (l: string[]) => l.filter((x) => can(read(x))), wanted = good(fits.slice(0, 2).flatMap((x) => x.w)), n = Number(p.id) || 1, rest = good(ALL.map((_, i) => ALL[(i * 5 + n * 7) % ALL.length]));
  const best = good(fits[0]?.w ?? []).find((x) => !worlds.has(read(x).id)) ?? wanted.find((x) => !taken.has(x)) ?? rest.find((x) => !worlds.has(read(x).id)) ?? rest.find((x) => !taken.has(x)) ?? wanted[0] ?? rest[0];
  return read(best);
}
const own = (p: any): World | null => {
  try { const w = ok(JSON.parse(p.world || "null")); if (w) return w; } catch {}
  // A cast from before the worlds were there lives in the toy studio.
  try { const c = JSON.parse(p.characters || "null"); if (c?.people?.length) return ok({ id: c.world ?? "toy", kind: c.kind }) ?? { id: "toy", kind: 0 }; } catch {}
  return null;
};
/** Styles the owner took out for this one brand. Other brands keep them. */
export function hiddenOf(id: number): string[] { try { const x = JSON.parse(String(one("SELECT v FROM settings WHERE k=?", `noworld:${id}`)?.v ?? "[]")); return Array.isArray(x) ? x.filter((k) => Object.hasOwn(WORLDS, k)) : []; } catch { return []; } }
export function hideWorld(id: number, world: string, back = false) {
  if (!Object.hasOwn(WORLDS, world)) throw new Error("That style was not found.");
  const now = hiddenOf(id).filter((x) => x !== world);
  if (!back && worldOf({ id }).id === world) throw new Error("This brand uses that style now. Choose another one first, then remove it.");
  setSetting(`noworld:${id}`, JSON.stringify(back ? now : [...now, world]));
}
const rowOf = (id: number) => one("SELECT * FROM profiles WHERE id=?", id);
const othersOf = (id: number) => all("SELECT * FROM profiles WHERE id!=?", id).map((x) => ({ name: String(x.name), world: own(x) })).filter((x) => x.world !== null) as { name: string; world: World }[];
/** The world of a brand. Until something is made in it, it is a proposal that follows what is known about the brand. */
export function worldOf(p: any): World { const row = rowOf(Number(p?.id)) ?? p ?? {}; const gone = hiddenOf(Number(row.id)); return own(row) ?? pickWorld(row, othersOf(Number(row.id)).map((x) => x.world), (w) => ready(w) && !gone.includes(w.id)); }
export function saveWorld(id: number, w: any): World { const x = ok(w); if (!x) throw new Error("That world was not found."); patch("profiles", id, { world: JSON.stringify(x) }); return x; }
/** Called before the first character or video is made, so the world never changes by itself afterwards. */
export function keepWorld(p: any): World { const w = worldOf(p), row = rowOf(Number(p.id)); return row && !row.world ? saveWorld(Number(p.id), w) : w; }
/** For the picker: every world, which one is on, and which brand already uses it. */
export function worldsForScreen(p: any) {
  const now = worldOf(p), gone = hiddenOf(Number(p.id)), used = othersOf(Number(p.id)), fit = suited(rowOf(Number(p.id)) ?? p), place = (id: string) => { const i = fit.findIndex((x) => x.id === id); return i < 0 ? 9 : i; };
  return Object.entries(WORLDS).map(([id, w]) => ({ id, name: w.name, line: w.line, on: id === now.id, why: fit.find((x) => x.id === id)?.why ?? "", best: place(id) === 0, start: fit.find((x) => x.id === id)?.kind ?? 0, kinds: w.kinds.map((name, kind) => ({ kind, name, on: id === now.id && kind === now.kind, by: used.find((x) => x.world.id === id && x.world.kind === kind)?.name ?? "" })).filter((k) => k.on || ready({ id, kind: k.kind })) })).filter((w) => w.kinds.length && (w.on || !gone.includes(w.id))).sort((a, b) => place(a.id) - place(b.id));
}
/** The styles that were taken out for this brand, to bring one back. */
export const worldsGone = (p: any) => hiddenOf(Number(p.id)).filter((id) => ready({ id, kind: 0 })).map((id) => ({ id, name: WORLDS[id].name }));
