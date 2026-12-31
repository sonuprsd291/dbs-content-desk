// The characters of a brand: its own people or living things, in its own material, kept the same in every video.
import type { Art } from "./looks3.ts";
import { existsSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { about, aiOn, ask } from "./ai.ts";
import { DATA, all, db, one, patch } from "./db.ts";
import { contrast, darkOf, mix, type Brand } from "./design.ts";
import { PLACES, type Place } from "./people.ts";
import { WORLDS, ideaIn, keepWorld, saveWorld, worldOf, worldsForScreen, type World } from "./world.ts";

const e = <T extends string>(...x: [T, ...T[]]) => z.enum(x);
export const FINISH = { soft: "Soft skin and woven cloth", clay: "Hand-pressed clay", toy: "Shiny toy", felt: "Felt and wool", wood: "Painted wood" } as const;
export const EYES = { gloss: "tall shining eyes", dots: "small dot eyes", white: "round white eyes", button: "button eyes" } as const;
const NOSES = ["ball", "small", "long", "none"] as const, HAIR = ["crop", "side", "slick", "spark", "curly", "bald", "cap", "turban", "bun", "plait", "long", "wrap"] as const, WEAR = ["tee", "shirt", "hoodie", "apron", "jacket", "coat", "kurta", "drape"] as const;
export const BODIES = ["drop", "keycap", "pot", "bottle", "bar", "box", "bulb", "leaf", "cup"] as const;
export const GOODS = ["bottles", "soap", "laptops", "perfume", "food", "books", "plants", "screens", "tools", "boxes"] as const;
const EXTRA = ["pencil", "bindi", "earrings", "headphones", "scarf", "lanyard"] as const;
/** What someone is there for in a story. The order is the order of the cast. */
export const PARTS = { brand: "Speaks for the business", owner: "The main person of the stories", trouble: "Causes the trouble", customer: "Buys from the business", helper: "Helps the story along" } as const;
export type Part = keyof typeof PARTS;
/** How many people a full cast has. */
export const FULL = 8;
const Person = z.object({ name: z.string(), role: z.string(), part: e("brand", "owner", "trouble", "customer", "helper"), plays: z.array(z.string()), woman: z.boolean(), place: e("shop", "office", "home", "street", "workshop"), wall: z.string(), body: e("person", ...BODIES), skin: z.string(), hair: e(...HAIR), hairColor: z.string(), hatColor: z.string(), beard: e("none", "moustache", "beard", "both"), glasses: e("none", "round", "square"), wide: z.number(), tall: z.number(), square: z.number(), wear: e(...WEAR), top: z.string(), top2: z.string(), low: z.string(), extra: z.array(e(...EXTRA)) });
const CastOut = z.object({ idea: z.string(), finish: e("soft", "clay", "toy", "felt", "wood"), eyes: e("gloss", "dots", "white", "button"), nose: e(...NOSES), goods: e(...GOODS), wood: z.string(), wood2: z.string(), people: z.array(Person) });
export type Member = z.infer<typeof Person> & { /** What this one does in the story, when the script says so. */ job?: string };
export type Cast = z.infer<typeof CastOut> & { /** The world it lives in, and which of its cuts. */ world: string; kind: number; by?: string; at?: string; off?: boolean; /** How the chosen 3D look films them. Never saved with the cast. */ art?: Art };

if (!all("PRAGMA table_info(profiles)").some((x) => x.name === "characters")) db.exec("ALTER TABLE profiles ADD COLUMN characters TEXT NOT NULL DEFAULT ''");
if (!all("PRAGMA table_info(profiles)").some((x) => x.name === "face")) db.exec("ALTER TABLE profiles ADD COLUMN face TEXT NOT NULL DEFAULT ''");
/** The real person who wants to be in the stories. Asked for when a brand is set up. */
export const faceOfBrand = (id: number): { name: string; woman: boolean } | null => { try { const x = JSON.parse(one("SELECT face FROM profiles WHERE id=?", id)?.face || "null"); return x?.name ? { name: String(x.name).slice(0, 24), woman: !!x.woman } : null; } catch { return null; } };
export const saveFace = (id: number, x: any) => { const name = String(x?.name ?? "").trim().slice(0, 24); patch("profiles", id, { face: name ? JSON.stringify({ name, woman: !!x.woman }) : "" }); };
/** The first character is that person: never an object, with the right name, and hair that fits. */
export function withFace(c: Cast, face: { name: string; woman: boolean } | null, job = ""): Cast {
  if (!face || !c.people[0]) return c; const out = structuredClone(c), m = out.people[0], hers = ["bun", "plait", "long", "wrap"], object = m.body !== "person";
  Object.assign(m, { name: face.name, woman: face.woman, body: "person", role: "You, who puts it right" }, object ? { skin: "#B87444", hairColor: "#1B1512", top: m.skin, top2: "#FFFFFF", low: "#33415F" } : {});
  if (face.woman) { m.beard = "none"; if (!hers.includes(m.hair)) m.hair = "long"; } else if (hers.includes(m.hair)) m.hair = "side";
  m.plays = [...new Set([...m.plays, "we", "us", "team"])]; if (job) out.people[0] = dress(m, job, m.woman);
  // Nobody else looks the same.
  const first = out.people[0], twin = (x: Member) => x.woman === first.woman && x.hair === first.hair && x.wear === first.wear, taken = new Set(out.people.map((x) => x.hair)), own: Member["hair"][] = first.woman ? ["bun", "plait", "wrap", "curly"] : ["crop", "curly", "slick", "bald", "side"];
  for (const x of out.people.slice(1)) if (twin(x)) { const h = own.find((k) => !taken.has(k)) ?? own.find((k) => k !== first.hair)!; x.hair = h; taken.add(h); if (first.glasses !== "none") x.glasses = "none"; }
  return out;
}
const HEX = /^#[0-9a-f]{6}$/i, colour = (v: unknown, d: string) => (HEX.test(String(v)) ? String(v) : d), num = (v: unknown, a: number, b: number, d: number) => (Number.isFinite(Number(v)) ? Math.min(b, Math.max(a, Number(v))) : d);
/** A cast from before the parts had names tells it by what everyone plays. */
const partOf = (m: any, i: number): Part => { if (Object.hasOwn(PARTS, m.part ?? "")) return m.part; const k: string[] = Array.isArray(m.plays) ? m.plays : []; return i === 0 ? "brand" : k.some((x) => TROUBLE.includes(x)) ? "trouble" : k.includes("owner") ? "owner" : k.some((x) => ["customer", "buyer", "client"].includes(x)) ? "customer" : "helper"; };
/** Those who cause the trouble never play a stranger, or a customer would look like the bad agency. */
const TROUBLE = ["agency", "competitor", "seller", "salesman"];
/** Whatever comes in, only values that can be drawn come out. */
export function fixCast(x: any): Cast {
  const pick = (v: any, of: readonly string[]) => (of.includes(v) ? v : of[0]), text = (v: any, n: number) => String(v ?? "").trim().slice(0, n);
  return { idea: text(x.idea, 240), world: WORLDS[x.world] ? x.world : "toy", kind: Math.round(num(x.kind, 0, 2, 0)), finish: pick(x.finish, Object.keys(FINISH)), eyes: pick(x.eyes, Object.keys(EYES)), nose: pick(x.nose, NOSES), goods: pick(x.goods, ["boxes", ...GOODS]), wood: colour(x.wood, "#C98B4E"), wood2: colour(x.wood2, "#A8683A"), by: x.by, at: x.at, ...(x.off ? { off: true } : {}),
    people: (Array.isArray(x.people) ? x.people : []).slice(0, FULL).map((m: any, i: number) => ({ name: text(m.name, 24) || "Someone", role: text(m.role, 80), part: partOf(m, i), plays: (Array.isArray(m.plays) ? m.plays : []).map((k: any) => text(k, 24).toLowerCase()).filter(Boolean).slice(0, 12), woman: !!m.woman, place: pick(m.place, PLACES), wall: colour(m.wall, "#8FB0FF"), body: pick(m.body, ["person", ...BODIES]), skin: colour(m.skin, "#B87444"), hair: pick(m.hair, HAIR), hairColor: colour(m.hairColor, "#1B1512"), hatColor: colour(m.hatColor, colour(m.top2, "#003DFB")), beard: m.woman ? "none" : pick(m.beard, ["none", "moustache", "beard", "both"]), glasses: pick(m.glasses, ["none", "round", "square"]), wide: num(m.wide, 0.88, 1.12, 1), tall: num(m.tall, 0.88, 1.12, 1), square: num(m.square, 0, 1, 0), wear: pick(m.wear, WEAR), top: colour(m.top, "#2F6FDB"), top2: colour(m.top2, "#F6F4EE"), low: colour(m.low, "#33415F"), extra: [...new Set<any>((Array.isArray(m.extra) ? m.extra : []).filter((k: any) => (EXTRA as readonly string[]).includes(k) || (m.job && ["camera", "steth"].includes(k))))], ...(Object.hasOwn(JOBS, m.job ?? "") ? { job: String(m.job) } : {}) })) };
}
export const castOfBrand = (p: any): Cast | null => { const t = p?.characters ?? one("SELECT characters FROM profiles WHERE id=?", p?.id)?.characters; if (!t) return null; try { const c = fixCast(JSON.parse(t)); if (!c.people.length) return null; const w = p?.id ? worldOf(p) : null; return w ? { ...c, world: w.id, kind: w.kind } : c; } catch { return null; } };
export const styleOf = (c: Cast) => ({ finish: c.finish, eyes: c.eyes, nose: c.nose });
/** What the 3D maker needs to know of one of them. A dark mascot gets light eyes, brows and lips. */
export const lookFor = (m: Member) => (m.body !== "person" ? { body: m.body, skin: m.skin, top2: m.top2, shoe: m.low, woman: m.woman ? 1 : 0, ...(contrast(m.skin, "#17120F") < 3.4 ? { eyes: "white", eye: "#17120F", brow: "#FFF1DC", lip: "#FFF1DC" } : { eye: m.hairColor }) } : { skin: m.skin, hair: m.hair, hairColor: m.hairColor, hatColor: m.hatColor, brow: m.hairColor, beard: m.beard, glasses: m.glasses, head: [m.wide, m.tall, m.square], wear: m.wear, top: m.top, top2: m.top2, low: m.low, extra: m.extra, woman: m.woman ? 1 : 0 });

// ---------- no two brands alike ----------
const style = (c: Cast) => `${c.world}${c.kind} ${c.finish} ${c.eyes} ${c.nose}`, lead = (c: Cast) => { const m = c.people[0]; return !m ? "" : m.body !== "person" ? m.body : `${m.hair} ${m.wear}`; };
/** Changes what another brand already has: first the eyes and nose, then the material, and last who leads. */
export function unlike(c: Cast, others: Cast[]): Cast {
  const out = structuredClone(c), used = new Set(others.map(style)), leads = new Set(others.map(lead));
  if (used.has(style(out))) { const f = [out.finish, ...Object.keys(FINISH).filter((x) => x !== out.finish)], free = f.flatMap((finish) => Object.keys(EYES).flatMap((eyes) => NOSES.map((nose) => ({ finish, eyes, nose })))).find((x) => !used.has(style({ ...out, ...x } as Cast))); if (free) Object.assign(out, free); }
  const m = out.people[0]; if (m && leads.has(lead(out))) {
    if (m.body !== "person") m.body = BODIES.find((b) => b === "box" && !leads.has(b)) ?? "person"; // a wrong object is worse than a person of the trade
    if (m.body === "person") for (const wear of [m.wear, ...WEAR]) { const hair = [m.hair, ...HAIR.filter((h) => (["bun", "plait", "long", "wrap"].includes(h) ? m.woman : !m.woman || h === "curly"))].find((h) => !leads.has(`${h} ${wear}`)); if (hair) { m.hair = hair; m.wear = wear; break; } }
  }
  return out;
}
const others = (id: number) => all("SELECT id, characters FROM profiles WHERE characters!='' AND id!=?", id).map(castOfBrand).filter((x) => x !== null);

// ---------- made for this brand ----------
const TRADE: [RegExp, string, string, Place][] = [[/water|juice|drink|beverage/i, "bottles", "drop", "shop"], [/soap|clean|wash|cosmetic|skin/i, "soap", "bar", "shop"], [/laptop|computer|repair|software|app\b/i, "laptops", "keycap", "workshop"], [/perfume|attar|fragrance/i, "perfume", "bottle", "shop"], [/cook|food|restaurant|bak|spice|kitchen/i, "food", "pot", "shop"], [/school|teach|course|coach|book/i, "books", "person", "office"], [/plant|farm|garden|organic/i, "plants", "leaf", "shop"], [/tea|coffee|cafe/i, "food", "cup", "shop"], [/marketing|agency|design|video|creator/i, "screens", "person", "office"], [/furniture|carpent|build|interior|electric|plumb/i, "tools", "person", "workshop"]];
/** A cast without Claude, from the trade, the colours and the number of the brand. */
export function plainCast(p: any, b: Brand, w: World = { id: "toy", kind: 0 }): Cast {
  const n = Number(p.id) || 1, [, goods, body, place] = TRADE.find(([r]) => r.test(`${p.niche} ${p.offers} ${p.name}`)) ?? [/./, "boxes", "person", "shop" as Place], k = <T,>(a: readonly T[], i: number) => a[(n * 7 + i * 3) % a.length], skins = ["#B87444", "#C98556", "#DDAA80", "#8F5A35", "#D29A6C"], dark = darkOf(b), soft = mix(b.main, "#FFFFFF", 0.55);
  const m = (o: Partial<Member>, i: number): any => ({ skin: k(skins, i), hairColor: k(["#1B1512", "#2B1712", "#2A2524"], i), top: b.main, top2: b.accent || "#FFC83D", low: dark, wide: 1, tall: 1, square: k([0, 0.2, 0.5], i), beard: "none", glasses: "none", extra: [], woman: false, part: "helper", wall: soft, body: "person", hatColor: b.accent || "#FFC83D", ...o });
  const said = `${p.niche} ${p.offers} ${p.name}`, sells = /marketing|agency|software|b2b|wholesale|manufactur|supplier|consult|packag|printing/i.test(said), job = tradeOf(p);
  return fullCast(fixCast({ idea: "Made from your trade and colours.", world: w.id, kind: w.kind, finish: k(Object.keys(FINISH), 0), eyes: k(Object.keys(EYES), 1), nose: k(NOSES, 2), goods, wood: k(["#C98B4E", "#E2B27A", "#8A5A38"], 1), wood2: k(["#A8683A", "#B97A45", "#6B4228"], 1), people: [
    m({ name: "The face of the brand", part: "brand", role: "Speaks for the business", plays: ["we", "us", "team", "expert"], body: body as any, hair: k(["spark", "cap", "crop"] as const, 1), wear: k(["hoodie", "tee", "shirt"] as const, 1), place, ...(body !== "person" ? { skin: b.main, top2: dark, low: "#FFFFFF" } : {}) }, 0),
    m({ ...(sells ? {} : dressOf(job)), name: "Owner", part: "owner", role: sells ? "A customer who runs a business" : "Runs the business", plays: sells ? ["owner", "client", "boss"] : ["owner", "boss", "shopkeeper"], hair: "side", beard: "moustache", ...(sells || !job ? { wear: "shirt" as const, top: "#F2B63C", top2: "#FFFFFF" } : {}), place: "shop", wall: mix(b.main, "#FFFFFF", 0.4) }, 1),
    m({ name: "Customer", part: "customer", role: "Buys for the home", plays: ["customer", "buyer", "wife", "mother"], woman: true, hair: k(["plait", "bun", "long"] as const, 2), wear: "kurta", top: "#FF6F61", top2: "#7CE9FF", low: "#FFF3E2", extra: ["scarf", "earrings"], place: "home", wall: "#FFC27A" }, 2),
    m({ name: "The other seller", part: "trouble", role: "Promises much and does little", plays: ["agency", "seller", "competitor", "salesman"], hair: "slick", glasses: "round", wear: "jacket", top: "#4B2E83", top2: "#FF5A3C", low: "#2A184F", place: "office", wall: "#C9B8F2" }, 3)] }), p);
}
/** The trade of a business, as one of the jobs that can be dressed. */
export const tradeOf = (p: any) => { const t = `${p.niche} ${p.offers} ${p.name}`.toLowerCase(); return Object.keys(JOBS).find((k) => k !== "bride" && new RegExp(`(^|[^\\p{L}])(?:${JOBS[k].is.source})(?![\\p{L}])`, "u").test(t)) ?? ""; };
const dressOf = (job: string): Partial<Member> => { const j = JOBS[job]; return j ? { wear: j.wear, top: j.top, top2: j.top2, low: j.low ?? "#33415F", hatColor: j.hat ?? j.top2, glasses: j.glasses ?? "none", extra: (j.extra ?? []) as Member["extra"], job } : {}; };
/** Fills a cast with helpers for the stories of this business: two women and two men, one of each dressed for its trade. Whoever is there already stays exactly as they are. */
export function fullCast(c: Cast, p: any): Cast {
  const n = Number(p.id) || 1, out = structuredClone(c), job = tradeOf(p), k = <T,>(a: readonly T[], i: number) => a[(n * 5 + i * 3) % a.length], names = new Set(out.people.map((m) => m.name.toLowerCase())), seen = new Set(out.people.map((m) => `${m.hair} ${m.wear}`));
  const nameOf = (a: string[], i: number) => { const s = (n * 5 + i * 3) % a.length, x = [...a.slice(s), ...a.slice(0, s)].find((y) => !names.has(y.toLowerCase())) ?? a[s]; names.add(x.toLowerCase()); return x; }, W = ["Priya", "Kavita", "Neha", "Farah", "Anjali", "Divya", "Simran", "Lakshmi"], M = ["Arjun", "Imran", "Dev", "Suresh", "Vikram", "Joseph", "Harpreet", "Nikhil"];
  const plans: Partial<Member>[] = [
    { ...(job ? dressOf(job) : { wear: "shirt", top: k(["#3E9B7A", "#E0785A", "#5B7FE8"], 1), top2: "#FFFFFF" }), woman: true, role: job ? "Works here and knows the job" : "Works in the office", plays: ["employee", "staff", "assistant", "receptionist", "manager"], hair: "long", place: "office" },
    { woman: false, role: "A friend who gives advice", plays: ["friend", "brother", "neighbour", "husband"], hair: "curly", wear: "tee", top: k(["#D8486B", "#2FA36B", "#7A5AE0"], 2), top2: "#FFFFFF", place: "street" },
    { woman: true, role: "Older, has seen it all", plays: ["mother-in-law", "aunty", "grandmother", "mother", "teacher"], hair: "bun", hairColor: "#8E8A8C", wear: "drape", top: k(["#4F8A6B", "#8C4A7A", "#2F6F8F"], 3), top2: k(["#F0B93A", "#F6D8C0", "#FFC27A"], 1), glasses: "round", extra: ["earrings"], place: "home" },
    { ...(job ? dressOf(job) : { wear: "jacket", top: "#5D6677", top2: "#2FA36B" }), woman: false, role: job ? "Learns the job" : "Another business owner", plays: ["worker", "helper", "delivery", "caller", "partner"], hair: "crop", beard: "beard", place: "shop" }];
  for (const [i, x] of plans.entries()) {
    if (out.people.length >= FULL) break; const hairs: Member["hair"][] = x.woman ? ["long", "bun", "plait", "wrap"] : ["crop", "curly", "side", "bald", "cap", "slick"], own = x.hair!, hair = [own, ...hairs.filter((h) => h !== own)].find((h) => !seen.has(`${h} ${x.wear}`)) ?? own; seen.add(`${hair} ${x.wear}`);
    out.people.push({ ...fixCast({ people: [{ part: "helper", skin: k(["#DDAA80", "#8F5A35", "#C98556", "#B87444", "#D29A6C"], i), hairColor: "#1B1512", low: "#33415F", wide: [0.94, 1, 1.06, 0.98][i], tall: [1.03, 1, 0.95, 1.05][i], square: [0, 0.3, 0, 0.6][i], wall: k(["#8FB0FF", "#FFC27A", "#9BD8B4", "#C9B8F2", "#FFB3A0"], i), ...x, hair, name: nameOf(x.woman ? W : M, i) }] }).people[0], extra: x.extra ?? [], ...(x.job ? { job: x.job } : {}) });
  }
  return out;
}
const SYSTEM = `You are the character designer of an animation studio. You make the cast of one brand for short 3D videos in India. Every brand has its own cast and its own material, so a viewer knows the brand before reading its name.
The world says what everything is made of, people too, and it is decided already. Pick people, colours and clothes that belong in that world and look right in its material. In the modern studio people are lifelike, with natural proportions and real hair, skin and clothes, so dress them the way people in this trade really dress. In paper, cloth and the other made worlds a person is still a person here: the world itself turns hair, skin and clothes into paper, cloth, wood, glass, plants or machine parts.
Choose from the lists only. Colours are hex. Think about what this brand sells, who buys it and how it should feel:
- finish, what everything is made of: ${Object.entries(FINISH).map(([k, v]) => `${k} (${v})`).join(", ")}. eyes: ${Object.entries(EYES).map(([k, v]) => `${k} (${v})`).join(", ")}. nose: ${NOSES.join(", ")}.
- goods: the things on the shelves. wood, wood2: a light and a darker colour of the furniture that suits the brand.
- people: 8 characters, planned for the stories this business will tell, both men and women. part says what each is there for: one brand, one owner, one trouble, one or two customers, the rest helpers. owner is the main person of the stories: when the business sells to businesses, a client who runs one; otherwise the one who runs this business or its typical buyer. helpers are people this business really meets: staff, a friend, someone older, a supplier, a neighbour. Staff wear what people of this trade wear.
- The first is the face of the brand. It may be a living object (body) when the product is a clear thing: ${BODIES.join(", ")}; drop is a water drop, bar a soap with foam, keycap a computer key. Otherwise body is person. The others are persons from the customer's world: the typical buyer, someone close to them, and the one who causes the trouble.
- Each person is known by the outline alone: different hair, clothes and head. wide and tall lie between 0.88 and 1.12, square between 0 and 1. Skin tones are Indian and differ. Clothes fit the job; kurta and drape are Indian wear, turban and wrap cover the hair.
- For a living object: skin is the colour of the body, top2 of arms and trim, hairColor of the eyes, low of the shoes. It plays only words for the brand itself, such as we, us, team or the product, never owner or customer.
- The clothes of the first use a brand colour. The wall behind each is light enough to stand out against the hair and different from the clothes.
- name: one simple first name, or what it is. plays: lower case words a script may use for this one, such as owner, customer, wife, agency. role: at most 8 plain words. idea: one short plain sentence on why this cast suits the brand.
Never copy a known character, mascot or brand.`;
/** Before the first character: Claude thinks about how this business should feel and picks one of the free worlds. Without Claude, or when the answer is no use, the trade decides. */
export async function thinkWorld(p: any): Promise<World> {
  const row = one("SELECT * FROM profiles WHERE id=?", p.id); if (!row || row.world || row.characters || !aiOn()) return keepWorld(p);
  const free = worldsForScreen(row).flatMap((w) => w.kinds.filter((k) => !k.by).map((k) => ({ key: `${w.id}${k.kind}`, id: w.id, kind: k.kind, text: `${w.id}${k.kind}: ${w.name}, ${k.name}. ${w.line}.${w.why ? ` ${w.why}` : ""}` })));
  try {
    const r = await ask("cast", p.id, "You choose what the 3D characters and sets of a business are made of. Think about what it sells, who buys it, how much they pay and how they should feel: a clinic is soft and caring, a jeweller fine, a service that needs explaining friendly and clear. Answer with one key from the list. A style that suits any business is a worse answer than one that suits this one, and a style that makes buyers trust it less is wrong.", `${about(row)}\n<styles>\n${free.map((x) => x.text).join("\n")}\n</styles>`, z.object({ key: z.string() }));
    const x = free.find((y) => y.key === r.key); if (x) return saveWorld(p.id, { id: x.id, kind: x.kind });
  } catch {}
  return keepWorld(p);
}
export async function suggestCast(p: any, b: Brand, wish = ""): Promise<Cast> {
  const w = await thinkWorld(p), rest = others(p.id); const face = faceOfBrand(Number(p.id)); if (!aiOn()) return withFace(unlike(plainCast(p, b, w), rest), face, tradeOf(p));
  const have = rest.map((c) => `${WORLDS[c.world].name}, ${c.finish}, ${c.eyes} eyes, ${c.nose} nose, led by ${lead(c)}`), now = castOfBrand(p);
  const c = await ask("cast", p.id, SYSTEM, `${about(p)}\n<colours main="${b.main}" dark="${darkOf(b)}" highlight="${b.accent}"/>\n<world name="${WORLDS[w.id].name}, ${WORLDS[w.id].kinds[w.kind]}">\n${ideaIn(w.id, w.kind)}\n</world>\n<already_used_by_other_brands>\n${have.join("\n") || "none"}\n</already_used_by_other_brands>${face ? `\n<face_of_the_brand>\nThe first character is the real ${face.woman ? "woman" : "man"} behind this business, called ${face.name}. Body person, never an object.\n</face_of_the_brand>` : ""}${now && wish ? `\n<cast_now>\n${JSON.stringify(now)}\n</cast_now>` : ""}${wish ? `\n<wish>\n${wish}\n</wish>\nChange what the wish asks for and keep the rest.` : ""}`, CastOut);
  const out = unlike(fixCast({ ...c, world: w.id, kind: w.kind }), rest); for (const m of out.people) m.wall = strongWall(m.wall); return withFace(fullCast(out, p), face, tradeOf(p));
}
/** A wall that is nearly white looks empty on screen, so it gets more colour. */
export const strongWall = (w: string) => { const v = [1, 3, 5].map((i) => parseInt(w.slice(i, i + 2), 16)), hi = Math.max(...v), lo = Math.min(...v), gap = hi - lo; if (gap >= 95) return w; if (gap < 6) return "#8FB0FF"; const k = 110 / gap, top = Math.min(hi, 250); return "#" + v.map((x) => Math.round(Math.max(0, top - (hi - x) * k)).toString(16).padStart(2, "0")).join("").toUpperCase(); };
export function saveCast(id: number, c: Cast, by: string, at = new Date().toISOString()) { const x = { ...c, by, at }; patch("profiles", id, { characters: JSON.stringify(x) }); return x; }

// ---------- dressed for the job ----------
/** What people of a trade wear, hold and stand in front of. Only what a viewer recognises at once. */
type Job = { is: RegExp; wear: Member["wear"]; top: string; top2: string; low?: string; hair?: Member["hair"]; hat?: string; beard?: Member["beard"]; glasses?: Member["glasses"]; extra?: string[]; tool?: string; set?: string; goods?: Cast["goods"] };
export const JOBS: Record<string, Job> = {
  photographer: { is: /photo ?graphers?|photography|photo studio|videographers?|cameraman|camerawoman/, wear: "tee", top: "#2B303B", top2: "#EDEFF5", low: "#8A6A45", hair: "curly", beard: "none", glasses: "round", extra: ["camera"], tool: "camera", set: "studio" },
  cook: { is: /chefs?|cooks?|bakers?|bakery|cake shop|restaurant|dhaba|caterers?|sweet shop|halwai/, wear: "apron", top: "#F7F4EC", top2: "#D8503A", hair: "cap", hat: "#FFFFFF", tool: "pan", set: "shop", goods: "food" },
  doctor: { is: /doctors?|dentists?|physio(?:therapist)?|clinic|hospital|surgeon/, wear: "coat", top: "#FFFFFF", top2: "#3E9BB3", low: "#33415F", glasses: "round", extra: ["steth"], tool: "report", set: "office" },
  teacher: { is: /teachers?|tutors?|professor|coaching (?:class|classes|centre|center)|tuition|school principal/, wear: "shirt", top: "#4F8A6B", top2: "#F6F4EE", glasses: "square", tool: "book", set: "office", goods: "books" },
  fixer: { is: /mechanics?|plumbers?|electricians?|technicians?|garage|repair (?:shop|centre|center|man)|ac repair|carpenters?/, wear: "tee", top: "#E08A2E", top2: "#23262F", low: "#2F4A7A", hair: "cap", hat: "#2F4A7A", tool: "spanner", set: "workshop", goods: "tools" },
  tailor: { is: /tailors?|boutique|fashion designers?|salon|parlou?r|hair ?dressers?|barbers?|beauticians?|make-?up artists?/, wear: "shirt", top: "#C2577A", top2: "#FFF3E2", tool: "scissors", set: "shop" },
  trainer: { is: /gym|fitness (?:trainer|coach)|yoga (?:teacher|trainer|studio)|personal trainers?/, wear: "tee", top: "#2FA36B", top2: "#FFFFFF", low: "#1D2230", extra: ["headphones"], tool: "bottle" },
  farmer: { is: /farmers?|dairy|farm/, wear: "kurta", top: "#F1E7D0", top2: "#D8503A", low: "#F7F4EC", hair: "turban", hat: "#D8503A", set: "street" },
  lawyer: { is: /lawyers?|advocates?|chartered accountant|accountants?|insurance agent|property dealer|estate agent|broker/, wear: "jacket", top: "#23262F", top2: "#7A1F2B", low: "#23262F", tool: "report", set: "office" },
  bride: { is: /brides?|dulhan/, wear: "drape", top: "#B3122B", top2: "#F0B93A", low: "#B3122B", hair: "bun", glasses: "none", extra: ["earrings", "bindi"] },
};
/** The job of a person as the script tells it: "Rohan, a wedding photographer", "Priya runs a bakery", or a name that says it. Who only hires one is not one. */
export function jobOf(name: string, said: string): string {
  const own = name.toLowerCase(), t = said.toLowerCase().replace(/[“”"]/g, " ").replace(/\s+/g, " "), n = own.replace(/[^\p{L}\p{N} ]/gu, "");
  for (const [k, j] of Object.entries(JOBS)) {
    const is = j.is.source; if (new RegExp(`(^| )(?:${is})$`, "u").test(n) && !/ of | for /.test(n)) return k; if (!n) continue;
    const link = "(?:,(?: who (?:is|was|runs|owns))?| is| was| runs| owns| has| works as| ek)", other = "(?!who |called |calls |booked |hired |asked |needs |wants |told |met |found |paid |not |looking |calling )[\\p{L}'’-]+ ";
    if (new RegExp(`(^|[^\\p{L}])${n}${link} (?:${other}){0,4}?(?:${is})(?![\\p{L}])`, "u").test(t) || new RegExp(`(^|[^\\p{L}])(?:${is}),? ${n}(?![\\p{L}])`, "u").test(t)) return k;
  }
  return "";
}
/** The same person of the brand's world, but someone new in the clothes of the job. The skin, the head and the material stay as the brand has them. */
export function dress(m: Member, job: string, woman: boolean): Member {
  const j = JOBS[job]; if (!j || m.body !== "person") return m; const her: Member["hair"] = ["bun", "plait", "long", "wrap"].includes(m.hair) ? m.hair : "long", cap = j.hair === "cap" || j.hair === "turban";
  return { ...m, woman, wear: j.wear, top: j.top, top2: j.top2, low: j.low ?? "#33415F", hair: woman ? (job === "bride" ? "bun" : j.hair === "cap" ? "cap" : her) : (j.hair ?? m.hair), hatColor: cap ? (j.hat ?? j.top2) : m.hatColor, beard: woman ? "none" : (j.beard ?? m.beard), glasses: j.glasses ?? m.glasses, extra: [...(j.extra ?? []), ...(woman && !j.extra?.includes("earrings") ? ["earrings"] : [])] as Member["extra"], job };
}

// ---------- who plays whom ----------
/** Gives each name in a script one character: by name, by what the character plays, then the next free one. Anyone left over becomes an extra in other clothes. */
export function whoPlays(names: { name: string; woman: boolean }[], c: Cast, said = ""): Record<string, Member> {
  const out: Record<string, Member> = {}, free = new Set(c.people), take = (n: string, m?: Member) => { if (m && !out[n]) { out[n] = m; free.delete(m); } }, words = (n: string) => n.toLowerCase().split(/[^\p{L}\p{M}]+/u).filter(Boolean);
  for (const { name } of names) take(name, [...free].find((m) => m.name.toLowerCase() === name));
  for (const { name } of names) if (!out[name]) take(name, [...free].find((m) => words(name).some((w) => m.plays.includes(w) || words(m.name).includes(w))));
  names.forEach(({ name, woman }, i) => {
    if (out[name]) return; const fits = (m: Member) => m.woman === woman && m.body === "person", customer = [...free].filter((m) => m !== c.people[0] && m.part !== "trouble").sort((p, q) => Number(q.part === "helper") - Number(p.part === "helper"));
    take(name, customer.find(fits)); if (out[name]) return;
    const like = c.people.find(fits) ?? c.people.find((m) => m.body === "person") ?? c.people[1] ?? c.people[0], hair = woman ? (["bun", "long", "wrap", "plait"] as const) : (["crop", "curly", "cap", "bald"] as const), tops = ["#3E9B7A", "#D8486B", "#5B7FE8", "#E08A2E"];
    out[name] = { ...like, name, woman, body: "person", hair: hair[i % 4], beard: "none", wear: woman ? "kurta" : "shirt", top: tops[i % 4], glasses: i % 2 ? "round" : "none", extra: woman ? ["earrings"] : [], skin: mix(like.body === "person" ? like.skin : "#C98556", i % 2 ? "#5B3418" : "#F2CDA8", 0.22) };
  });
  // A person of the cast who is called by the own name keeps the own clothes. Everyone else is dressed for the job the script gives.
  for (const { name, woman } of names) { const m = out[name]; if (!m || (c.people.includes(m) && m.name.toLowerCase() === name.toLowerCase())) continue; const job = jobOf(name, said); if (job) out[name] = dress(m, job, woman); }
  return out;
}
export const PICS = path.join(DATA, "cast");
export const picName = (id: number, i: number, c: Cast) => `${id}-${i}-${Date.parse(c.at ?? "") || 0}-w.png`;
export const castForScreen = (p: any) => { const c = castOfBrand(p); return c && { idea: c.idea, off: !!c.off, by: c.by, finish: FINISH[c.finish], eyes: EYES[c.eyes], full: c.people.length >= FULL, people: c.people.map((m, i) => ({ ...m, does: PARTS[m.part], pic: existsSync(path.join(PICS, picName(p.id, i, c))) ? `/cast/${picName(p.id, i, c)}` : "" })) }; };
/** The cast as a story writer needs it: who is there, and what each one is for. */
export const castText = (p: any) => (castOfBrand(p)?.people ?? []).map((m) => `${m.name}${m.woman ? " (woman)" : ""}, ${m.part}: ${m.role}`).join("; ");
/** Changes one person by hand, for free. */
export function changeOne(c: Cast, i: number, x: any): Cast { if (!c.people[i]) throw new Error("This character is not there any more."); const people: any[] = structuredClone(c.people), was = people[i], keys = ["name", "role", "part", "woman", "skin", "hair", "hairColor", "beard", "glasses", "wear", "top", "top2"]; for (const k of keys) if (x[k] !== undefined) was[k] = x[k]; if (x.wear !== undefined || x.top !== undefined) delete was.job; if (was.woman) was.beard = "none"; people[i] = was; return { ...c, ...fixCast({ ...c, people }) }; }
export const CHOICES = { hair: HAIR, beard: ["none", "moustache", "beard", "both"], glasses: ["none", "round", "square"], wear: WEAR };
