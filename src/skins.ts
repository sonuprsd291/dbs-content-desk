// How a video looks and moves in each world: ground, letters, cards, captions, cuts, opening and end. No two worlds share a material or a movement.
import { contrast, darkOf, mix, type Brand } from "./design.ts";
import type { Look } from "./look.ts";
import { KERN, LEFT, RIGHT, capSize } from "./lettering.ts";
import { motion } from "./motion.ts";

/** One background with the colours that can be read on it. */
export type Floor = { name: string; bg: string; ink: string; soft: string; box: string; onBox: string; line: string; dark: boolean };
export type Draw = { f: Floor; b: Brand; id: string; n: number; len: number; js: string[] };
type Tag = { bg: string; fg: string };
type Join = (all: string) => string[];
export type Skin = {
  id: string; kind: number;
  /** The big letters: width of one letter in parts of its height, and how much larger narrow letters may be. */
  type: { css: string; wide: number; big: number; strong: number; quiet: number; space: string };
  /** Labels, cards and captions of a brand without its own font. */
  text?: string;
  /** Corners of pictures and frames. */
  rad: number;
  /** Motion graphics: how a scene lies in the picture, where its words stand, and the colour around it. */
  frame?: "full" | "window" | "side" | "base"; stand?: "middle" | "top" | "bottom"; edge2?: (f: Floor, b: Brand) => string;
  floors: (b: Brand) => Record<string, Floor>;
  moods: Record<string, string[]>;
  ground: (f: Floor, b: Brand) => string;
  /** The layer that drifts slowly behind everything. */
  tex: (f: Floor, b: Brand) => string;
  /** How far that layer moves in a second. */
  drift: number;
  /** How several cards share the picture. "grid" is the plain one. */
  cards: "grid" | "fan" | "line" | "panel" | "sheet" | "shelf" | "stem" | "pile" | "disc" | "tiles";
  /** What the cards hang on or stand on. y is the top of each row, H the height of all. */
  rig?: (d: { id: string; w: number; s: number; H: number; rows: number[]; js: string[]; until: number; b: Brand; f: Floor }) => string;
  /** How far a step stands to the side of the one before. */
  step?: (i: number, n: number) => number;
  /** Headlines, captions and the opening begin at the left. */
  left?: boolean;
  /** Something that follows the last word of a headline. */
  tail?: (id: string, js: string[], len: number) => string;
  /** Things that live at the edges. */
  deco: (d: Draw) => string;
  /** How a new scene comes in. */
  joins: Join[];
  css: (f: Floor, b: Brand) => string;
  word: (sel: string, t: number, i: number) => string[];
  row: (sel: string, t: number, i: number) => string[];
  /** How a card arrives. */
  ways: ((sel: string, t: number, tilt: number, side: number) => string[])[];
  /** Which of them land with a thud. */
  thuds: number[];
  /** Labels and marks. With c the thing is placed by its middle. */
  pop: (sel: string, t: number, c?: boolean) => string[];
  /** The box behind a strong word. */
  box: { d: number; ease: string };
  /** A coloured edge around a card. */
  ring: (c: string, w: number) => string;
  /** What leads from one step to the next. */
  link: (g: string, down: boolean, f: Floor, b: Brand) => string;
  /** What it does while it stands there. */
  idle: (sel: string, t: number, end: number, tilt: number) => string[];
  cam: { near: number; drift: number; time: number; ease: string };
  shake: number;
  inks: (b: Brand) => Record<string, string>;
  art: (svg: string, b: Brand) => string;
  tag: (m: string, f: Floor, b: Brand) => Tag;
  /** A strong word has a line under it in place of a box. */
  under?: boolean;
  /** How that line looks. Nothing here means a thin line under the word. */
  strip?: (c: string, f: Floor, b: Brand) => string;
  /** A photo is cut out and stands free, without a frame. */
  /** A wrong word is not red: a line in this colour goes through it. */
  strike?: (b: Brand) => string;
  /** The logo is small at the top of every scene. */
  topLogo?: boolean;
  /** Strong words are light and slanted beside bold ones. */
  slant?: boolean;
  /** Those words are a thin serif, in the ink of the scene. */
  quote?: boolean;
  /** Icons are 3D objects in these colours: body, second colour, light and dark. */
  solid?: (f: Floor, b: Brand) => { a: string; b: string; w: string; k: string };
  /** Captions follow the voice word by word. */
  caption?: "spoken" | "pill";
  /** Shows how far the story is. */
  guide?: "line" | "steps" | "trail";
  /** Messages, lists and searches happen on a screen. */
  screen?: "phone" | "window";
  photo?: { cut: boolean; /** Large, on the bottom edge of the picture. */ stand?: boolean; css: string; behind: (id: string, f: Floor, b: Brand, js: string[], len: number) => string };
  caps: (l: Look, b: Brand) => string;
  capIn: (sel: string, t: number) => string[];
  face: (html: string, b: Brand, f: Floor, js: string[], len: number) => string;
  /** The portrait stands below the words. */
  low: boolean;
  /** The words of the opening. They are there in the first picture and only settle. */
  first: (sel: string, t: number, c?: boolean) => string[];
  /** What frames a filmed scene. */
  edge: (b: Brand, id: string, js: string[], len: number) => string;
  end: { floor: string; css: (f: Floor, b: Brand) => string; ask: (t: string) => string; js: string[]; light: boolean };
  /** The small logo in the corner, and whether it is the version for dark. */
  logo: (b: Brand, light: boolean) => { light: boolean; css: string };
};

export const W = "#FFFFFF", NIGHT = "#0E0F13", RED = "#E5322D", GREEN = "#0FA873", AMBER = "#F59E0B";
export const on = (c: string, light = W, dark = NIGHT) => (contrast(c, light) >= 3 ? light : dark);
export const n3 = (v: number) => Math.round(v * 1000) / 1000, n1 = (v: number) => Math.round(v * 10) / 10;
export const tween = (sel: string, a: string, z: string, d: number, ease: string, t: number, late = false) => `tl.fromTo("${sel}",{${a}},{${z},duration:${n3(d)},ease:"${ease}"${late ? ",immediateRender:false" : ""}},${n3(t)});`;
/** To and fro until the end. */
export const sway = (sel: string, a: string, z: string, half: number, t: number, end: number, ease = "sine.inOut") => (end - t > half ? [`tl.fromTo("${sel}",{${a}},{${z},duration:${half},repeat:${Math.max(0, Math.floor((end - t) / half) - 1)},yoyo:true,ease:"${ease}",immediateRender:false},${n3(t)});`] : []);
export const image = (w: number, h: number, body: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'>${body}</svg>`)}")`;
export const rgba = (c: string, a: number) => `rgba(${[1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).join(",")},${a})`;
export const poly = (p: [number, number][]) => `polygon(${p.map(([x, y]) => `${n1(x)}% ${n1(y)}%`).join(",")})`;
const put = (html: string, x: number, y: number, w: number, h: number, gid = "", more = "") => `<div${gid ? ` id="${gid}"` : ""} style="position:absolute;left:${n1(x)}px;top:${n1(y)}px;width:${n1(w)}px;height:${n1(h)}px;${more}">${html}</div>`;
export const floor = (name: string, bg: string, light: string, dark: string, boxes: string[]): Floor => { const night = contrast(bg, light) >= contrast(bg, dark), ink = night ? light : dark, box = boxes.find((c) => contrast(c, bg) >= 2.2) ?? ink; return { name, bg, ink, soft: mix(ink, bg, 0.26), box, onBox: contrast(box, light) >= 3 ? light : dark, line: rgba(ink, night ? 0.13 : 0.1), dark: night }; };
/** The brand colour, strong enough to stand behind white letters. */
export const strongOf = (b: Brand) => (contrast(b.main, W) >= 3 ? b.main : mix(b.main, darkOf(b), 0.35));
/** A white highlight colour is right on the dark parts of a brand, but a drawing on white paper would lose its light parts. */
export const pale = (b: Brand) => /^#[0-9a-f]{6}$/i.test(b.accent) && contrast(b.accent, "#FFFFFF") < 1.2;
export const second = (b: Brand) => (pale(b) ? mix(b.main, "#FFFFFF", 0.42) : /^#[0-9a-f]{6}$/i.test(b.accent) && contrast(b.accent, b.main) > 1.25 ? b.accent : mix(b.main, "#FFC94D", 0.7));
/** The same colour, light enough to glow on black. */
const lit = (c: string, bg = NIGHT, least = 5) => { let k = 0, out = c; while (contrast(out, bg) < least && k < 1) out = mix(c, W, (k += 0.08)); return out; };
const MOOD = { problem: ["night", "blue", "deep"], answer: ["light", "blue"], brand: ["burst", "blue"], neutral: ["blue", "light", "deep"] };
const tags = (light: string, dark: string, bad = RED, good = GREEN) => (m: string, f: Floor): Tag => (m === "bad" ? { bg: bad, fg: W } : m === "good" ? { bg: good, fg: W } : m === "key" ? { bg: f.box, fg: f.onBox } : f.dark ? { bg: light, fg: dark } : { bg: dark, fg: light });
/** Colours of what is written on a card. */
export const vars = (ct: string, cm: string, bad = RED, good = GREEN) => `.box,.hk,.in,.tt,.nn{--ct:${ct};--cm:${cm};--bad:${bad};--good:${good}}`;
export const capBox = (l: Look) => `.g{position:absolute;left:${LEFT}px;right:${RIGHT}px;${l.place === "top" ? "top:250px" : l.place === "middle" ? "bottom:760px" : "bottom:400px"};text-align:center;font-weight:700;font-size:${capSize(l)}px;${KERN};line-height:1.3;letter-spacing:-.02em;color:#fff;opacity:0}
.g.over{bottom:400px;top:auto}
.g.f-film{bottom:325px;top:auto}
.g i{font-style:normal}`;
const evens = (n: number, f: (i: number) => [number, number]) => Array.from({ length: n }, (_, i) => f(i));
/** An edge that waves, moving over the whole picture. */
export const wave = (from: "left" | "bottom", at: number, high: number, waves: number, phase = 0) => { const p = evens(25, (i) => { const k = i / 24, d = Math.sin(k * Math.PI * 2 * waves + phase) * high; return from === "left" ? [at + d, k * 100] : [k * 100, at + d]; }); return poly(from === "left" ? [[-60, 0], ...p, [-60, 100]] : [...p, [100, 200], [0, 200]]); };
export const cuts = (sel: string, a: string, z: string, d: number, ease: string) => `${tween(sel, `clipPath:"${a}"`, `clipPath:"${z}"`, d, ease, 0)}tl.set("${sel}",{clipPath:"none"},${n3(d + 0.01)});`;

/** One small move in: from, to, seconds, ease. */
export const small = (a: string, z: string, d: number, ease: string) => (sel: string, t: number, c = false) => [tween(sel, `${c ? "xPercent:-50," : ""}${a}`, `${c ? "xPercent:-50," : ""}${z}`, d, ease, t)];
/** The picture between two steps, turned when they stand below each other. */
export const step = (g: string, down: boolean, body: string, more = "") => `<svg width="80" height="72" viewBox="0 0 80 72" style="flex:none;overflow:visible"><g id="${g}-a" ${more}>${down ? `<g transform="rotate(90 40 36)">${body}</g>` : body}</g></svg>`;

// ---------- toy: soft toys, bouncing ----------
const FONT: Record<Look["type"], { css: string; wide: number }> = { weights: { css: '"Brand"', wide: 0.62 }, serif: { css: '"Playfair Display","Brand"', wide: 0.6 }, condensed: { css: '"Narrow","Brand"', wide: 0.5 }, heavy: { css: '"Archivo Black","Brand"', wide: 0.72 }, hand: { css: '"Hand","Brand"', wide: 0.58 }, mono: { css: '"Space Mono","Brand"', wide: 0.64 } };
const RAD = { sharp: 4, soft: 26, round: 48 };
function toy(l: Look, kind: number): Skin {
  const r = RAD[l.shape], blur = (s: string, d: number, t: number) => tween(s, 'filter:"blur(16px)"', 'filter:"blur(0px)"', d, "power2.out", t);
  const fly = (a: string, d: number, ease: string) => (s: string, t: number, tilt: number, side: number) => [tween(s, `${a.replace("SIDE", String(side)).replace("FAR", String((side || 220) * 4)).replace("TURN", String(side < 0 ? -1 : 1)).replace(/rotation:\[(-?\d+)\]/, (_, k) => `rotation:${tilt + Number(k) * (side < 0 ? -1 : 1)}`)},opacity:0`, `y:0,x:0,rotation:${tilt},scale:1,opacity:1`, d, ease, t), blur(s, d * 0.6, t)];
  const zig = (y: number) => `polygon(${[...Array.from({ length: 13 }, (_, i) => `${n3((i * 100) / 12)}% ${y + (i % 2 ? 4 : 0)}%`), "100% 130%", "0% 130%"].join(",")})`;
  return {
    id: "toy", kind, cards: "grid", type: { ...FONT[l.type], big: 1, strong: 800, quiet: 600, space: l.type === "weights" ? "-.03em" : "-.01em" }, rad: r, moods: MOOD, low: false, drift: 70, thuds: [2], pop: small("scale:0", "scale:1", 0.24, "back.out(2.2)"), box: { d: 0.2, ease: "power4.out" }, first: small("scale:.92", "scale:1", 0.32, "back.out(1.6)"),
    ring: (c, w) => `box-shadow:0 0 0 ${w}px ${c},0 34px 60px -22px rgba(3,8,30,.5)`,
    link: (g, down, f) => `<svg width="80" height="72" viewBox="0 0 80 72" style="flex:none"><path id="${g}-a" d="${down ? "M40 6v56M22 46l18 18 18-18" : "M10 36h58M50 18l18 18-18 18"}" pathLength="1" stroke-dasharray="1" fill="none" stroke="${f.ink}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    floors: (b) => {
      const strong = contrast(b.main, W) >= 3.5, blue = strong ? b.main : darkOf(b), deep = mix(darkOf(b), "#05070F", 0.15), pop = strong ? W : b.main, tag = contrast(b.main, NIGHT) >= 2.2 ? b.main : mix(b.main, W, 0.3), dayBox = strong ? b.main : deep;
      const make = (name: string, bg: string, box: string, dark: boolean): Floor => ({ name, bg, ink: dark ? W : NIGHT, soft: dark ? "rgba(255,255,255,.78)" : "#4A5468", box, onBox: box === W ? blue : on(box), line: dark ? "rgba(255,255,255,.13)" : mix(b.main, W, 0.86), dark });
      return { blue: make("blue", blue, pop, true), glow: make("glow", mix(blue, deep, 0.35), pop, true), night: make("night", NIGHT, tag, true), deep: make("deep", deep, pop, true), light: make("light", mix(b.main, W, 0.94), dayBox, false), pale: make("pale", "#FBFCFE", dayBox, false), burst: make("burst", blue, pop, true) };
    },
    ground: (f) => (f.name === "glow" || f.name === "blue" ? `radial-gradient(circle at 50% 38%,${mix(f.bg, W, f.name === "glow" ? 0.2 : 0.08)} 0,${f.bg} 46%,${mix(f.bg, "#05070F", 0.38)} 100%)` : f.name === "deep" ? `linear-gradient(${f.bg},${mix(f.bg, "#05070F", 0.55)})` : f.bg),
    tex: (f) => (l.ground === "dots" ? `background-image:radial-gradient(${f.line} 5px,transparent 5.5px);background-size:60px 60px` : l.ground === "lines" ? `background-image:linear-gradient(${f.line} 3px,transparent 3px);background-size:100% 104px` : l.ground === "grid" || l.ground === "paper" ? `background-image:linear-gradient(${f.line} 2px,transparent 2px),linear-gradient(90deg,${f.line} 2px,transparent 2px);background-size:120px 120px` : ""),
    // A few soft balls float past at their own speed, so the picture has depth.
    deco: ({ f, id, n, len, js }) => { const far = Math.min(420, 60 + len * 70); return n % 3 === 0 ? "" : [[[-60, 1500, 150], [985, 520, 110]], [[960, 1380, 170], [-50, 300, 100]], [[-80, 820, 130], [900, 1640, 190]], [[1000, 900, 120], [120, 1700, 160]]][n % 4].map(([x, y, s], i) => { js.push(`tl.fromTo("#${id}-o${i}",{y:0,rotation:0},{y:${n3((i % 2 ? 1 : -1) * (far + 60 * i))},rotation:${n % 2 ? 50 : -50},duration:${n3(len)},ease:"none"},0);`); return `<div id="${id}-o${i}" style="position:absolute;left:${x}px;top:${y}px;width:${s}px;height:${s}px;border-radius:${l.shape === "sharp" ? "18%" : "50%"};background:radial-gradient(circle at 34% 30%,${mix(f.bg, W, f.dark ? 0.16 : 0.6)},${f.dark ? mix(f.bg, W, 0.04) : mix(f.bg, f.box, 0.06)})"></div>`; }).join(""); },
    joins: [(a) => [cuts(a, "circle(0% at 50% 46%)", "circle(125% at 50% 46%)", 0.42, "power3.inOut")], (a) => [cuts(a, zig(112), zig(-12), 0.42, "power3.inOut")], (a) => [tween(a, "y:1920", "y:0", 0.38, "power4.out", 0)], (a) => [tween(a, 'scale:1.5,opacity:0,filter:"blur(30px)"', 'scale:1,opacity:1,filter:"blur(0px)"', 0.34, "power3.out", 0)], (a) => [cuts(a, "polygon(0% 0%,0% 0%,-45% 100%,-45% 100%)", "polygon(0% 0%,150% 0%,105% 100%,-45% 100%)", 0.38, "power3.inOut")], (a) => [tween(a, "x:1080,rotation:8", "x:0,rotation:0", 0.36, "power4.out", 0)]],
    css: () => `${vars(NIGHT, "#4A5468")}
.card{background:#fff;border-radius:${r}px;box-shadow:0 34px 60px -22px rgba(3,8,30,.5),0 6px 16px rgba(3,8,30,.14)}
.card.big{border-radius:48px}
.stmp{background:#fff;border:16px solid;border-radius:26px}
.say.b{border-radius:${r * 0.7}px}
.tag{border-radius:${r * 0.45}px;box-shadow:0 10px 22px -8px rgba(3,8,30,.45)}
.lab b{border-radius:${r * 0.6}px;box-shadow:0 14px 26px -10px rgba(3,8,30,.5)}
.find{border-radius:80px!important}
.bub{background:#fff;color:${NIGHT};border-radius:42px 42px 42px 10px;box-shadow:0 20px 40px -22px rgba(3,8,30,.5)}.bub.me{background:#D8FBD9;border-radius:42px 42px 10px 42px}
.row{background:#fff;border-radius:${r * 0.8}px;box-shadow:0 22px 40px -20px rgba(3,8,30,.45)}
.tb{background:${W};color:${NIGHT};border-radius:${Math.min(26, Math.max(10, r))}px;box-shadow:0 20px 44px -18px rgba(3,8,30,.5)}`,
    word: (s, t) => [`tl.fromTo("${s}",{x:-70,opacity:0,filter:"blur(14px)"},{x:0,opacity:1,filter:"blur(0px)",duration:.24,ease:"power3.out"},${t});`],
    row: (s, t, i) => [`tl.fromTo("${s}",{x:${i % 2 ? 420 : -420},rotation:${i % 2 ? 7 : -7},opacity:0},{x:0,rotation:0,opacity:1,duration:.34,ease:"back.out(1.3)"},${t});`, `tl.fromTo("${s}",{filter:"blur(14px)"},{filter:"blur(0px)",duration:.2,ease:"power2.out"},${t});`],
    ways: [fly("y:190,x:SIDE,rotation:[16],scale:.72", 0.44, "back.out(1.45)"), fly("y:-900,x:0,rotation:[-24],scale:1", 0.55, "bounce.out"), fly("y:0,x:0,rotation:[10],scale:2.6", 0.26, "power4.in"), fly("y:80,x:FAR,rotation:[70],scale:.9", 0.46, "back.out(1.2)")],
    idle: (s, t, end, tilt) => (end - t > 1.3 ? [`tl.fromTo("${s}",{y:0},{y:-16,rotation:${n3(tilt * 0.4)},duration:.62,repeat:${Math.max(0, Math.floor((end - t - 0.56) / 0.62) - 1)},yoyo:true,ease:"sine.inOut",immediateRender:false},${n3(t + 0.56)});`] : []),
    cam: { near: 0.07, drift: 0.025, time: 0.12, ease: "power3.out" }, shake: 1,
    inks: (b) => ({ M: b.main, D: darkOf(b), T: mix(b.main, W, 0.84), W, R: RED, G: GREEN, A: AMBER, Y: "#FFD36A", S: "#AEB8CC", B: "#8A5A33", C: "#A9713F" }), art: (s) => s, tag: tags(W, NIGHT),
    caps: (l, b) => { const F = toy(l, kind).floors(b), pill = (sel: string, bg: string, fg: string) => `${sel} i{background:${bg};color:${fg}}`; return `${capBox(l)}
.g{text-shadow:0 3px 14px rgba(0,0,0,.55)}.g.over{text-shadow:none}
.g.f-film span{display:inline-block;background:${W};color:${NIGHT};padding:.26em .6em .36em;border-radius:${Math.min(26, Math.max(10, r))}px;box-shadow:0 18px 40px -16px rgba(3,8,30,.5)}
.g.f-talk span{background:${NIGHT};color:${W}}
.g i{text-shadow:none;padding:.02em .26em .08em;border-radius:.42em}
${pill(".g", W, contrast(b.main, W) >= 3 ? b.main : NIGHT)}
${Object.values(F).map((f) => `.g.f-${f.name}{color:${f.ink}}\n${pill(`.g.f-${f.name}`, f.name === "night" ? RED : f.box, f.name === "night" ? W : f.onBox)}`).join("\n")}
${pill(".g.f-grey", RED, W)}
${pill(".g.f-film", b.main, on(b.main))}`; },
    capIn: (s, t) => [`tl.fromTo("${s}",{y:18,scale:.94},{y:0,scale:1,duration:.12,ease:"power3.out"},${n3(t)});`],
    face: (html, b, _f, js, len) => { js.push(...sway("#hook-fc", "rotation:-3,y:0", "rotation:2,y:-18", 0.5, 0, len)); return `<div id="hook-fc" style="position:relative;width:760px;height:700px;flex:none"><div style="position:absolute;left:60px;top:60px;width:640px;height:640px;border-radius:50%;background:${mix(b.main, W, 0.3)}"></div><div style="position:absolute;inset:0;display:flex;justify-content:center;align-items:flex-end;clip-path:path('M-60 -200H820V380H700A320 320 0 0 1 60 380H-60Z')">${html}</div></div>`; },
    edge: () => "",
    end: { floor: "night", light: false, css: (_f, b) => `#end-all{background:${NIGHT}}\n.in{color:#fff}.in p{color:#C9CFDB}\n.btn{background:${b.main};color:${on(b.main)};border-radius:90px}`, ask: (t) => `${t}&nbsp;→`, js: [`tl.fromTo("#end-ft",{scale:.8,opacity:.6},{scale:1,opacity:1,duration:.3,ease:"back.out(1.5)"},0);`, `tl.fromTo("#end-ask",{scale:0},{scale:1,duration:.36,ease:"back.out(1.7)"},.35);`, `tl.to("#end-ask",{scale:1.05,duration:.35,repeat:3,yoyo:true,ease:"sine.inOut"},.9);`] },
    logo: (_b, light) => ({ light, css: `border-radius:14px;background:${light ? "rgba(10,14,28,.62)" : W}` }),
  };
}


/** The look of the world this brand lives in. */
export function skinOf(l: Look): Skin {
  const K = l.motion ? motion(l) : toy(l, 0), made = K.floors;
  // Whatever the brand colour is, words stay easy to read on it.
  const firm = (f: Floor): Floor => { let bg = f.bg; for (let i = 0; i < 14 && contrast(f.ink, bg) < 4.6; i++) bg = mix(bg, contrast(f.ink, "#000000") > contrast(f.ink, W) ? "#000000" : W, 0.05); return bg === f.bg ? f : { ...f, bg }; };
  return { ...K, floors: (b) => Object.fromEntries(Object.entries(made(b)).map(([n, f]) => [n, firm(f as Floor)])) as ReturnType<Skin["floors"]> };
}
