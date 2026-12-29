// The characters of a brand: its own people or living things, in its own material, kept the same in every video.
import { existsSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { about, aiOn, ask } from "./ai.ts";
import { DATA, all, db, one, patch } from "./db.ts";
import { contrast, darkOf, mix, type Brand } from "./design.ts";
import { PLACES, type Place } from "./people.ts";
import { WORLDS, ideaIn, keepWorld, worldOf, type World } from "./world.ts";

const e = <T extends string>(...x: [T, ...T[]]) => z.enum(x);
export const FINISH = { soft: "Soft skin and woven cloth", clay: "Hand-pressed clay", toy: "Shiny toy", felt: "Felt and wool", wood: "Painted wood" } as const;
export const EYES = { gloss: "tall shining eyes", dots: "small dot eyes", white: "round white eyes", button: "button eyes" } as const;
const NOSES = ["ball", "small", "long", "none"] as const, HAIR = ["crop", "side", "slick", "spark", "curly", "bald", "cap", "turban", "bun", "plait", "long", "wrap"] as const, WEAR = ["tee", "shirt", "hoodie", "apron", "jacket", "coat", "kurta", "drape"] as const;
export const BODIES = ["drop", "keycap", "pot", "bottle", "bar", "box", "bulb", "leaf", "cup"] as const;
export const GOODS = ["bottles", "soap", "laptops", "perfume", "food", "books", "plants", "screens", "tools", "boxes"] as const;
const EXTRA = ["pencil", "bindi", "earrings", "headphones", "scarf", "lanyard"] as const;
const Person = z.object({ name: z.string(), role: z.string(), plays: z.array(z.string()), woman: z.boolean(), place: e("shop", "office", "home", "street", "workshop"), wall: z.string(), body: e("person", ...BODIES), skin: z.string(), hair: e(...HAIR), hairColor: z.string(), hatColor: z.string(), beard: e("none", "moustache", "beard", "both"), glasses: e("none", "round", "square"), wide: z.number(), tall: z.number(), square: z.number(), wear: e(...WEAR), top: z.string(), top2: z.string(), low: z.string(), extra: z.array(e(...EXTRA)) });
const CastOut = z.object({ idea: z.string(), finish: e("soft", "clay", "toy", "felt", "wood"), eyes: e("gloss", "dots", "white", "button"), nose: e(...NOSES), goods: e(...GOODS), wood: z.string(), wood2: z.string(), people: z.array(Person) });
export type Member = z.infer<typeof Person>;
export type Cast = z.infer<typeof CastOut> & { /** The world it lives in, and which of its cuts. */ world: string; kind: number; by?: string; at?: string; off?: boolean };

if (!all("PRAGMA table_info(profiles)").some((x) => x.name === "characters")) db.exec("ALTER TABLE profiles ADD COLUMN characters TEXT NOT NULL DEFAULT ''");
const HEX = /^#[0-9a-f]{6}$/i, colour = (v: unknown, d: string) => (HEX.test(String(v)) ? String(v) : d), num = (v: unknown, a: number, b: number, d: number) => (Number.isFinite(Number(v)) ? Math.min(b, Math.max(a, Number(v))) : d);
/** Whatever comes in, only values that can be drawn come out. */
export function fixCast(x: any): Cast {
  const pick = (v: any, of: readonly string[]) => (of.includes(v) ? v : of[0]), text = (v: any, n: number) => String(v ?? "").trim().slice(0, n);
  return { idea: text(x.idea, 240), world: WORLDS[x.world] ? x.world : "toy", kind: Math.round(num(x.kind, 0, 2, 0)), finish: pick(x.finish, Object.keys(FINISH)), eyes: pick(x.eyes, Object.keys(EYES)), nose: pick(x.nose, NOSES), goods: pick(x.goods, ["boxes", ...GOODS]), wood: colour(x.wood, "#C98B4E"), wood2: colour(x.wood2, "#A8683A"), by: x.by, at: x.at, ...(x.off ? { off: true } : {}),
    people: (Array.isArray(x.people) ? x.people : []).slice(0, 5).map((m: any) => ({ name: text(m.name, 24) || "Someone", role: text(m.role, 80), plays: (Array.isArray(m.plays) ? m.plays : []).map((k: any) => text(k, 24).toLowerCase()).filter(Boolean).slice(0, 12), woman: !!m.woman, place: pick(m.place, PLACES), wall: colour(m.wall, "#8FB0FF"), body: pick(m.body, ["person", ...BODIES]), skin: colour(m.skin, "#B87444"), hair: pick(m.hair, HAIR), hairColor: colour(m.hairColor, "#1B1512"), hatColor: colour(m.hatColor, colour(m.top2, "#003DFB")), beard: m.woman ? "none" : pick(m.beard, ["none", "moustache", "beard", "both"]), glasses: pick(m.glasses, ["none", "round", "square"]), wide: num(m.wide, 0.88, 1.12, 1), tall: num(m.tall, 0.88, 1.12, 1), square: num(m.square, 0, 1, 0), wear: pick(m.wear, WEAR), top: colour(m.top, "#2F6FDB"), top2: colour(m.top2, "#F6F4EE"), low: colour(m.low, "#33415F"), extra: [...new Set<any>((Array.isArray(m.extra) ? m.extra : []).filter((k: any) => (EXTRA as readonly string[]).includes(k)))] })) };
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
  const m = (o: Partial<Member>, i: number): any => ({ skin: k(skins, i), hairColor: k(["#1B1512", "#2B1712", "#2A2524"], i), top: b.main, top2: b.accent || "#FFC83D", low: dark, wide: 1, tall: 1, square: k([0, 0.2, 0.5], i), beard: "none", glasses: "none", extra: [], woman: false, wall: soft, body: "person", hatColor: b.accent || "#FFC83D", ...o });
  return fixCast({ idea: "Made from your trade and colours.", world: w.id, kind: w.kind, finish: k(Object.keys(FINISH), 0), eyes: k(Object.keys(EYES), 1), nose: k(NOSES, 2), goods, wood: k(["#C98B4E", "#E2B27A", "#8A5A38"], 1), wood2: k(["#A8683A", "#B97A45", "#6B4228"], 1), people: [
    m({ name: "The face of the brand", role: "Speaks for the business", plays: ["we", "us", "team", "expert"], body: body as any, hair: k(["spark", "cap", "crop"] as const, 1), wear: k(["hoodie", "tee", "shirt"] as const, 1), place, ...(body !== "person" ? { skin: b.main, top2: dark, low: "#FFFFFF" } : {}) }, 0),
    m({ name: "Owner", role: "A customer who runs a business", plays: ["owner", "client", "boss"], hair: "side", beard: "moustache", wear: "shirt", top: "#F2B63C", top2: "#FFFFFF", place: "shop", wall: mix(b.main, "#FFFFFF", 0.4) }, 1),
    m({ name: "Customer", role: "Buys for the home", plays: ["customer", "buyer", "wife", "mother"], woman: true, hair: k(["plait", "bun", "long"] as const, 2), wear: "kurta", top: "#FF6F61", top2: "#7CE9FF", low: "#FFF3E2", extra: ["scarf", "earrings"], place: "home", wall: "#FFC27A" }, 2),
    m({ name: "The other seller", role: "Promises much and does little", plays: ["agency", "seller", "competitor", "salesman"], hair: "slick", glasses: "round", wear: "jacket", top: "#4B2E83", top2: "#FF5A3C", low: "#2A184F", place: "office", wall: "#C9B8F2" }, 3)] });
}
const SYSTEM = `You are the character designer of an animation studio. You make the cast of one brand for short 3D videos in India. Every brand has its own cast and its own material, so a viewer knows the brand before reading its name.
The world says what everything is made of, people too, and it is decided already. Pick people, colours and clothes that belong in that world and look right in its material. Outside the toy studio a person is still a person here: the world itself turns hair, skin and clothes into paper, cloth, wood, glass, plants or machine parts.
Choose from the lists only. Colours are hex. Think about what this brand sells, who buys it and how it should feel:
- finish, what everything is made of: ${Object.entries(FINISH).map(([k, v]) => `${k} (${v})`).join(", ")}. eyes: ${Object.entries(EYES).map(([k, v]) => `${k} (${v})`).join(", ")}. nose: ${NOSES.join(", ")}.
- goods: the things on the shelves. wood, wood2: a light and a darker colour of the furniture that suits the brand.
- people: 4 characters. The first is the face of the brand. It may be a living object (body) when the product is a clear thing: ${BODIES.join(", ")}; drop is a water drop, bar a soap with foam, keycap a computer key. Otherwise body is person. The others are persons from the customer's world: the typical buyer, someone close to them, and the one who causes the trouble.
- Each person is known by the outline alone: different hair, clothes and head. wide and tall lie between 0.88 and 1.12, square between 0 and 1. Skin tones are Indian and differ. Clothes fit the job; kurta and drape are Indian wear, turban and wrap cover the hair.
- For a living object: skin is the colour of the body, top2 of arms and trim, hairColor of the eyes, low of the shoes. It plays only words for the brand itself, such as we, us, team or the product, never owner or customer.
- The clothes of the first use a brand colour. The wall behind each is light enough to stand out against the hair and different from the clothes.
- name: one simple first name, or what it is. plays: lower case words a script may use for this one, such as owner, customer, wife, agency. role: at most 8 plain words. idea: one short plain sentence on why this cast suits the brand.
Never copy a known character, mascot or brand.`;
export async function suggestCast(p: any, b: Brand, wish = ""): Promise<Cast> {
  const w = keepWorld(p), rest = others(p.id); if (!aiOn()) return unlike(plainCast(p, b, w), rest);
  const have = rest.map((c) => `${WORLDS[c.world].name}, ${c.finish}, ${c.eyes} eyes, ${c.nose} nose, led by ${lead(c)}`), now = castOfBrand(p);
  const c = await ask("cast", p.id, SYSTEM, `${about(p)}\n<colours main="${b.main}" dark="${darkOf(b)}" highlight="${b.accent}"/>\n<world name="${WORLDS[w.id].name}, ${WORLDS[w.id].kinds[w.kind]}">\n${ideaIn(w.id, w.kind)}\n</world>\n<already_used_by_other_brands>\n${have.join("\n") || "none"}\n</already_used_by_other_brands>${now && wish ? `\n<cast_now>\n${JSON.stringify(now)}\n</cast_now>` : ""}${wish ? `\n<wish>\n${wish}\n</wish>\nChange what the wish asks for and keep the rest.` : ""}`, CastOut);
  const out = unlike(fixCast({ ...c, world: w.id, kind: w.kind }), rest); for (const m of out.people) m.wall = strongWall(m.wall); return out;
}
/** A wall that is nearly white looks empty on screen, so it gets more colour. */
export const strongWall = (w: string) => { const v = [1, 3, 5].map((i) => parseInt(w.slice(i, i + 2), 16)), hi = Math.max(...v), lo = Math.min(...v), gap = hi - lo; if (gap >= 95) return w; if (gap < 6) return "#8FB0FF"; const k = 110 / gap, top = Math.min(hi, 250); return "#" + v.map((x) => Math.round(Math.max(0, top - (hi - x) * k)).toString(16).padStart(2, "0")).join("").toUpperCase(); };
export function saveCast(id: number, c: Cast, by: string, at = new Date().toISOString()) { const x = { ...c, by, at }; patch("profiles", id, { characters: JSON.stringify(x) }); return x; }

// ---------- who plays whom ----------
/** Gives each name in a script one character: by name, by what the character plays, then the next free one. Anyone left over becomes an extra in other clothes. */
export function whoPlays(names: { name: string; woman: boolean }[], c: Cast): Record<string, Member> {
  const out: Record<string, Member> = {}, free = new Set(c.people), take = (n: string, m?: Member) => { if (m && !out[n]) { out[n] = m; free.delete(m); } }, words = (n: string) => n.toLowerCase().split(/[^\p{L}\p{M}]+/u).filter(Boolean);
  for (const { name } of names) take(name, [...free].find((m) => m.name.toLowerCase() === name));
  for (const { name } of names) if (!out[name]) take(name, [...free].find((m) => words(name).some((w) => m.plays.includes(w) || words(m.name).includes(w))));
  names.forEach(({ name, woman }, i) => {
    if (out[name]) return; const fits = (m: Member) => m.woman === woman && m.body === "person", customer = [...free].filter((m) => m !== c.people[0]);
    take(name, customer.find(fits)); if (out[name]) return;
    const like = c.people.find(fits) ?? c.people.find((m) => m.body === "person") ?? c.people[1] ?? c.people[0], hair = woman ? (["bun", "long", "wrap", "plait"] as const) : (["crop", "curly", "cap", "bald"] as const), tops = ["#3E9B7A", "#D8486B", "#5B7FE8", "#E08A2E"];
    out[name] = { ...like, name, woman, body: "person", hair: hair[i % 4], beard: "none", wear: woman ? "kurta" : "shirt", top: tops[i % 4], glasses: i % 2 ? "round" : "none", extra: woman ? ["earrings"] : [], skin: mix(like.body === "person" ? like.skin : "#C98556", i % 2 ? "#5B3418" : "#F2CDA8", 0.22) };
  });
  return out;
}
export const PICS = path.join(DATA, "cast");
export const picName = (id: number, i: number, c: Cast) => `${id}-${i}-${Date.parse(c.at ?? "") || 0}.png`;
export const castForScreen = (p: any) => { const c = castOfBrand(p); return c && { idea: c.idea, off: !!c.off, by: c.by, finish: FINISH[c.finish], eyes: EYES[c.eyes], people: c.people.map((m, i) => ({ name: m.name, role: m.role, pic: existsSync(path.join(PICS, picName(p.id, i, c))) ? `/cast/${picName(p.id, i, c)}` : "" })) }; };
