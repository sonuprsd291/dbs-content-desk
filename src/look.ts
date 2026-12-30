// The editing style of one profile. It is learned from that profile's references, and every video is drawn from it.
import { z } from "zod";
import { contrast, darkOf, mix, type Brand } from "./design.ts";
import { WORLDS, ideaIn } from "./world.ts";
import { recipeText, type Recipe } from "./motion.ts";

const E = {
  make: ["cards", "drawn"],
  ground: ["paper", "plain", "dots", "grid", "lines", "blocks"], tone: ["light", "dark", "brand"], type: ["weights", "serif", "condensed", "heavy", "hand", "mono"],
  place: ["low", "middle", "top"], box: ["none", "word", "line", "outline"], hook: ["wall", "split", "label", "type", "stamp"], enter: ["snap", "slide", "rise", "type", "draw"],
  join: ["cut", "wipe", "push", "flash"], shape: ["sharp", "soft", "round"], edge: ["none", "thin", "thick"], mark: ["circle", "underline", "highlight", "box"], sound: ["none", "few", "each"], end: ["ask", "comment", "sign"], turn: ["swap", "brand", "calm"],
} as const;
export const LookOut = z.object({
  name: z.string(), idea: z.string(), make: z.enum(E.make),
  ground: z.enum(E.ground), tone: z.enum(E.tone), bg: z.string(), hit: z.enum(["main", "accent", "dark"]), type: z.enum(E.type),
  place: z.enum(E.place), box: z.enum(E.box), words: z.number(), upper: z.boolean(),
  hook: z.enum(E.hook), pin: z.boolean(), enter: z.enum(E.enter), join: z.enum(E.join), change: z.number(), punch: z.number(),
  shape: z.enum(E.shape), edge: z.enum(E.edge), mark: z.enum(E.mark), sound: z.enum(E.sound), end: z.enum(E.end), turn: z.enum(E.turn),
  why: z.array(z.object({ what: z.string(), refs: z.array(z.number()) })),
});
/** The world and its variation come from the brand, not from the references. */
export type Look = z.infer<typeof LookOut> & { world?: string; kind?: number; /** Motion graphics in place of the world of the brand. */ motion?: Recipe };

/** What each choice means. Claude reads it when it learns, the person reads it on the Style screen. */
export const PARTS: Record<string, { label: string; of: Record<string, string> }> = {
  make: { label: "Scenes are made of", of: { cards: "Cards, icons and bold words", drawn: "Line drawings" } },
  tone: { label: "Background", of: { light: "Light", dark: "Dark", brand: "Brand colour" } },
  ground: { label: "Surface", of: { paper: "Warm paper", plain: "One flat colour", dots: "Fine dots", grid: "Thin grid", lines: "Notebook lines", blocks: "Big colour shapes" } },
  type: { label: "Big words", of: { weights: "Thin next to very bold", serif: "Elegant serif", condensed: "Tall and narrow", heavy: "Extra heavy", hand: "Handwritten", mono: "Typewriter" } },
  hook: { label: "Opening", of: { wall: "Words fill the screen", split: "Small line, giant line", label: "Label in a box", type: "Typed letter by letter", stamp: "Stamped at an angle" } },
  place: { label: "Captions sit", of: { low: "Low", middle: "In the middle", top: "At the top" } },
  box: { label: "Caption style", of: { none: "Plain words", word: "Key word in a box", line: "Whole line in a box", outline: "Outlined words" } },
  enter: { label: "Things arrive", of: { snap: "With a snap", slide: "Sliding in", rise: "Rising softly", type: "Like typing", draw: "Being drawn" } },
  join: { label: "Between scenes", of: { cut: "Hard cut", wipe: "Wipe", push: "Push up", flash: "Flash" } },
  shape: { label: "Corners", of: { sharp: "Sharp", soft: "Slightly round", round: "Very round" } },
  edge: { label: "Outlines", of: { none: "None", thin: "Thin", thick: "Thick" } },
  mark: { label: "Important word", of: { circle: "Circled", underline: "Underlined", highlight: "Highlighted", box: "In a box" } },
  sound: { label: "Sound effects", of: { none: "None", few: "Only big moments", each: "On everything that moves" } },
  end: { label: "Ending", of: { ask: "The ask, big", comment: "A comment being typed", sign: "Quiet, with the logo" } },
  turn: { label: "The key scene", of: { swap: "Light and dark change places", brand: "On the brand colour", calm: "Same background" } },
};
/** With cards the drawing choices mean nothing, so nobody sees them. Outside the toy studio the world decides letters, surface and corners. */
export const partsOf = (l: Look): typeof PARTS => l.motion ? {} : Object.fromEntries(Object.entries(PARTS).filter(([k]) => l.make === "drawn" || (["make", "place", "sound"].includes(k) || ((l.world ?? "toy") === "toy" && !l.kind && ["ground", "type", "shape"].includes(k)))));
export const CARDS = "Big bold words, white cards with colour icons, and a background that changes with the point: dark for the problem, light for the answer, brand colour for the rest. The strong word stands in a box: red for a loss, green for a gain. Normal letters, never words in capitals, and four clear text sizes: the strong word, the headline, the labels, the small notes. The logo stays small at the top.";
const RULES = " The background changes with the point: dark for the problem, light for the answer, brand colour for the rest. The strong word is marked red for a loss and green for a gain. Normal letters, never words in capitals, and four clear text sizes. The logo stays small at the top.";
export const ideaOf = (l: Look): string => l.motion ? `Motion graphics without characters. ${recipeText(l.motion)}.` : (l.make === "drawn" ? l.idea : ((l.world ?? "toy") === "toy" && !l.kind) || !WORLDS[l.world!] ? CARDS : ideaIn(l.world!, l.kind) + RULES);
/** For Claude: the choices in words, so scripts and shot plans fit how the video will look. */
export const lookText = (l: Look) => `${l.make === "drawn" ? `Name: ${l.name}. ` : ""}${ideaOf(l)}\n${Object.entries(partsOf(l)).map(([k, p]) => `${p.label}: ${p.of[(l as any)[k]]}`).join(". ")}.\nCaptions show up to ${l.words} words at a time${l.upper ? ", in capitals" : ""}. Something new is seen every ${l.change} seconds. A strong word zooms to ${Math.round(l.punch * 100)} percent.${l.pin && l.make === "drawn" ? " The topic stays pinned at the top." : ""}`;
export const choices = () => Object.entries(PARTS).map(([k, p]) => `${k}: ${Object.entries(p.of).map(([v, t]) => `${v} (${t})`).join(", ")}`).join("\n");

const clamp = (n: unknown, a: number, b: number, d: number) => (typeof n === "number" && Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d);
/** Before anything was learned, each profile still starts from its own mix. */
export function startLook(id: number): Look {
  const at = <T>(a: readonly T[], step: number, from = 0) => a[(id * step + from) % a.length];
  return { make: "cards", name: "First style", idea: "A starting mix. It changes as soon as references are studied.", ground: at(E.ground, 1), tone: at(E.tone, 1), bg: "", hit: "main", type: at(E.type, 5), place: at(["low", "top"] as const, 1), box: at(E.box, 3), words: 3, upper: false,
    hook: at(E.hook, 2), pin: id % 2 === 0, enter: at(E.enter, 3), join: at(E.join, 3), change: 2.5, punch: 1.12, shape: at(E.shape, 2), edge: at(E.edge, 1), mark: at(E.mark, 3), sound: "few", end: "ask", turn: "swap", why: [] };
}
/** Fills holes and pulls numbers into a range that can be drawn. */
export function fixLook(x: any, id: number): Look {
  const d: any = startLook(id), out: any = { ...d, ...(x && typeof x === "object" ? x : {}) };
  for (const [k, list] of Object.entries(E)) if (!(list as readonly string[]).includes(out[k])) out[k] = d[k];
  if (!["main", "accent", "dark"].includes(out.hit)) out.hit = "main";
  Object.assign(out, { bg: /^#[0-9a-f]{6}$/i.test(out.bg) ? out.bg.toUpperCase() : "", words: Math.round(clamp(out.words, 1, 6, 3)), change: Math.round(clamp(out.change, 1.2, 6, 2.5) * 10) / 10, punch: Math.round(clamp(out.punch, 1, 1.3, 1.12) * 100) / 100, upper: false, pin: !!out.pin, name: String(out.name).slice(0, 60), idea: String(out.idea).slice(0, 300), why: Array.isArray(out.why) ? out.why.slice(0, 10) : [] });
  return out;
}
const SEEN = ["type", "ground", "tone", "hook", "mark", "box", "join", "enter", "shape", "edge"] as const;
export const alike = (a: Look, b: Look) => SEEN.filter((k) => a[k] === b[k]).length;
/** Two clients never get the same style: what a viewer notices first is changed until at least half of it differs. */
export function apart(l: Look, others: Look[]): Look {
  const out: any = { ...l };
  for (const k of ["mark", "join", "hook", "ground", "type", "box"] as const) {
    if (!others.some((o) => alike(out, o) > 5)) break;
    const taken = new Set(others.map((o) => o[k])), free = (E as any)[k].filter((v: string) => !taken.has(v as never));
    if (taken.has(out[k]) && free.length) out[k] = free[0];
  }
  return out;
}

export type Colours = { bg: string; ink: string; hit: string; onHit: string; soft: string; card: string; line: string };
/** Every colour comes from the brand and is checked for reading on a phone. */
export function colours(l: Look, b: Brand, turn = false): Colours {
  const white = "#FFFFFF", deep = darkOf(b), light = l.bg && contrast(l.bg, "#000000") >= 14 ? l.bg : l.ground === "paper" || l.ground === "lines" ? "#F5F1E8" : "#F5F6F8", night = l.bg && contrast(l.bg, white) >= 14 ? l.bg : mix(deep, "#05060A", 0.6);
  const own = l.tone === "light" ? light : l.tone === "dark" ? night : b.main;
  // The one special scene swaps the colours, so the turn of the story is seen before it is heard.
  const bg = !turn || l.turn === "calm" ? own : l.turn === "brand" && l.tone !== "brand" ? b.main : l.tone === "light" ? deep : l.tone === "dark" ? b.main : contrast(b.main, white) > 3 ? light : night;
  const ink = contrast(bg, "#0E1016") >= contrast(bg, white) ? "#0E1016" : white, pick = [l.hit === "accent" ? b.accent : l.hit === "dark" ? b.dark : b.main, b.main, b.accent, b.dark].filter((c) => /^#[0-9a-f]{6}$/i.test(c));
  const hit = pick.find((c) => contrast(c, bg) >= 3) ?? ink, card = ink === white ? mix(bg, white, 0.1) : white;
  return { bg, ink, hit, onHit: contrast(hit, white) >= contrast(hit, "#0E1016") ? white : "#0E1016", soft: [0.36, 0.2, 0.1].map((k) => mix(ink, bg, k)).find((c) => contrast(c, bg) >= 4) ?? ink, card, line: mix(ink, bg, 0.82) };
}
