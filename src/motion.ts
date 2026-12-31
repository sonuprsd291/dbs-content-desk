// Motion graphics: videos of big words, cards, messages, numbers and cut-out photos, without characters. A recipe says how one look is drawn, so every brand and every reference can have its own.
import { z } from "zod";
import { contrast, darkOf, mix, type Brand } from "./design.ts";
import type { Look } from "./look.ts";
import { NIGHT, W, capBox, floor, n3, on, pale, rgba, small, step, sway, tween, vars, type Floor, type Skin } from "./skins.ts";

/** Every choice of a look, in plain words. Claude reads them when it makes one, the person reads them on the screen. */
export const CHOICES = {
  tone: { light: "light backgrounds, the brand colour only for the turn", dark: "dark backgrounds", brand: "the brand colour fills most scenes", mixed: "dark for the problem, light for the answer" },
  surface: { plain: "one flat colour", paper: "paper with a fine grid", dots: "fine dots", lines: "ruled lines", glow: "soft light from one side", halo: "soft light behind the middle, and fine rays on the brand colour", mist: "warm white or warm black with a soft breath of the brand colour low in the picture, and fine rays on the brand colour", split: "a second colour covers part of it" },
  frame: { full: "the scene fills the whole picture", window: "the scene is a window on the brand colour", side: "a strip of the brand colour stands along the left edge", base: "everything stands on a block of the brand colour" },
  stand: { middle: "words and things stand in the middle", top: "they start high and leave room below", bottom: "they stand low, with empty space above" },
  letters: { brand: "the brand's own clean letters", wide: "wide and bold", round: "round and friendly", narrow: "tall and narrow", poster: "very tall poster letters", heavy: "extra heavy", serif: "elegant serif", mono: "typewriter" },
  weight: { bold: "strong words are bold, the others normal", heavy: "all words are very heavy", fine: "thin words around one heavy word", even: "all words have the same medium weight" },
  spacing: { tight: "letters stand close together", normal: "letters stand normally", open: "letters have air between them" },
  size: { big: "big words", huge: "one word nearly fills the width" },
  align: { centre: "in the middle", left: "from the left edge" },
  mark: { colour: "the strong word is larger and coloured", line: "a line is drawn under the strong word", box: "the strong word stands in a box", marker: "a marker runs behind the strong word", slant: "bold words, and the strong ones light and slanted beside them", serif: "bold words, and the last ones in a thin slanted serif under them" },
  words: { slide: "words slide up out of a line", rise: "words rise softly", drop: "words drop in", zoom: "words come from close by", blur: "words come out of a blur", type: "words appear one by one, like typing" },
  things: { slide: "things slide in from the side", rise: "things rise from below", swing: "things swing in", zoom: "things grow", flip: "things flip over" },
  join: { cut: "hard cuts", push: "the next scene pushes in from the side", lift: "the next scene comes up from below", wipe: "a slanted wipe", zoom: "a zoom into the next scene", fade: "a soft fade", iris: "a circle opens", blur: "the next scene comes into focus out of a blur" },
  feel: { quick: "quick and exact", smooth: "smooth and calm", bouncy: "springy" },
  cards: { plain: "white cards with a soft shadow", outline: "outlined cards", solid: "cards in the brand colour", hard: "cards with a hard shadow", glass: "see-through cards", lift: "white pieces that float and throw a long soft shadow" },
  layout: { grid: "side by side", fan: "overlapping like a hand of cards", panel: "slim panels", pile: "one large, others on its edge", disc: "round pieces", sheet: "lines in one window" },
  corner: { sharp: "sharp", soft: "slightly round", round: "very round" },
  extra: { none: "nothing else", circles: "large thin circles", bars: "moving bars", frame: "a thin frame", corners: "small corner marks", shapes: "big flat shapes", dot: "one ball in the brand colour that travels from scene to scene" },
  photo: { cut: "photos are cut out and stand free", mono: "photos are cut out, black and white, on a coloured shape", framed: "photos in a frame", stand: "large black and white cut-outs that stand on the bottom edge under the words" },
  wrong: { plain: "what is wrong stands plain and dark, without the brand colour", strike: "what is wrong is struck through with a line in the brand colour" },
  top: { none: "no logo during the video", logo: "the logo stays small at the top of every scene" },
  caption: { plain: "captions are plain words", spoken: "the word being spoken stands in a box, the words still to come are faint", pill: "captions stand in one dark pill, and the word being spoken has the brand colour" },
  guide: { none: "nothing shows how far the story is", line: "a thin line under the captions fills up until the end", steps: "a row of stops under the captions, and a marker that moves on with every scene", trail: "a line runs across the whole picture above the captions, and the story moves along it past one round stop" },
  screen: { none: "messages, lists and searches stand free", phone: "messages, lists and searches happen on the screen of a phone", window: "messages, lists and searches happen in a browser window" },
  icons: { one: "icons in the brand's colours only", full: "colourful icons" },
  objects: { flat: "icons are flat drawings", solid: "icons are real 3D objects in the colours of the brand, and one large object stands under big words" },
  sound: { none: "no effects", few: "effects on big moments", each: "effects on everything that moves" },
} as const;
type C = typeof CHOICES;
type Pick_ = { [K in keyof C]: keyof C[K] & string };
export type Recipe = Pick_ & { change: number };
const KEYS = Object.keys(CHOICES) as (keyof C)[];
/** These belong to the brand, not to a look: every look of a business has the same letters, and icons in its colours. */
const BRANDS: (keyof C)[] = ["letters", "icons"], FREE = KEYS.filter((k) => !BRANDS.includes(k));
/** These came later. A look that was made before them stays as it was. */
const LATER: (keyof C)[] = ["caption", "guide", "screen", "objects"];
const opts = <K extends keyof C>(k: K) => Object.keys(CHOICES[k]) as Pick_[K][];
/** The shape of one look, for Claude. */
export const RecipeOut = z.object({ ...(Object.fromEntries(FREE.map((k) => [k, z.enum(opts(k) as [string, ...string[]])])) as unknown as Record<keyof C, z.ZodType<string>>), change: z.number() });
export const choiceText = () => FREE.map((k) => `${k}: ${Object.entries(CHOICES[k]).map(([v, t]) => `${v} (${t})`).join(", ")}`).join("\n") + "\nchange: seconds until something new is seen, 1 to 4";

/** The mix a brand starts with. The number of the brand decides, and no two brands that follow each other share much. */
export function startRecipe(n: number): Recipe {
  const at = <K extends keyof C>(k: K, stride: number, from = 0): Pick_[K] => { const o = opts(k); return o[(((n * stride + from) % o.length) + o.length) % o.length]; };
  return { tone: at("tone", 1, -1), surface: at("surface", 1), frame: at("frame", 1, -1), stand: at("stand", 1, -1), letters: at("letters", 3, -3), weight: at("weight", 1, -1), spacing: at("spacing", 1, -1), size: at("size", 1), align: at("align", 1, 1), mark: at("mark", 1, -1), words: at("words", 1, -1), things: at("things", 2, -2), join: at("join", 3, -2), feel: at("feel", 1), cards: at("cards", 2, -2), layout: at("layout", 1, 2), corner: at("corner", 1), extra: at("extra", 1, 0), photo: at("photo", 1), wrong: at("wrong", 1), top: at("top", 1, 1), caption: at("caption", 1), guide: at("guide", 2), screen: at("screen", 1, 1), icons: "one", objects: "solid", sound: "few", change: 2.2 };
}
/** The look every brand has: a bold headline with a thin slanted serif line under it, night and day scenes, white cards, and one line the story runs along. It takes the colours, letters and logo of the brand. */
export const HOUSE: { name: string; idea: string; recipe: Recipe } = { name: "Story line", idea: "A bold line and a fine slanted one, night for the problem and day for the answer, and a line that carries the story on.", recipe: { tone: "mixed", surface: "mist", frame: "full", stand: "top", letters: "brand", weight: "bold", spacing: "tight", size: "big", align: "centre", mark: "serif", words: "rise", things: "rise", join: "push", feel: "quick", cards: "plain", layout: "panel", corner: "soft", extra: "none", photo: "cut", wrong: "strike", top: "none", caption: "spoken", guide: "trail", screen: "phone", icons: "one", objects: "solid", sound: "few", change: 1.8 } };
/** Fills holes and keeps everything inside what can be drawn. */
export function fixRecipe(x: any, n = 1): Recipe {
  const d = startRecipe(n), out: any = {}; for (const k of KEYS) out[k] = (opts(k) as string[]).includes(x?.[k]) && !BRANDS.includes(k) ? x[k] : x && LATER.includes(k) ? opts(k)[0] : d[k]; out.icons = "one";
  out.change = typeof x?.change === "number" && Number.isFinite(x.change) ? Math.min(4, Math.max(1, x.change)) : d.change; return out;
}
/** What the eye notices first. Two looks are the same look when most of these are the same. */
const SEEN = ["tone", "surface", "frame", "stand", "letters", "weight", "mark", "words", "things", "join", "cards", "layout", "extra"] as const;
export const alike = (a: Recipe, b: Recipe) => SEEN.filter((k) => a[k] === b[k]).length;
/** Moves a look away from the ones that are there already, one choice at a time, until it is clearly another one. */
export function apartFrom(r: Recipe, others: Recipe[], most = 5): Recipe {
  const out: any = { ...r }; const turn = ["frame", "stand", "extra", "join", "things", "surface", "layout", "cards", "words", "mark", "tone"] as const;
  for (let i = 0; i < turn.length * 3 && others.some((o) => alike(out, o) > most); i++) { const k = turn[i % turn.length], o = opts(k) as string[], used = others.filter((x) => alike(out, x) > most).map((x) => x[k] as string); if (used.includes(out[k])) out[k] = o.find((v, j) => j > o.indexOf(out[k]) && !used.includes(v)) ?? o.find((v) => !used.includes(v)) ?? out[k]; }
  return out;
}
/** For Claude, and for the line under a look. */
export const recipeText = (r: Recipe) => FREE.map((k) => (CHOICES[k] as Record<string, string>)[r[k]]).join("; ") + `; something new about every ${r.change} seconds`;

const TYPE: Record<Recipe["letters"], Skin["type"]> = {
  brand: { css: '"Brand"', wide: 0.56, big: 1, strong: 800, quiet: 500, space: "-.035em" }, wide: { css: '"Montserrat","Brand"', wide: 0.66, big: 0.95, strong: 900, quiet: 700, space: "-.04em" }, round: { css: '"Outfit","Brand"', wide: 0.55, big: 1.04, strong: 900, quiet: 400, space: "-.03em" },
  narrow: { css: '"Oswald","Brand"', wide: 0.46, big: 1.2, strong: 700, quiet: 400, space: "-.015em" }, poster: { css: '"League Gothic","Brand"', wide: 0.36, big: 1.5, strong: 400, quiet: 400, space: "0em" }, heavy: { css: '"Archivo Black","Brand"', wide: 0.66, big: 0.94, strong: 400, quiet: 400, space: "-.045em" },
  serif: { css: '"Playfair Display","Brand"', wide: 0.54, big: 1, strong: 900, quiet: 400, space: "-.02em" }, mono: { css: '"JetBrains Mono","Brand"', wide: 0.6, big: 0.92, strong: 700, quiet: 400, space: "-.05em" },
};
const FLOORS: Record<Recipe["tone"], Skin["moods"]> = {
  light: { problem: ["light", "pale"], neutral: ["pale", "light"], answer: ["blue", "light"], brand: ["burst", "light"] },
  dark: { problem: ["night", "deep"], neutral: ["deep", "night"], answer: ["blue", "deep"], brand: ["burst", "night"] },
  brand: { problem: ["night", "blue"], neutral: ["blue", "burst"], answer: ["light", "blue"], brand: ["light", "burst"] },
  mixed: { problem: ["night", "blue"], neutral: ["light", "blue", "night"], answer: ["light", "blue"], brand: ["burst", "light"] },
};
/** The real colour of the brand, never darkened: the letters on it change instead. */
const main = (b: Brand) => b.main;
/** Black, white and grey have no colour to show, so there the strong word is only the clearest one. */
const grey = (c: string) => { const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return Math.max(...v) - Math.min(...v) < 34; };
/** The colour beside the main one: the highlight colour the brand chose, or a lighter tone of its own. Never a colour from nowhere. */
const beside = (b: Brand) => (!pale(b) && /^#[0-9a-f]{6}$/i.test(b.accent) && contrast(b.accent, b.main) > 1.25 ? b.accent : mix(main(b), W, 0.42));
/** The same colour, moved until it can be read on this ground. */
const seen = (c: string, bg: string, least = 3.4) => { const to = contrast(bg, W) > contrast(bg, "#000000") ? W : "#000000"; let out = c; for (let i = 1; i <= 20 && contrast(out, bg) < least; i++) out = mix(c, to, i * 0.05); return out; };

/** Right is the colour of the brand, wrong is a dark grey. No red and green, so a look has only colours of its brand. */
const GREY = "#4B5468", good = (b: Brand) => (grey(main(b)) && b.accent ? beside(b) : main(b));
export function motion(l: Look): Skin {
  const r = l.motion!, T = { ...TYPE[r.letters] }, rad = { sharp: 0, soft: 22, round: 52 }[r.corner], ease = { quick: "power4.out", smooth: "power2.out", bouncy: "back.out(1.7)" }[r.feel], d = { quick: 0.32, smooth: 0.62, bouncy: 0.44 }[r.feel], under = r.mark !== "box";
  // How heavy and how close the letters are comes from the references. The font stays the brand's own. Fonts with one weight keep it.
  if (T.strong > 400) { if (r.weight === "heavy") T.quiet = T.strong; if (r.weight === "fine") T.quiet = 300; if (r.weight === "even") T.strong = T.quiet = 600; }
  // Bold beside slanted: the contrast lies in the shape, so the plain words carry the weight.
  if (r.mark === "slant" || r.mark === "serif") T.quiet = T.strong > 400 ? 700 : T.quiet;
  const air = { tight: 0, normal: 0.02, open: 0.05 }[r.spacing]; T.space = `${n3(parseFloat(T.space) + air)}em`; T.wide += air;
  T.big *= r.size === "huge" ? 1.45 : 1.12;
  const come = (from: { x?: number; y?: number; scale?: number; fade?: boolean }) => (s: string, t: number, tilt: number, side: number) => { const turn = r.corner === "sharp" || r.cards === "glass" ? 0 : n3(tilt * 0.6); return [tween(s, `x:${(from.x ?? 0) * (side < 0 ? -1 : 1)},y:${from.y ?? 0},scale:${from.scale ?? 1},rotation:${turn},opacity:${from.fade ? 0 : 1}`, `x:0,y:0,scale:1,rotation:${turn},opacity:1`, d, ease, t)]; };
  const WAY: Record<Recipe["things"], Skin["ways"]> = {
    slide: [come({ x: 1000 }), come({ y: 1300 })], rise: [come({ y: 260, fade: true }), come({ y: 420, fade: true })],
    swing: [(s, t, tilt, side) => [`tl.set("${s}",{transformOrigin:"${side < 0 ? 0 : 100}% 0%"},0);`, tween(s, `rotation:${side < 0 ? -48 : 48},y:-120,opacity:0`, `rotation:${n3(tilt * 0.6)},y:0,opacity:1`, d * 1.3, "back.out(1.4)", t)], come({ y: -500, fade: true })],
    zoom: [come({ scale: 0.2, fade: true }), come({ scale: 1.7, fade: true })], flip: [(s, t) => [`tl.set("${s}",{transformPerspective:1400},0);`, tween(s, "rotationY:-100,opacity:0", "rotationY:0,opacity:1", d * 1.2, ease, t)], (s, t) => [`tl.set("${s}",{transformPerspective:1400},0);`, tween(s, "rotationX:95,opacity:0", "rotationX:0,opacity:1", d * 1.2, ease, t)]],
  };
  const WORD: Record<Recipe["words"], Skin["word"]> = {
    slide: (s, t) => [`tl.fromTo("${s}",{yPercent:105,clipPath:"inset(-12% -20% 105% -20%)"},{yPercent:0,clipPath:"inset(-12% -20% -25% -20%)",duration:${n3(d)},ease:"${r.feel === "bouncy" ? "power3.out" : ease}"},${n3(t)});`],
    rise: (s, t) => [tween(s, "y:44,opacity:0", "y:0,opacity:1", d, ease, t)], drop: (s, t) => [tween(s, "y:-120,opacity:0", "y:0,opacity:1", d, r.feel === "smooth" ? "power3.out" : "bounce.out", t)],
    zoom: (s, t) => [tween(s, "scale:1.5,opacity:0", "scale:1,opacity:1", d * 0.8, "power4.out", t)], blur: (s, t) => [tween(s, 'filter:"blur(22px)",opacity:0,x:34', 'filter:"blur(0px)",opacity:1,x:0', d, "power2.out", t)], type: (s, t) => [tween(s, "opacity:0", "opacity:1", 0.02, "none", t)],
  };
  const jd = { quick: 0.34, smooth: 0.55, bouncy: 0.42 }[r.feel], mask = (a: string, from: string, z: string) => [tween(a, `clipPath:"${from}"`, `clipPath:"${z}"`, jd, "power3.inOut", 0), `tl.set("${a}",{clipPath:"none"},${n3(jd + 0.01)});`];
  const JOIN: Record<Recipe["join"], Skin["joins"]> = {
    cut: [() => []], push: [(a) => [tween(a, "x:1080", "x:0", jd, "power3.inOut", 0)], (a) => [tween(a, "x:-1080", "x:0", jd, "power3.inOut", 0)]], lift: [(a) => [tween(a, "y:1920", "y:0", jd, "power3.inOut", 0)]],
    wipe: [(a) => mask(a, "polygon(0% 0%,0% 0%,-40% 100%,-40% 100%)", "polygon(0% 0%,140% 0%,100% 100%,0% 100%)"), (a) => mask(a, "polygon(100% 0%,140% 0%,140% 100%,100% 100%)", "polygon(-40% 0%,140% 0%,140% 100%,0% 100%)")],
    zoom: [(a) => [tween(a, "scale:1.5,opacity:0", "scale:1,opacity:1", jd, "power3.out", 0)], (a) => [tween(a, "scale:.6,opacity:0", "scale:1,opacity:1", jd, "power3.out", 0)]], fade: [(a) => [tween(a, "opacity:0", "opacity:1", jd, "power1.inOut", 0)]], iris: [(a) => mask(a, "circle(0% at 50% 45%)", "circle(120% at 50% 45%)")],
    blur: [(a) => [tween(a, 'filter:"blur(34px)",opacity:0,scale:1.08', 'filter:"blur(0px)",opacity:1,scale:1', jd * 1.1, "power2.out", 0)], (a) => [tween(a, 'filter:"blur(34px)",opacity:0,scale:1.16', 'filter:"blur(0px)",opacity:1,scale:1', jd * 1.1, "power2.out", 0)]],
  };
  const card = (f: Floor, b: Brand) => { const m = main(b), same = contrast(m, f.bg) < 1.5; if (same && (r.cards === "outline" || r.cards === "glass")) return { css: `background:${r.cards === "glass" ? rgba(W, 0.9) : W};border:${r.cards === "glass" ? 2 : 4}px solid ${NIGHT}`, v: vars(NIGHT, "#5A6275", GREY, seen(good(b), W)) }; return {
    plain: { css: `background:#fff;box-shadow:0 26px 54px -26px rgba(8,12,30,${f.dark ? 0.7 : 0.35})`, v: vars(NIGHT, "#5A6275", GREY, seen(good(b), W)) }, outline: { css: `background:${f.dark ? rgba(W, 0.05) : f.bg};border:4px solid ${f.ink}`, v: vars(f.ink, f.soft, seen(GREY, f.bg), seen(good(b), f.bg)) },
    solid: { css: `background:${contrast(m, f.bg) > 1.5 ? m : W}`, v: contrast(m, f.bg) > 1.5 ? vars(on(m), mix(on(m), m, 0.22), mix(on(m), m, 0.35), on(m)) : vars(NIGHT, "#5A6275") }, hard: { css: `background:#fff;border:5px solid ${NIGHT};box-shadow:14px 14px 0 ${contrast(m, f.bg) > 1.5 ? m : beside(b)}`, v: vars(NIGHT, "#5A6275", GREY, seen(good(b), W)) },
    lift: { css: `background:#fff;box-shadow:54px 96px 80px -34px rgba(8,12,30,${f.dark ? 0.75 : 0.3}),0 10px 24px -14px rgba(8,12,30,.28)`, v: vars(NIGHT, "#5A6275", GREY, seen(good(b), W)) },
    glass: { css: `background:linear-gradient(150deg,${rgba(f.dark ? W : m, f.dark ? 0.24 : 0.16)},${rgba(f.dark ? W : m, 0.06)});border:2px solid ${rgba(f.ink, 0.28)}`, v: vars(f.ink, f.soft, seen(GREY, f.bg), seen(good(b), f.bg)) },
  }[r.cards]; };
  // The strong word has the colour of the brand where that can be read. Where it cannot, it takes the clearest colour there is, and the marker or line brings the brand.
  const key = (f: Floor, b: Brand) => { if ((grey(main(b)) && !b.accent) || (r.tone === "light" && contrast(main(b), f.bg) < 1.3)) return f.ink; const c = (f.dark ? [beside(b), main(b)] : [main(b)]).find((x) => contrast(x, f.bg) >= 2.8); return c ? seen(c, f.bg) : f.ink; };
  const tag: Skin["tag"] = (m, f, b) => { if (m !== "bad" && m !== "good" && m !== "key") return f.dark ? { bg: W, fg: NIGHT } : { bg: NIGHT, fg: W }; const c = under ? (m === "bad" ? f.ink : key(f, b)) : m === "bad" ? seen(GREY, f.bg, 1.6) : f.box; return { bg: c, fg: on(c) }; };
  const fine = (f: Floor) => rgba(f.ink, f.dark ? 0.1 : 0.075);
  return {
    id: "motion", kind: 0, cards: r.layout, type: T, text: undefined, rad, low: true, left: r.align === "left", under, drift: r.feel === "smooth" ? 10 : 22, thuds: [], shake: r.feel === "smooth" ? 0 : 0.35, pop: small(r.feel === "bouncy" ? "scale:0" : "y:24,opacity:0", r.feel === "bouncy" ? "scale:1" : "y:0,opacity:1", d * 0.7, ease), box: { d: d * 0.8, ease: "power3.out" }, first: small("y:34", "y:0", d, "power3.out"),
    strip: !under ? undefined : (c0, f, b) => { const c = c0 === f.ink && contrast(main(b), f.bg) > 1.3 ? main(b) : c0, solid = c !== c0; return r.mark === "colour" || r.mark === "slant" || r.mark === "serif" ? "display:none" : r.mark === "line" ? `left:2%;right:2%;bottom:-.02em;height:.075em;background:${c};border-radius:1em` : `left:-3%;right:-3%;bottom:.1em;height:.42em;background:${solid ? c : rgba(c, 0.32)};border-radius:${rad ? ".1em" : 0}`; },
    ring: (c, w) => (r.cards === "outline" || r.cards === "hard" ? `border-color:${c}` : `box-shadow:0 0 0 ${w}px ${c}`),
    link: (g, down, f) => step(g, down, `<path d="${r.corner === "round" ? "M8 36h54" : "M4 36h62"}M46 16l20 20-20 20" pathLength="1" stroke-dasharray="1" fill="none" stroke="${f.ink}" stroke-width="7" stroke-linecap="${r.corner === "sharp" ? "butt" : "round"}" stroke-linejoin="${r.corner === "sharp" ? "miter" : "round"}"/>`),
    moods: FLOORS[r.tone],
    floors: (b) => { const m = main(b), dk = darkOf(b), F = (n: string, bg: string) => floor(n, bg, W, NIGHT, contrast(m, bg) > 1.6 ? [m] : [W, NIGHT]), mist = r.surface === "mist", day = mist ? mix(m, "#F2F0EA", 0.985) : r.surface === "paper" || r.surface === "lines" ? mix(b.main, "#FAF8F2", 0.985) : mix(b.main, W, 0.96), eve = mist ? mix(dk, "#12110E", 0.93) : mix(dk, "#07080C", 0.55), first = { light: day, dark: eve, brand: m, mixed: m }[r.tone];
      return { light: F("light", day), pale: F("pale", mist ? mix(m, "#EAE8E1", 0.97) : r.surface === "paper" || r.surface === "lines" ? mix(b.main, "#F2EFE6", 0.97) : mix(b.main, "#FDFDFC", 0.91)), blue: F("blue", m), burst: F("burst", m), glow: F("glow", first), night: F("night", eve), deep: F("deep", mist ? mix(dk, "#1B1A16", 0.86) : mix(dk, "#07080C", 0.18)) }; },
    ground: (f, b) => (r.surface === "mist" ? (f.name === "blue" || f.name === "burst" ? `radial-gradient(80% 48% at 50% 40%,${mix(f.bg, W, 0.16)},transparent 80%),radial-gradient(120% 90% at 50% 40%,transparent 60%,${mix(f.bg, NIGHT, 0.28)}),${f.bg}` : f.dark ? `radial-gradient(74% 44% at 50% 40%,${mix(f.bg, W, 0.1)},transparent 80%),${f.bg}` : `radial-gradient(90% 34% at 54% 92%,${mix(f.bg, seen(main(b), f.bg, 1.2), 0.13)},transparent 100%),radial-gradient(70% 40% at 50% 30%,${mix(f.bg, W, 0.6)},transparent 80%),${f.bg}`) : r.surface === "halo" ? (f.dark ? `radial-gradient(78% 46% at 50% 42%,${mix(f.bg, f.name === "blue" || f.name === "burst" ? W : beside(b), f.name === "blue" || f.name === "burst" ? 0.2 : 0.24)},transparent 78%),${f.bg}` : `radial-gradient(95% 62% at 50% 42%,${mix(f.bg, W, 0.9)},${mix(f.bg, darkOf(b), 0.09)} 100%)`) : r.surface === "glow" ? `radial-gradient(90% 55% at 82% 12%,${mix(f.bg, f.dark ? beside(b) : b.main, f.dark ? 0.42 : 0.2)},transparent 70%),radial-gradient(80% 46% at 8% 92%,${mix(f.bg, b.main, f.dark ? 0.4 : 0.14)},transparent 72%),${f.bg}` : f.bg),
    tex: (f) => (r.surface === "paper" ? `background-image:linear-gradient(${fine(f)} 2px,transparent 2px),linear-gradient(90deg,${fine(f)} 2px,transparent 2px);background-size:90px 90px` : r.surface === "dots" ? `background-image:radial-gradient(${rgba(f.ink, f.dark ? 0.16 : 0.13)} 4px,transparent 4.5px);background-size:54px 54px` : r.surface === "lines" ? `background-image:linear-gradient(${fine(f)} 3px,transparent 3px);background-size:100% 96px` : ""),
    deco: ({ f, b, id, n, len, js }) => {
      const m = main(b), tint = mix(f.bg, contrast(m, f.bg) > 1.5 ? m : f.ink, f.dark ? 0.22 : 0.12); let out = "";
      if (r.surface === "split") { const up = n % 2; js.push(tween(`#${id}-sp`, `yPercent:${up ? -100 : 100}`, "yPercent:0", d * 1.4, "power3.out", 0)); out += `<div id="${id}-sp" style="position:absolute;left:0;right:0;${up ? "top" : "bottom"}:0;height:${up ? 620 : 760}px;background:${mix(f.bg, contrast(m, f.bg) > 1.5 ? m : f.ink, f.dark ? 0.16 : 0.09)}"></div>`; }
      // Fine rays behind the point the story turns on.
      if ((r.surface === "halo" || r.surface === "mist") && (f.name === "blue" || f.name === "burst")) { js.push(tween(`#${id}-ry`, "rotation:0,scale:.9", `rotation:${n % 2 ? -14 : 14},scale:1.06`, len, "none", 0), tween(`#${id}-ry`, "opacity:0", "opacity:1", 0.5, "none", 0.05)); out += `<div id="${id}-ry" style="position:absolute;left:-460px;top:-190px;width:2000px;height:2000px;background:repeating-conic-gradient(${rgba(f.ink, 0.2)} 0deg .5deg,transparent .5deg 9deg);-webkit-mask-image:radial-gradient(circle,transparent 27%,#000 34%,transparent 62%);mask-image:radial-gradient(circle,transparent 27%,#000 34%,transparent 62%)"></div>`; }
      if (r.extra === "dot") { const spots = [[900, 1660, 150], [190, 330, 110], [900, 380, 210], [170, 1640, 170]], a = spots[(n + 3) % 4], z = spots[n % 4], c = contrast(m, f.bg) > 1.5 ? m : f.ink; js.push(tween(`#${id}-dt`, `x:${a[0]},y:${a[1]},scale:${a[2] / 200}`, `x:${z[0]},y:${z[1]},scale:${z[2] / 200}`, Math.min(0.8, len * 0.6), "power3.inOut", 0), ...sway(`#${id}-dt`, `y:${z[1]}`, `y:${z[1] - 34}`, 0.9, Math.min(0.8, len * 0.6), len)); out += `<div id="${id}-dt" style="position:absolute;left:-100px;top:-100px;width:200px;height:200px;border-radius:50%;background:radial-gradient(circle at 34% 28%,${mix(c, W, 0.5)},${c} 58%);box-shadow:0 0 90px ${rgba(c, 0.45)}"></div>`; }
      if (r.extra === "circles") out += [[900, 260, 560], [140, 1560, 420]].map(([x, y, s], i) => { js.push(...sway(`#${id}-ci${i}`, "scale:.94", "scale:1.06", 1.6, i * 0.2, len), tween(`#${id}-ci${i}`, "opacity:0", "opacity:1", 0.4, "none", 0)); return `<div id="${id}-ci${i}" style="position:absolute;left:${x - s / 2}px;top:${y - s / 2}px;width:${s}px;height:${s}px;border-radius:50%;border:3px solid ${rgba(f.ink, 0.16)};box-shadow:inset 0 0 0 46px ${f.bg},inset 0 0 0 49px ${rgba(f.ink, 0.12)}"></div>`; }).join("");
      if (r.extra === "bars") out += Array.from({ length: 5 }, (_, i) => { js.push(...sway(`#${id}-ba${i}`, `scaleY:${0.25 + ((i * 3 + n) % 5) * 0.12}`, `scaleY:${1 - ((i * 2 + n) % 4) * 0.14}`, 0.7 + (i % 3) * 0.16, 0, len)); return `<i id="${id}-ba${i}" style="position:absolute;bottom:0;left:${i * 216}px;width:216px;height:330px;background:${tint};opacity:${0.5 + (i % 2) * 0.35};transform-origin:50% 100%"></i>`; }).join("");
      if (r.extra === "frame") { js.push(`tl.fromTo("#${id}-fr",{strokeDashoffset:1},{strokeDashoffset:0,duration:${n3(Math.min(1.1, len * 0.7))},ease:"power2.inOut"},0);`); out += `<svg width="1080" height="1920" style="position:absolute;inset:0"><rect id="${id}-fr" x="40" y="40" width="1000" height="1840" rx="${rad}" pathLength="1" stroke-dasharray="1" fill="none" stroke="${contrast(m, f.bg) > 1.5 ? m : f.ink}" stroke-width="6"/></svg>`; }
      if (r.extra === "corners") out += [[60, 60, "M0 46V0H46"], [974, 60, "M0 0H46V46"], [60, 1814, "M0 0V46H46"], [974, 1814, "M46 0V46H0"]].map(([x, y, p], i) => { js.push(tween(`#${id}-co${i}`, `x:${i % 2 ? 60 : -60},opacity:0`, "x:0,opacity:1", d, "power3.out", 0.04 * i)); return `<svg id="${id}-co${i}" width="52" height="52" viewBox="-3 -3 52 52" style="position:absolute;left:${x}px;top:${y}px"><path d="${p}" fill="none" stroke="${f.ink}" stroke-width="6"/></svg>`; }).join("");
      if (r.extra === "shapes") { const spots = [[-180, 1360, 620], [760, -160, 560]], [x, y, s] = spots[n % 2]; js.push(tween(`#${id}-sh0`, `scale:.5,rotation:${n % 2 ? -30 : 30}`, "scale:1,rotation:0", d * 1.8, "power3.out", 0), tween(`#${id}-sh0`, "x:0", `x:${n % 2 ? -50 : 50}`, len, "none", 0)); out += `<div id="${id}-sh0" style="position:absolute;left:${x}px;top:${y}px;width:${s}px;height:${s}px;background:${tint};border-radius:${{ sharp: "0", soft: "90px", round: "50%" }[r.corner]}"></div>`; }
      return out;
    },
    joins: JOIN[r.join],
    css: (f, b) => { const c = card(f, b); return `${c.v}\n.card,.row,.bub{${c.css}}\n.card{border-radius:${r.layout === "disc" ? "50%" : rad + "px"}}\n.card.big,.card.note,.card.pic{border-radius:${rad}px;background:#fff;--ct:${NIGHT};--cm:#5A6275;--bad:${GREY};--good:${seen(good(b), W)}}\n.row{border-radius:${Math.min(rad, 30)}px}.bub{border-radius:${rad ? `${rad}px ${rad}px ${rad}px 6px` : "0"}}.bub.me{--ct:${on(main(b))};--cm:${on(main(b))};background:${main(b)};color:${on(main(b))};border-radius:${rad ? `${rad}px ${rad}px 6px ${rad}px` : "0"}${contrast(main(b), f.bg) < 1.5 ? ";box-shadow:inset 0 0 0 3px #fff" : ""}}
.tag,.lab b,.tb{border-radius:${Math.min(rad, 18)}px}.say.b{border-radius:${Math.min(rad, 24)}px${under ? ";padding:0 .02em;background:none!important;line-height:1" : ""}}${r.mark === "slant" ? "\n.say.b,.sl{font-weight:400!important;font-style:italic;letter-spacing:-.035em}.say{word-spacing:.03em}.say.b{line-height:1.08}" : ""}${r.mark === "serif" ? `\n.say.b,.sl{font-family:"Quote",${T.css},"Hindi",serif!important;font-weight:400!important;font-style:italic!important;letter-spacing:-.045em!important;color:${f.ink}!important;word-spacing:.06em}.say.b{line-height:.94}.sl{font-size:1.07em}` : ""}.stmp{border-radius:${Math.min(rad, 24)}px}${r.letters === "poster" || r.letters === "narrow" ? "\n.say{line-height:1.02}" : ""}`; },
    word: WORD[r.words], row: (s, t, i) => WAY[r.things][0](s, t, 0, i % 2 ? 1 : -1), ways: WAY[r.things],
    idle: (s, t, end) => (r.feel === "quick" ? [] : sway(s, "y:0", `y:${r.feel === "smooth" ? -10 : -16}`, r.feel === "smooth" ? 1.4 : 0.8, t + d * 1.4, end)),
    cam: { near: r.feel === "smooth" ? 0.03 : 0.06, drift: 0.03, time: r.feel === "smooth" ? 0.6 : 0.22, ease: r.feel === "smooth" ? "power2.inOut" : "power3.out" },
    inks: (b) => { const m = main(b), full = r.icons === "full"; return { M: m, D: darkOf(b), T: mix(m, W, 0.8), W, R: GREY, G: seen(good(b), W), A: full ? "#F59E0B" : beside(b), Y: full ? "#FFD36A" : mix(beside(b), W, 0.45), S: full ? "#AEB8CC" : mix(darkOf(b), W, 0.68), B: full ? "#8A5A33" : mix(m, darkOf(b), 0.5), C: full ? "#A9713F" : mix(m, W, 0.42) }; },
    art: (s) => s, tag,
    caps: (cl, b) => `${capBox(cl)}${r.guide === "trail" ? "\n.g,.g.over{bottom:345px;top:auto}" : ""}\n.g.f-pic span{background:#fff;color:${NIGHT};padding:.22em .6em .3em;border-radius:${Math.min(rad, 18)}px;box-shadow:0 10px 30px -14px rgba(8,12,30,.5)}\n.g{color:#fff;font-weight:700}\n.g.f-light,.g.f-pale{color:${NIGHT}}${r.tone === "light" ? `\n.g.f-glow{color:${NIGHT}}` : ""}${on(main(b)) === W ? "" : `\n.g.f-blue,.g.f-burst${r.tone === "brand" || r.tone === "mixed" ? ",.g.f-glow" : ""}{color:${NIGHT}}`}\n.g i{${r.mark === "box" ? `background:currentColor;padding:0 .22em .06em;border-radius:${Math.min(rad, 14)}px` : "text-decoration:underline;text-decoration-thickness:.09em;text-underline-offset:.16em"}}${r.mark === "box" ? `\n.g i{background:#fff;color:${NIGHT}}\n.g.f-light i,.g.f-pale i{background:${NIGHT};color:#fff}` : ""}${r.caption === "plain" ? "" : `\n.g b{font-weight:inherit;display:inline-block;opacity:.38;padding:.02em .16em .1em;margin:0 -.03em;border-radius:${Math.min(rad, 16)}px}`}${r.caption === "pill" ? `\n.g span{display:inline-block;background:#15171E!important;color:#fff!important;padding:.2em .6em .28em;border-radius:${rad ? 60 : 0}px;box-shadow:0 0 0 2px rgba(255,255,255,.1),0 18px 40px -20px rgba(8,12,30,.6)}` : ""}`,
    capIn: (s, t) => [tween(s, "y:14", "y:0", 0.16, "power3.out", t)],
    face: (html) => html, edge: () => "",
    frame: r.frame, stand: r.stand, edge2: (f, b) => (contrast(main(b), f.bg) > 1.35 ? main(b) : f.dark ? mix(main(b), W, 0.82) : darkOf(b)),
    strike: r.wrong === "strike" ? (b) => main(b) : undefined, topLogo: r.top === "logo",
    slant: r.mark === "slant" || r.mark === "serif", quote: r.mark === "serif",
    solid: r.objects === "solid" ? (f, b) => { const m = main(b), clear = contrast(m, f.bg) > 1.5; return clear ? { a: m, b: beside(b), w: W, k: NIGHT } : { a: W, b: beside(b), w: mix(m, W, 0.72), k: mix(m, NIGHT, 0.5) }; } : undefined, caption: r.caption === "plain" ? undefined : r.caption, guide: r.guide === "none" ? undefined : r.guide, screen: r.screen === "none" ? undefined : r.screen,
    photo: { cut: r.photo !== "framed", stand: r.photo === "stand", css: r.photo === "mono" || r.photo === "stand" ? "filter:grayscale(1) contrast(1.18)" : "", behind: (id, f, b, js, len) => {
      if (r.photo === "framed") return ""; const m = main(b), c = contrast(m, f.bg) > 1.5 ? (r.photo === "mono" ? m : mix(f.bg, m, 0.3)) : mix(f.bg, f.ink, 0.16);
      js.push(tween(`#${id}-bh`, "scale:0", "scale:1", d * 1.2, r.feel === "bouncy" ? "back.out(1.5)" : "power3.out", 0.02), tween(`#${id}-bh`, "rotation:0", `rotation:${r.corner === "sharp" ? 3 : 8}`, len, "none", 0)); return `<div id="${id}-bh" style="position:absolute;left:50%;top:54%;width:680px;height:680px;margin:-340px 0 0 -340px;background:${c};border-radius:${{ sharp: "0", soft: "80px", round: "50%" }[r.corner]}"></div>`; } },
    end: { floor: { light: "blue", dark: "night", brand: "light", mixed: "burst" }[r.tone], light: r.tone === "brand", css: (f, b) => { const c = contrast(main(b), f.bg) > 1.6 ? main(b) : f.dark ? W : NIGHT; return `#end-all{background:${f.bg}}\n.in{color:${f.ink};zoom:${Math.min(1.7, 0.76 / T.wide).toFixed(2)}}\n.btn{background:${c};color:${on(c)};border-radius:${rad}px;font-family:${T.css.replace(/"/g, "'")},'Hindi',sans-serif}`; }, ask: (t) => t, js: [tween("#end-ft", "y:60,opacity:0", "y:0,opacity:1", d, ease, 0), tween("#end-ask", r.feel === "bouncy" ? "scale:.4,opacity:0" : "y:70,opacity:0", r.feel === "bouncy" ? "scale:1,opacity:1" : "y:0,opacity:1", d, ease, 0.22)] },
    logo: () => ({ light: false, css: `background:#fff;border-radius:${Math.min(rad, 18)}px` }),
  };
}
