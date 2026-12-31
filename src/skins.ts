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
  /** Captions follow the voice word by word. */
  caption?: "spoken" | "pill";
  /** Shows how far the story is. */
  guide?: "line" | "steps";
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

// ---------- fold: cut and folded paper, on hinges ----------
const fan = (s: number, a: string, z: string, mid: string) => { const n = 18, p = (i: number, r: number) => { const w = (i * Math.PI) / n; return `${n1(100 + Math.cos(w) * r)} ${n1(100 + Math.sin(w) * r)}`; }; return `<svg viewBox="-6 -6 212 212" width="${s}" height="${s}" style="overflow:visible;filter:drop-shadow(0 10px 8px rgba(20,12,4,.28))">${Array.from({ length: n * 2 }, (_, i) => `<path d="M100 100L${p(i, i % 2 ? 100 : 92)}L${p(i + 1, i % 2 ? 92 : 100)}Z" fill="${i % 2 ? a : z}"/>`).join("")}<circle cx="100" cy="100" r="17" fill="${mid}"/></svg>`; };
const plane = (s: number, a: string, m: string, z: string) => `<svg viewBox="0 0 200 120" width="${s}" style="overflow:visible;filter:drop-shadow(0 14px 8px rgba(20,12,4,.25))"><path d="M200 8L0 48l58 20z" fill="${a}"/><path d="M200 8L58 68l8 44z" fill="${z}"/><path d="M200 8L66 112l30-34z" fill="${m}"/><path d="M200 8L96 78l46 28z" fill="${a}"/></svg>`;
const hills = (w: number, h: number, waves: number, phase: number, c: string) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block;overflow:visible;filter:drop-shadow(0 -8px 9px rgba(20,12,4,.24))"><path d="M0 ${h}${Array.from({ length: 41 }, (_, i) => `L${n1((i * w) / 40)} ${n1(h * 0.32 + Math.sin((i / 40) * Math.PI * 2 * waves + phase) * h * 0.24)}`).join("")}L${w} ${h}Z" fill="${c}"/></svg>`;
const SHEET = "#FFFDF6", SEPIA = "#241A12";
function fold(l: Look, kind: number): Skin {
  const hinge = (a: string, z: string, origin: string) => (s: string, t: number, tilt: number) => [`tl.set("${s}",{transformOrigin:"${origin}",transformPerspective:1300},0);`, tween(s, `${a},rotation:${n1(tilt * 0.4)},opacity:0`, `${z},rotation:${n1(tilt * 0.4)}`, 0.5, "back.out(1.5)", t), tween(s, "opacity:0", "opacity:1", 0.06, "none", t)];
  const slats = (k: number) => poly(evens(7, (i) => [i, 0]).flatMap(([i]) => { const x = (i * 100) / 7, e = x + (k * 100.6) / 7; return [[x, 0], [e, 0], [e, 100], [x, 100], [x, 0]] as [number, number][]; }));
  const strip = kind === 1 ? "polygon(0 0,100% 0,97.6% 50%,100% 100%,0 100%,2.4% 50%)" : kind === 2 ? "polygon(1.4% 0,100% 7%,98.8% 100%,0 92%)" : "polygon(0 6%,100% 0,98.8% 94%,1% 100%)";
  const paper = (b: Brand) => mix(b.main, SHEET, 0.86), cut = kind === 1 ? "drop-shadow(0 12px 0 rgba(20,12,4,.2))" : "drop-shadow(0 3px 0 rgba(60,40,10,.2)) drop-shadow(0 22px 15px rgba(20,12,4,.28))";
  const T = [{ css: '"League Gothic","Brand"', wide: 0.405, big: 1.45, strong: 400, quiet: 400, space: ".005em" }, { css: '"Archivo Black","Brand"', wide: 0.7, big: 0.96, strong: 400, quiet: 400, space: "-.03em" }, { css: '"Outfit","Brand"', wide: 0.6, big: 1.02, strong: 900, quiet: 700, space: "-.03em" }][kind];
  return {
    id: "fold", kind, cards: "fan", left: kind === 1, step: (i) => (i % 2 ? 72 : -72), type: T, text: ["Outfit", "Lato", "Outfit"][kind], rad: 4, low: kind === 1, drift: 0, thuds: [], pop: small("rotationX:-95,transformPerspective:700,opacity:0", "rotationX:0,opacity:1", 0.3, "back.out(1.8)"), box: { d: 0.25, ease: "power3.out" }, first: small('rotationX:-38,transformPerspective:900,transformOrigin:"50% 0%"', "rotationX:0", 0.42, "back.out(1.8)"),
    ring: (c, w) => `border-bottom:${w * 2}px solid ${c}`,
    link: (g, down, f, b) => { const c = f.box === SHEET ? second(b) : f.box; return step(g, down, `<path d="M4 24h36v24H4z" fill="${c}"/><path d="M40 24L28 36l12 12z" fill="${mix(c, NIGHT, 0.3)}"/><path d="M34 8l42 28-42 28z" fill="${c}"/><path d="M34 36h42L34 64z" fill="${mix(c, NIGHT, 0.14)}"/>`); },
    moods: { problem: ["night", "blue", "deep"], answer: ["light", "burst"], brand: ["burst", "blue"], neutral: ["burst", "light", "blue"] },
    floors: (b) => { const m = strongOf(b), d = darkOf(b), s = second(b), F = (n: string, bg: string, ...box: string[]) => floor(n, bg, SHEET, SEPIA, [...box, SHEET, m, SEPIA]); return { blue: F("blue", m, SHEET), glow: F("glow", mix(m, d, 0.18), SHEET), night: F("night", mix(d, "#1B1510", 0.62), s), deep: F("deep", mix(d, "#1B1510", 0.2), s), light: F("light", mix(m, "#FFF6E4", 0.9), m), pale: F("pale", SHEET, m), burst: F("burst", s, contrast(s, m) > 2.4 ? m : d) }; },
    // Wide pleats, light and dark by turns, as on a sheet that was folded and opened again.
    ground: (f) => `${kind === 0 ? "linear-gradient(112deg,rgba(255,255,255,.09) 0 34%,transparent 34.1%),linear-gradient(68deg,transparent 0 63%,rgba(0,0,0,.075) 63.1%)" : kind === 1 ? "repeating-linear-gradient(0deg,rgba(255,255,255,.06) 0 240px,rgba(0,0,0,.055) 240px 480px)" : "repeating-linear-gradient(90deg,rgba(255,255,255,.06) 0 135px,rgba(0,0,0,.05) 135px 270px)"},${f.bg}`,
    tex: () => "",
    deco: ({ f, b, id, n, len, js }) => {
      const s = second(b), a = f.dark ? mix(f.bg, W, 0.24) : mix(b.main, W, 0.42), z = f.dark ? mix(f.bg, W, 0.1) : mix(b.main, W, 0.62), c = contrast(s, f.bg) > 1.4 ? s : mix(b.main, W, 0.3), c2 = mix(c, NIGHT, 0.18);
      if (kind === 0) return [[-150, -60, 400, 0], [820, 1500, 470, 1], [n % 2 ? 900 : -190, n % 2 ? 80 : 1330, 300, 2]].map(([x, y, w, i]) => { js.push(tween(`#${id}-o${i}`, `rotation:0,scale:${i ? 0.4 : 0.8}`, "rotation:26,scale:1", 0.6, "back.out(1.6)", 0.05 + i * 0.08), tween(`#${id}-o${i}`, "rotation:26", `rotation:${26 + len * (i % 2 ? -9 : 9)}`, Math.max(0.1, len - 0.8), "none", 0.65 + i * 0.08, true)); return put(fan(w, i === 1 ? c : a, i === 1 ? c2 : z, i === 1 ? SHEET : c), x, y, w, w, `${id}-o${i}`); }).join("");
      if (kind === 1) return [[70, 200, 0], [1640, 190, 1]].map(([y, w, i]) => { const r = (n + i) % 2 === 1; js.push(tween(`#${id}-o${i}`, `x:${r ? 1150 : -330},y:0,rotation:${r ? 8 : -8}`, `x:${r ? -330 : 1150},y:${i ? -90 : 40},rotation:${r ? -6 : 6}`, Math.max(2.4, len * 1.15), "sine.inOut", 0)); return put(`<div style="${r ? "transform:scaleX(-1)" : ""}">${plane(w, SHEET, mix(b.main, SHEET, 0.72), mix(b.main, SHEET, 0.45))}</div>`, 0, y, w, w * 0.6, `${id}-o${i}`); }).join("");
      return [[1500, 400, 1.6, 0, 0.12], [1590, 330, 2.1, 2, 0.26], [1690, 250, 1.4, 4, 1]].map(([y, h, w, p, k], i) => { js.push(tween(`#${id}-o${i}`, `x:${i % 2 ? -260 : 0},y:${260 + i * 60}`, `x:${i % 2 ? -200 : -60},y:0`, 0.55, "back.out(1.3)", i * 0.07), tween(`#${id}-o${i}`, `x:${i % 2 ? -200 : -60}`, `x:${i % 2 ? -200 + len * 22 : -60 - len * 22}`, Math.max(0.1, len - 0.7), "none", 0.6 + i * 0.07, true)); return put(hills(1500, h, w, p + n, k === 1 ? c : f.dark ? mix(f.bg, W, k) : mix(f.bg, b.main, k)), 0, y, 1500, h, `${id}-o${i}`); }).join("");
    },
    joins: ([(a) => [`tl.set("${a}",{transformOrigin:"100% 50%",transformPerspective:2600},0);`, tween(a, "rotationY:90", "rotationY:0", 0.44, "power3.out", 0)], (a) => [cuts(a, slats(0), slats(1), 0.4, "power2.inOut")], (a) => [tween(a, "y:-2050,rotation:-9", "y:0,rotation:0", 0.42, "power3.out", 0)], (a) => [cuts(a, "polygon(100% 0%,100% 0%,100% 0%)", "polygon(-110% 0%,100% 0%,100% 210%)", 0.42, "power3.inOut")], (a) => [`tl.set("${a}",{transformOrigin:"50% 0%",transformPerspective:2600},0);`, tween(a, "rotationX:-90", "rotationX:0", 0.46, "back.out(1.1)", 0)]] as Join[]).map((_, i, all) => all[(i + kind * 2) % 5]),
    css: (f, b) => { const p = f.dark || f.name === "burst" ? SHEET : paper(b), edge = mix(p, "#8B7348", 0.3); return `${vars(SEPIA, "#6A5B49", "#C93A26", "#2C7D4F")}
.card{background:linear-gradient(225deg,transparent 45px,${p} 46px);filter:${cut}}
.stmp{background:${SHEET};border:20px double;border-radius:0;font-family:${T.css},"Hindi",sans-serif;filter:${cut}}
.card::after{content:"";position:absolute;right:0;top:0;width:66px;height:66px;background:linear-gradient(225deg,transparent 45px,${edge} 46px,${mix(p, W, 0.4)} 82px)}
.say.b{clip-path:${strip};padding:.1em .34em .15em}
.tag,.lab b{clip-path:polygon(0 0,3% 25%,0 50%,3% 75%,0 100%,100% 100%,97% 75%,100% 50%,97% 25%,100% 0);padding:.26em .8em .34em;rotate:-2deg}
.row{background:${p};border-left:18px solid ${f.box === SHEET ? second(b) : f.box};filter:${cut}}
.tb{background:${SHEET};color:${SEPIA};clip-path:${strip};padding:.3em .8em .38em}
.bub{background:${SHEET};border-left:14px solid ${second(b)};filter:${cut}}.bub.me{background:${paper(b)};border-left:0;border-right:14px solid ${strongOf(b)}}`; },
    word: (s, t) => [`tl.fromTo("${s}",{rotationX:-105,opacity:0,transformOrigin:"50% 100%",transformPerspective:600},{rotationX:0,opacity:1,duration:.3,ease:"back.out(1.7)"},${n3(t)});`],
    row: (s, t, i) => hinge("rotationX:-100", "rotationX:0", "50% 0%")(s, t, i % 2 ? 1 : -1),
    ways: [hinge("rotationX:-100", "rotationX:0", "50% 0%"), hinge("rotationY:100", "rotationY:0", "0% 50%"), hinge("rotationX:100", "rotationX:0", "50% 100%"), hinge("rotationY:-100", "rotationY:0", "100% 50%")],
    idle: (s, t, end) => sway(s, "rotationZ:-0.6", "rotationZ:1.4", 0.8, t + 0.55, end),
    cam: { near: 0.05, drift: 0.015, time: 0.16, ease: "back.out(1.6)" }, shake: 0.8,
    inks: (b) => ({ M: b.main, D: darkOf(b), T: mix(b.main, SHEET, 0.74), W: SHEET, R: "#D2432D", G: "#2F8A57", A: "#E59A2F", Y: "#F6D488", S: "#BDB4A2", B: "#86592F", C: "#B68350" }),
    // Every icon is a sticker with a white edge.
    art: (s) => `<div style="display:flex;filter:drop-shadow(5px 0 0 #fff) drop-shadow(-5px 0 0 #fff) drop-shadow(0 5px 0 #fff) drop-shadow(0 -5px 0 #fff) drop-shadow(0 7px 5px rgba(20,12,4,.3))">${s}</div>`,
    tag: tags(SHEET, SEPIA, "#D2432D", "#2F8A57"),
    caps: (l, b) => `${capBox(l)}
.g span{display:inline-block;background:${SHEET};color:${SEPIA};clip-path:${strip};padding:.24em .8em .34em}
.g.f-talk span{background:${strongOf(b)};color:${SHEET}}
.g i{padding:0 .1em;background:linear-gradient(transparent 60%,${second(b)} 60% 94%,transparent 94%)}
.g.f-talk i{color:${mix(second(b), SHEET, 0.35)};background:none}`,
    capIn: (s, t) => [`tl.fromTo("${s}",{rotationX:-80,transformOrigin:"50% 0%",transformPerspective:700},{rotationX:0,duration:.16,ease:"back.out(1.6)"},${n3(t)});`],
    face: (html, b, f, js, len) => { js.push(tween("#hook-dc", "rotation:0", `rotation:${n1(len * 14)}`, len, "none", 0), ...sway("#hook-fc", "rotation:-2", "rotation:2", 0.55, 0, len)); const s = second(b); return `<div style="position:relative;width:760px;height:690px;flex:none"><div id="hook-dc" style="position:absolute;left:20px;top:10px">${fan(720, contrast(s, f.bg) > 1.3 ? s : mix(f.bg, W, 0.3), mix(contrast(s, f.bg) > 1.3 ? s : mix(f.bg, W, 0.3), NIGHT, 0.12), SHEET)}</div><div id="hook-fc" style="position:absolute;inset:0;display:flex;justify-content:center;align-items:flex-end;filter:drop-shadow(9px 0 0 #fff) drop-shadow(-9px 0 0 #fff) drop-shadow(0 -9px 0 #fff) drop-shadow(0 16px 10px rgba(20,12,4,.35));clip-path:inset(-60px -100px 0 -100px)">${html}</div></div>`; },
    edge: (b) => (kind === 1 ? [["0 0", "0 0,100% 0,0 100%"], ["auto 0 auto auto", "0 0,100% 0,100% 100%"], ["auto auto 0 0", "0 0,100% 100%,0 100%"], ["auto 0 0 auto", "100% 0,100% 100%,0 100%"]].map(([at, p]) => { const [t, r, bt, lf] = at === "0 0" ? ["0", "auto", "auto", "0"] : at.split(" "); return `<div style="position:absolute;top:${t};right:${r};bottom:${bt};left:${lf};width:150px;height:150px;background:${second(b)};clip-path:polygon(${p})"></div>`; }).join("") : `<div style="position:absolute;inset:0;border:${kind ? "0 solid" : `20px solid`} ${SHEET};box-shadow:inset 0 0 34px rgba(20,12,4,.35)"></div>${kind === 2 ? `<div style="position:absolute;left:-20px;right:-20px;top:-6px;height:54px;background:${SHEET};clip-path:polygon(0 0,100% 0,100% 62%,86% 100%,70% 66%,52% 96%,34% 60%,16% 92%,0 64%)"></div><div style="position:absolute;left:-20px;right:-20px;bottom:-6px;height:54px;background:${SHEET};clip-path:polygon(0 38%,14% 4%,30% 40%,48% 0,66% 36%,84% 6%,100% 40%,100% 100%,0 100%)"></div>` : ""}`),
    end: { floor: "light", light: true, css: (f, b) => `#end-all{background:${f.bg}}\n.in{color:${SEPIA}}.in p{color:${mix(SEPIA, f.bg, 0.25)}}\n.btn{background:${strongOf(b)};color:${SHEET};clip-path:polygon(0 0,93% 0,100% 50%,93% 100%,0 100%,3% 50%);padding-left:1.2em!important;padding-right:1.6em!important}`, ask: (t) => t, js: [`tl.fromTo("#end-ft",{rotationX:-95,transformOrigin:"50% 0%",transformPerspective:1200},{rotationX:0,duration:.45,ease:"back.out(1.5)"},0);`, `tl.fromTo("#end-ask",{rotationY:-95,transformOrigin:"0% 50%",transformPerspective:1300},{rotationY:0,duration:.45,ease:"back.out(1.4)"},.32);`, `tl.to("#end-ask",{x:14,duration:.32,repeat:3,yoyo:true,ease:"sine.inOut"},.95);`] },
    logo: () => ({ light: false, css: `background:${SHEET};clip-path:${strip};padding:18px 34px 20px` }),
  };
}

// ---------- stitch: cloth, thread and buttons, swinging ----------
const LINEN = "#FBF4E6", SOOT = "#2B2028";
const button = (s: number, c: string, thread: string) => `<svg viewBox="0 0 100 100" width="${s}" height="${s}" style="overflow:visible;filter:drop-shadow(0 8px 6px rgba(40,20,10,.35))"><circle cx="50" cy="50" r="48" fill="${mix(c, NIGHT, 0.16)}"/><circle cx="50" cy="48" r="46" fill="${c}"/><circle cx="50" cy="48" r="34" fill="none" stroke="${mix(c, NIGHT, 0.14)}" stroke-width="4"/><path d="M39 37L61 59M61 37L39 59" stroke="${thread}" stroke-width="6" stroke-linecap="round"/>${[[39, 37], [61, 37], [39, 59], [61, 59]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="${mix(c, NIGHT, 0.55)}"/>`).join("")}<path d="M39 37L61 59M61 37L39 59" stroke="${thread}" stroke-width="5" stroke-linecap="round"/></svg>`;
const WEAVE = "repeating-linear-gradient(0deg,rgba(255,255,255,.055) 0 4px,rgba(0,0,0,.045) 4px 8px),repeating-linear-gradient(90deg,rgba(255,255,255,.055) 0 4px,rgba(0,0,0,.045) 4px 8px)";
function stitch(l: Look, kind: number): Skin {
  const drop = (a: string, d: number, ease: string) => (s: string, t: number, tilt: number, side: number) => [`tl.set("${s}",{transformOrigin:"50% -40%"},0);`, tween(s, a.replace("SIDE", String((side || 1) < 0 ? -1 : 1)).replace(/\[(-?\d+)\]/g, (_, k) => String(Number(k) * ((side || 1) < 0 ? -1 : 1))), `x:0,y:0,scaleX:1,scaleY:1,rotation:${n1(tilt * 0.5)}`, d, ease, t), tween(s, "opacity:0", "opacity:1", 0.08, "none", t)];
  // A zip: first a narrow opening from the top, then both sides go apart.
  const zip = (top: number, low: number) => { const p = (side: number) => evens(16, (i) => { const k = i / 15; return [50 + side * (top + (low - top) * k + (i % 2 && top + (low - top) * k > 0.5 ? 1.8 : 0)), k * 102 - 1]; }); return poly([...p(-1), ...p(1).reverse()]); };
  const seam = (c: string, w = 5) => `${w}px dashed ${c}`, r = [40, 26, 60][kind];
  const T = [{ css: '"Nunito","Brand"', wide: 0.6, big: 1.05, strong: 900, quiet: 700, space: "-.02em" }, { css: '"Hand","Brand"', wide: 0.55, big: 1.12, strong: 700, quiet: 700, space: "-.01em" }, { css: '"Poppins","Brand"', wide: 0.64, big: 0.98, strong: 700, quiet: 700, space: "-.04em" }][kind];
  return {
    id: "stitch", kind, cards: "line",
    rig: ({ id, w, s, rows, js, until, b }) => rows.map((y, i) => { js.push(tween(`#${id}-rp${i}`, "strokeDashoffset:1", "strokeDashoffset:0", 0.5, "power2.out", n3(Math.min(until, i * 0.4)))); return `<svg width="${w + 180}" height="110" viewBox="0 0 1100 110" preserveAspectRatio="none" style="position:absolute;left:-90px;top:${n1(y - 78)}px;overflow:visible"><path id="${id}-rp${i}" d="M0 14Q550 100 1100 14" pathLength="1" stroke-dasharray="1" fill="none" stroke="${mix("#C99A5B", strongOf(b), 0.25)}" stroke-width="9" stroke-linecap="round"/></svg>`; }).join(""), type: T, text: ["Nunito", "Nunito", "Poppins"][kind], rad: r, low: kind === 2, drift: 12, thuds: [], pop: small("scale:0,rotation:-25", "scale:1,rotation:0", 0.5, "elastic.out(1,.55)"), box: { d: 0.32, ease: "back.out(1.6)" }, first: small("scale:.93,rotation:-2.5", "scale:1,rotation:0", 0.7, "elastic.out(1,.55)"),
    ring: (c, w) => `outline:${w}px dashed ${c};outline-offset:7px`,
    link: (g, down, f) => step(g, down, `<path d="M2 44C20 6 42 66 66 34" stroke-dasharray="13 9"/><path d="M50 26l18 6-9 17"/>`, `fill="none" stroke="${f.ink}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"`),
    moods: { problem: ["deep", "blue", "night"], answer: ["light", "burst"], brand: ["burst", "blue"], neutral: ["light", "blue", "burst"] },
    floors: (b) => { const m = strongOf(b), d = darkOf(b), s = second(b), F = (n: string, bg: string, ...box: string[]) => floor(n, bg, LINEN, SOOT, [...box, LINEN, m, SOOT]); return { blue: F("blue", mix(m, "#8A6F5A", 0.1), LINEN), glow: F("glow", mix(m, d, 0.26), LINEN), night: F("night", mix(d, "#2A1D26", 0.6), s, LINEN), deep: F("deep", mix(d, "#3B2A33", 0.35), s, LINEN), light: F("light", mix(m, "#F6EBD5", 0.92), m), pale: F("pale", LINEN, m), burst: F("burst", mix(s, LINEN, 0.12), m, d) }; },
    ground: (f) => `${WEAVE},radial-gradient(100% 62% at 50% 40%,transparent 55%,rgba(40,20,20,.2)),${f.bg}`,
    tex: (f) => { const t = f.dark ? "#fff" : SOOT, o = f.dark ? 0.3 : 0.2; return kind === 0 ? `background-image:${image(720, 720, `<rect width='360' height='360' fill='#fff' fill-opacity='.07'/><rect x='360' y='360' width='360' height='360' fill='#000' fill-opacity='.05'/><path d='M0 14H720M0 346H720M0 374H720M0 706H720M14 0V720M346 0V720M374 0V720M706 0V720' stroke='${t}' stroke-opacity='${o}' stroke-width='4' stroke-dasharray='20 16' fill='none'/>`)};background-size:720px 720px` : kind === 1 ? "background-image:repeating-linear-gradient(0deg,rgba(255,255,255,.1) 0 70px,transparent 70px 140px),repeating-linear-gradient(90deg,rgba(255,255,255,.1) 0 70px,transparent 70px 140px)" : `background-image:${image(170, 170, `<path d='M30 30l26 26M56 30L30 56M115 115l26 26M141 115l-26 26' stroke='${t}' stroke-opacity='${o * 0.8}' stroke-width='6' stroke-linecap='round'/>`)};background-size:170px 170px`; },
    deco: ({ f, b, id, n, len, js }) => {
      const s = second(b), c = [contrast(s, f.bg) > 1.3 ? s : LINEN, contrast(b.main, f.bg) > 1.3 ? b.main : LINEN, "#E9B44C"], thread = f.dark ? LINEN : strongOf(b);
      if (kind === 0) return [[-46, 1560, 170, 0], [950, 210, 150, 1], [880, 1700, 120, 2], [70, 130, 96, 1]].slice(0, n % 2 ? 4 : 3).map(([x, y, w, k], i) => { js.push(tween(`#${id}-o${i}`, "scale:0,rotation:-90", "scale:1,rotation:0", 0.4, "back.out(2)", 0.08 + i * 0.07), tween(`#${id}-o${i}`, "rotation:0", `rotation:${(i % 2 ? -1 : 1) * n1(len * 16)}`, Math.max(0.1, len - 0.5), "none", 0.5 + i * 0.07, true)); return put(button(w, c[k], k === 1 ? LINEN : SOOT), x, y, w, w, `${id}-o${i}`); }).join("");
      if (kind === 1) { js.push(tween(`#${id}-th`, "strokeDashoffset:1", "strokeDashoffset:0", Math.min(1.6, len * 0.6), "power2.inOut", 0.1), tween(`#${id}-t2`, "strokeDashoffset:1", "strokeDashoffset:0", Math.min(1.8, len * 0.7), "power2.inOut", 0.25)); const d = (y: number, k: number) => `M-40 ${y}C160 ${y - 150 * k} 260 ${y + 130 * k} 430 ${y}S640 ${y - 150 * k} 700 ${y - 30} S560 ${y + 60} 640 ${y + 20}S960 ${y - 80 * k} 1140 ${y + 30}`; return `<svg width="1080" height="1920" viewBox="0 0 1080 1920" style="position:absolute;inset:0"><path id="${id}-th" d="${d(190, 0.7)}" pathLength="1" stroke-dasharray="1" fill="none" stroke="${thread}" stroke-width="9" stroke-linecap="round" opacity=".85"/><path id="${id}-t2" d="${d(1690, n % 2 ? 1 : -1)}" pathLength="1" stroke-dasharray="1" fill="none" stroke="${c[0]}" stroke-width="11" stroke-linecap="round"/></svg>`; }
      // A string of cloth flags that swings a little.
      const flags = Array.from({ length: 9 }, (_, i) => { const x = i * 128 - 30, y = -14 + Math.sin(((i + 0.5) / 9) * Math.PI) * 92, k = c[(i + n) % 3]; js.push(...sway(`#${id}-f${i}`, `rotation:${i % 2 ? 5 : -5}`, `rotation:${i % 2 ? -5 : 5}`, 0.9, 0, len)); return put(`<svg viewBox="0 0 100 120" width="110" height="132" style="overflow:visible;filter:drop-shadow(0 7px 5px rgba(40,20,10,.28))"><path d="M0 0H100L50 116Z" fill="${k}"/><path d="M12 9H88L50 98Z" fill="none" stroke="${on(k, LINEN, SOOT)}" stroke-opacity=".7" stroke-width="4" stroke-dasharray="9 8"/></svg>`, x, y, 110, 132, `${id}-f${i}`, "transform-origin:50% 0"); }).join("");
      return `<svg width="1080" height="300" style="position:absolute;left:0;top:0"><path d="M-40 -20Q540 175 1120 -20" fill="none" stroke="${thread}" stroke-width="7"/></svg>${flags}`;
    },
    joins: ([(a) => [tween(a, `clipPath:"${zip(0, 0)}"`, `clipPath:"${zip(30, 0)}"`, 0.26, "power2.in", 0), tween(a, `clipPath:"${zip(30, 0)}"`, `clipPath:"${zip(62, 62)}"`, 0.22, "power2.out", 0.26, true), `tl.set("${a}",{clipPath:"none"},.49);`], (a) => [`tl.set("${a}",{transformOrigin:"50% -20%"},0);`, tween(a, "y:-2100,rotation:6", "y:0,rotation:0", 0.6, "elastic.out(1,.85)", 0)], (a) => [cuts(a, wave("left", -8, 3, 9), wave("left", 108, 3, 9, 4), 0.44, "power2.inOut")]] as Join[]).map((_, i, all) => all[(i + kind) % 3]),
    css: (f, b) => { const m = strongOf(b); return `${vars(SOOT, "#6E5D63", "#C2413B", "#2F8A62")}
.stmp{background:${WEAVE},${LINEN};border:12px dashed;border-radius:${r + 8}px;font-family:${T.css},"Hindi",sans-serif;box-shadow:0 24px 34px -16px rgba(40,20,20,.55)}
.peg{position:absolute;top:-46px;width:26px;height:78px;border-radius:7px;background:linear-gradient(90deg,#E8C48E,#C08F52);box-shadow:0 5px 6px rgba(40,20,20,.35)}.peg::after{content:"";position:absolute;left:-3px;right:-3px;top:27px;height:9px;border-radius:4px;background:#8F99A3}
.card{background:${WEAVE},${LINEN};border-radius:${r}px;box-shadow:0 24px 34px -16px rgba(40,20,20,.55),inset 0 4px 5px rgba(255,255,255,.9),inset 0 -9px 14px rgba(120,80,60,.16)}
.card::before{content:"";position:absolute;inset:15px;border:${seam(rgba(m, 0.6))};border-radius:${r - 12}px;pointer-events:none}
.say.b{border-radius:.3em;padding:.14em .4em .2em}
.say.b::after{content:"";position:absolute;inset:9px;border:${seam("rgba(255,255,255,.75)", 4)};border-radius:.22em}
.tag,.lab b{border-radius:14px;padding:.34em .72em .4em;box-shadow:0 10px 14px -6px rgba(40,20,20,.45);outline:3px dashed rgba(255,255,255,.7);outline-offset:-9px}
.row{position:relative;background:${WEAVE},${LINEN};border-radius:${Math.min(38, r)}px;box-shadow:0 18px 24px -14px rgba(40,20,20,.5);outline:4px dashed ${rgba(m, 0.5)};outline-offset:-12px}
.tb{background:${WEAVE},${LINEN};color:${SOOT};border-radius:20px;padding:.38em .8em .46em;box-shadow:0 18px 30px -14px rgba(40,20,20,.55);outline:4px dashed ${rgba(m, 0.6)};outline-offset:-12px}
.bub{background:${WEAVE},${LINEN};border-radius:34px 34px 34px 8px;outline:4px dashed ${rgba(m, 0.5)};outline-offset:-12px;box-shadow:0 18px 26px -16px rgba(40,20,20,.5)}.bub.me{background:${WEAVE},${mix(second(b), LINEN, 0.55)};border-radius:34px 34px 8px 34px}`; },
    word: (s, t, i) => [`tl.fromTo("${s}",{scale:.2,rotation:${i % 2 ? 14 : -14},opacity:0},{scale:1,rotation:0,opacity:1,duration:.34,ease:"back.out(2.6)"},${n3(t)});`],
    row: (s, t, i) => [`tl.set("${s}",{transformOrigin:"${i % 2 ? "100%" : "0%"} 0%"},0);`, tween(s, `rotation:${i % 2 ? -24 : 24},opacity:0`, "rotation:0,opacity:1", 0.6, "elastic.out(1,.6)", t)],
    ways: [drop("y:-820,rotation:[22]", 0.85, "elastic.out(1,.62)"), drop("scaleX:1.5,scaleY:.15,y:80", 0.6, "elastic.out(1,.55)"), drop("x:[780],y:-160,rotation:[34]", 0.8, "elastic.out(1,.7)"), drop("scaleX:.1,scaleY:1.3", 0.55, "elastic.out(1,.6)")],
    idle: (s, t, end, tilt) => sway(s, `rotation:${n1(tilt * 0.5)}`, `rotation:${n1(tilt * -0.4 + (tilt < 0 ? 1.6 : -1.6))}`, 0.95, t + 0.85, end),
    cam: { near: 0.05, drift: 0.02, time: 0.3, ease: "back.out(1.8)" }, shake: 0.6,
    inks: (b) => ({ M: b.main, D: darkOf(b), T: mix(b.main, LINEN, 0.72), W: "#FFFBF2", R: "#D0493F", G: "#3B9A70", A: "#E9A53C", Y: "#F6D58B", S: "#C3B7B2", B: "#8A5E3C", C: "#B98A5E" }),
    // Sewn on: fine lines of thread run over the whole icon.
    art: (s) => `<div style="display:flex;-webkit-mask-image:repeating-linear-gradient(38deg,#000 0 7px,rgba(0,0,0,.76) 7px 10px);filter:drop-shadow(0 4px 2px rgba(40,20,20,.3))">${s}</div>`,
    tag: tags(LINEN, SOOT, "#C2413B", "#2F8A62"),
    caps: (l, b) => `${capBox(l)}
.g span{display:inline-block;background:${WEAVE},${LINEN};color:${SOOT};padding:.36em .8em .46em;border-radius:20px;outline:4px dashed ${rgba(strongOf(b), 0.55)};outline-offset:-11px;box-shadow:0 16px 26px -14px rgba(40,20,20,.55)}
.g.f-talk span{background:${WEAVE},${strongOf(b)};color:${LINEN};outline-color:rgba(255,255,255,.7)}
.g i{color:${strongOf(b)};text-decoration:underline dashed 5px;text-underline-offset:.2em}
.g.f-talk i{color:${mix(second(b), LINEN, 0.4)}}`,
    capIn: (s, t) => [`tl.fromTo("${s}",{scaleX:1.16,scaleY:.6},{scaleX:1,scaleY:1,duration:.26,ease:"back.out(2.4)"},${n3(t)});`],
    face: (html, b, _f, js, len) => { js.push(`tl.set("#hook-fc",{transformOrigin:"50% -20%"},0);`, ...sway("#hook-fc", "rotation:-2.6", "rotation:2.6", 0.75, 0, len)); return `<div id="hook-fc" style="position:relative;width:760px;height:700px;flex:none">${kind === 2 ? "" : `<div style="position:absolute;left:358px;top:-260px;width:9px;height:270px;background:#C99A5B"></div>`}<div style="position:absolute;left:50px;top:40px;width:660px;height:660px;border-radius:50%;background:${WEAVE},repeating-linear-gradient(0deg,rgba(255,255,255,.28) 0 44px,transparent 44px 88px),repeating-linear-gradient(90deg,rgba(255,255,255,.28) 0 44px,transparent 44px 88px),${mix(second(b), LINEN, 0.35)};border:26px solid #C99A5B;box-shadow:inset 0 0 0 7px #9A6E38,0 26px 34px -10px rgba(40,20,20,.5)"></div><div style="position:absolute;left:340px;top:14px;width:80px;height:52px;border-radius:12px;background:#D9B36B;box-shadow:inset 0 -8px 0 #A97F3D"></div><div style="position:absolute;inset:0;display:flex;justify-content:center;align-items:flex-end;clip-path:path('M-60 -200H820V370H684A304 304 0 0 1 76 370H-60Z')">${html}</div></div>`; },
    edge: (b) => `<div style="position:absolute;inset:${kind === 1 ? "0" : "24px"};border:${kind === 1 ? `30px solid ${mix(strongOf(b), LINEN, 0.08)}` : `8px dashed ${LINEN}`};border-radius:${kind === 1 ? 0 : 44}px;filter:drop-shadow(0 3px 2px rgba(40,20,20,.5))"></div>${kind === 1 ? `<div style="position:absolute;inset:12px;border:6px dashed ${LINEN}"></div>` : ""}`,
    end: { floor: "light", light: true, css: (f, b) => `#end-all{background:${WEAVE},${f.bg}}\n.in{color:${SOOT}}.in p{color:#6E5D63}\n.btn{position:relative;background:${WEAVE},${strongOf(b)};color:${LINEN};border-radius:46px;outline:5px dashed rgba(255,255,255,.75);outline-offset:-16px;box-shadow:0 24px 30px -16px rgba(40,20,20,.6);padding:.72em 1.1em .8em!important}`, ask: (t) => t, js: [`tl.fromTo("#end-ft",{y:-500,rotation:14,transformOrigin:"50% -60%"},{y:0,rotation:0,duration:.8,ease:"elastic.out(1,.65)"},0);`, `tl.fromTo("#end-ask",{scaleX:.2,scaleY:1.4,opacity:0},{scaleX:1,scaleY:1,opacity:1,duration:.6,ease:"elastic.out(1,.55)"},.4);`, `tl.to("#end-ask",{rotation:1.6,duration:.36,repeat:2,yoyo:true,ease:"sine.inOut"},1.1);`] },
    logo: (b) => ({ light: false, css: `background:${WEAVE},${LINEN};border-radius:18px;outline:3px dashed ${rgba(strongOf(b), 0.6)};outline-offset:-8px;padding:22px 30px` }),
  };
}

// ---------- glass: glass and metal at night, slow light ----------
const METAL = [["#F8E7BE", "#D8B36C", "#9B7536"], ["#FBE0D2", "#DDA58A", "#A0654B"], ["#F5F7F9", "#BCC5CF", "#75808C"]], IVORY = "#FAF4E8", COAL = "#16110C";
function glass(l: Look, kind: number): Skin {
  const [m0, m1, m2] = METAL[kind], metal = `linear-gradient(115deg,${m1},${m0} 42%,${m1} 60%,${m2})`, rise = (a: string, d = 0.95) => (s: string, t: number) => [tween(s, `${a},opacity:0`, "x:0,y:0,scale:1,rotation:0,opacity:1", d, "power3.out", t)];
  const soft = (a: string, shape: (p: string, q: string) => string, d: number) => [`tl.set("${a}",{webkitMaskImage:"${shape("calc(var(--p)*1%)", "calc(var(--p)*1% + 34%)")}"},0);`, `tl.fromTo("${a}",{"--p":-34},{"--p":130,duration:${d},ease:"power2.inOut"},0);`, `tl.set("${a}",{webkitMaskImage:"none"},${n3(d + 0.02)});`];
  const shape = ["50% 50% 14px 14px/42% 42% 14px 14px", "0", "50%"][kind];
  const T = [{ css: '"Playfair Display","Brand"', wide: 0.56, big: 0.98, strong: 700, quiet: 400, space: "-.01em" }, { css: '"EB Garamond","Brand"', wide: 0.5, big: 1.1, strong: 700, quiet: 400, space: "-.005em" }, { css: '"Montserrat","Brand"', wide: 0.64, big: 0.86, strong: 700, quiet: 400, space: "-.02em" }][kind];
  return {
    id: "glass", kind, cards: "panel", type: T, text: ["Montserrat", "EB Garamond", "Montserrat"][kind], rad: kind === 1 ? 0 : 14, low: kind !== 1, under: true, drift: 9, thuds: [], pop: small("y:16,opacity:0", "y:0,opacity:1", 0.6, "power2.out"), box: { d: 0.8, ease: "power2.inOut" }, first: small("y:14,opacity:.55", "y:0,opacity:1", 0.8, "power2.out"),
    ring: (c) => `border-color:${c};box-shadow:0 0 0 2px ${c},0 0 70px -10px ${c}`,
    link: (g, down, f) => { const c = f.dark ? m1 : m2; return step(g, down, `<path d="M0 36h80" stroke="${c}" stroke-width="2.5"/><path d="M40 25l11 11-11 11-11-11z" fill="${c}"/>`); },
    moods: { problem: ["night", "deep"], answer: ["light", "blue"], brand: ["burst", "light"], neutral: ["blue", "deep", "light"] },
    floors: (b) => { const d = darkOf(b), F = (n: string, bg: string) => floor(n, bg, IVORY, COAL, [m1, m2]); return { blue: F("blue", mix(b.main, "#08070C", 0.62)), glow: F("glow", mix(b.main, "#08070C", 0.5)), night: F("night", mix(d, "#060509", 0.78)), deep: F("deep", mix(d, "#0B0910", 0.45)), light: F("light", mix(b.main, "#F7F0E4", 0.95)), pale: F("pale", "#FBF7EF"), burst: F("burst", mix(b.main, "#0A0810", 0.4)) }; },
    ground: (f) => (f.dark ? `radial-gradient(110% 60% at 50% 12%,${mix(f.bg, W, 0.17)},transparent 62%),radial-gradient(80% 34% at 50% 104%,${rgba(m1, 0.24)},transparent 72%),linear-gradient(${f.bg},${mix(f.bg, "#000000", 0.45)})` : `radial-gradient(90% 60% at 50% 30%,#fff,transparent 70%),${f.bg}`),
    tex: (f) => (kind === 0 ? `background-image:${image(240, 120, [120, 92, 64, 36].map((r) => `<circle cx='120' cy='120' r='${r}' fill='none' stroke='${f.dark ? m1 : m2}' stroke-opacity='.13' stroke-width='2'/><circle cx='0' cy='60' r='${r}' fill='none' stroke='${f.dark ? m1 : m2}' stroke-opacity='0' stroke-width='2'/>`).join(""))};background-size:240px 120px` : kind === 1 ? `background-image:repeating-linear-gradient(90deg,${rgba(f.dark ? m1 : m2, 0.12)} 0 2px,transparent 2px 54px)` : ""),
    // A slow beam of light, a little gold dust and fine lines.
    deco: ({ f, id, n, len, js }) => {
      const c = f.dark ? m1 : m2, arc = (r: number) => `<circle class="${id}-ln" cx="0" cy="0" r="${r}" pathLength="1" stroke-dasharray="1" fill="none" stroke="${c}" stroke-width="2.5" opacity=".75"/>`; js.push(tween(`#${id}-bm`, "x:-700", "x:1500", Math.max(2.6, len * 1.05), "sine.inOut", 0), `tl.fromTo(".${id}-ln",{strokeDashoffset:1},{strokeDashoffset:0,duration:${n3(Math.min(2, Math.max(0.8, len * 0.6)))},stagger:.1,ease:"power2.inOut"},.1);`);
      const dust = Array.from({ length: 12 }, (_, i) => { const x = (i * 397 + n * 131) % 1040, y = ((i * 613 + n * 71) % 1840) + 20, s = 5 + ((i * 7) % 9); js.push(...sway(`#${id}-d${i}`, "opacity:.1,scale:.6", "opacity:.95,scale:1", 0.7 + (i % 4) * 0.2, (i % 5) * 0.13, len), tween(`#${id}-d${i}`, "y:0", `y:${-30 - (i % 3) * 26}`, len, "none", 0)); return `<i id="${id}-d${i}" style="position:absolute;left:${x}px;top:${y}px;width:${s}px;height:${s}px;border-radius:50%;background:${m0};box-shadow:0 0 14px 3px ${rgba(m1, 0.55)};opacity:.1"></i>`; }).join("");
      const lines = kind === 1 ? `<div style="position:absolute;inset:46px;border:2px solid ${rgba(c, 0.6)}"></div><div style="position:absolute;inset:60px;border:1px solid ${rgba(c, 0.45)}"></div>` : kind === 2 ? `<svg width="1080" height="1920" viewBox="0 0 1080 1920" style="position:absolute;inset:0"><g transform="translate(540 960)">${[430, 560, 690].map((r, i) => `<ellipse class="${id}-ln" cx="0" cy="0" rx="${r}" ry="${r * 1.72}" transform="rotate(${18 + i * 11 + n * 7})" pathLength="1" stroke-dasharray="1" fill="none" stroke="${c}" stroke-width="2" opacity=".42"/>`).join("")}</g></svg>` : `<svg width="1080" height="1920" viewBox="0 0 1080 1920" style="position:absolute;inset:0"><g>${[150, 190, 230, 270].map(arc).join("")}</g><g transform="translate(1080 1920)">${[230, 280, 330, 380].map(arc).join("")}</g></svg>`;
      return `<div id="${id}-bm" style="position:absolute;left:0;top:-200px;width:420px;height:2400px;rotate:17deg;background:linear-gradient(90deg,transparent,${rgba(f.dark ? "#FFF3D6" : W, f.dark ? 0.1 : 0.6)},transparent)"></div>${lines}${dust}`;
    },
    joins: ([(a) => soft(a, (p, q) => `linear-gradient(105deg,#000 ${p},transparent ${q})`, 0.75), (a) => [tween(a, "scale:1.07,opacity:0", "scale:1,opacity:1", 0.6, "power2.out", 0)], (a) => soft(a, (p, q) => `radial-gradient(circle at 50% 46%,#000 ${p},transparent ${q})`, 0.75)] as Join[]).map((_, i, all) => all[(i + kind) % 3]),
    css: (f) => { const d = f.dark, c = d ? m1 : m2; return `${d ? vars(IVORY, "rgba(250,244,232,.8)", "#FF9C8A", "#A8DDB5") : vars(COAL, "#6B5D4C", "#B23A2A", "#2F7A52")}
.card{background:linear-gradient(150deg,${rgba(W, d ? 0.24 : 0.95)},${rgba(W, d ? 0.05 : 0.5)} 46%,${rgba(W, d ? 0.13 : 0.75)});border:2.5px solid ${c};border-radius:${shape};box-shadow:0 40px 60px -30px rgba(0,0,0,.6),inset 0 0 40px ${rgba(m0, d ? 0.13 : 0.3)}}
.card::before{content:"";position:absolute;inset:11px;border:1px solid ${rgba(c, 0.6)};border-radius:${shape}}
.say{line-height:1.16}.say.b{padding:0 .06em .12em;background:none!important}
.card.big{background:${IVORY};--ct:${COAL}}${kind === 2 ? `\n.card.big,.card.note,.card.big::before,.card.note::before{border-radius:70px}.card.pan,.card.pan::before{border-radius:220px}` : ""}
.card.pic,.card.pic::before{border-radius:${kind === 2 ? 40 : 0}px}
.stmp{background:${rgba(COAL, 0.55)};border:3px solid;border-radius:0;outline:1px solid;outline-offset:-22px;font-family:${T.css},"Hindi",serif}
.tag,.lab b{background:${metal}!important;color:${COAL}!important;border-radius:0;padding:.22em .8em .32em;letter-spacing:0;font-weight:600}
.row{background:${rgba(W, d ? 0.08 : 0.7)};color:var(--ct);border-radius:0;border-bottom:2px solid ${c};border-top:1px solid ${rgba(c, 0.35)}}
.tb{background:none;color:${IVORY};font-weight:700;text-shadow:0 3px 22px rgba(0,0,0,.75);padding:.1em .4em .24em;border-bottom:3px solid ${m1};line-height:1.2}
.bub{background:${rgba(W, d ? 0.1 : 0.75)};border:2px solid ${rgba(c, 0.7)}}.bub.me{background:${metal};color:${COAL}}`; },
    word: (s, t) => [`tl.fromTo("${s}",{y:26,opacity:0,filter:"blur(9px)"},{y:0,opacity:1,filter:"blur(0px)",duration:.62,ease:"power3.out"},${n3(t)});`],
    row: (s, t) => rise("y:46", 0.8)(s, t),
    ways: [rise("y:110"), rise("scale:1.12,y:0"), rise("y:-80"), rise("x:90")],
    idle: (s, t, end) => sway(s, "y:0", "y:-13", 1.5, t + 0.95, end),
    cam: { near: 0.035, drift: 0.035, time: 0.7, ease: "power2.inOut" }, shake: 0,
    inks: () => ({ M: m1, D: "#5E4522", T: mix(m0, IVORY, 0.35), W: IVORY, R: "#D4705A", G: "#8DB58F", A: m1, Y: m0, S: "#CFC4B2", B: m2, C: mix(m1, m2, 0.4) }),
    art: (s) => `<div style="display:flex;filter:drop-shadow(0 6px 14px rgba(0,0,0,.4))">${s}</div>`,
    tag: (m, f) => (m === "bad" ? { bg: f.dark ? "#FF9C8A" : "#B23A2A", fg: f.dark ? COAL : W } : m === "good" ? { bg: f.dark ? "#A8DDB5" : "#2F7A52", fg: f.dark ? COAL : W } : { bg: f.dark ? m0 : m2, fg: f.dark ? COAL : W }),
    caps: (l) => `${capBox(l)}
.g{font-weight:700;letter-spacing:-.005em;color:${IVORY};text-shadow:0 2px 20px rgba(0,0,0,.7)}
.g.f-light,.g.f-pale{color:${COAL};text-shadow:none}
.g.f-talk{color:${m0}}
.g i{color:${m0};font-style:normal}
.g.f-light i,.g.f-pale i{color:${m2}}`,
    capIn: (s, t) => [`tl.fromTo("${s}",{y:12,filter:"blur(6px)"},{y:0,filter:"blur(0px)",duration:.24,ease:"power2.out"},${n3(t)});`],
    face: (html, _b, f, js, len) => { js.push(tween("#hook-sh", "x:-620", "x:900", Math.max(1.4, len), "sine.inOut", 0), tween("#hook-im", "scale:1.04", "scale:1.12", len, "none", 0)); const r = kind === 1 ? "0" : kind === 2 ? "330px" : "330px 330px 10px 10px"; return `<div style="position:relative;width:640px;height:${kind === 2 ? 660 : 780}px;flex:none"><div style="position:absolute;inset:0;border:2px solid ${m1};border-radius:${r}"></div><div style="position:absolute;inset:18px;border-radius:${r};overflow:hidden;background:radial-gradient(90% 70% at 50% 30%,${mix(f.bg, m1, 0.5)},${mix(f.bg, "#000000", 0.25)});border:4px solid ${m1}"><div id="hook-im" style="position:absolute;inset:40px 0 0;display:flex;justify-content:center;align-items:flex-end;transform-origin:50% 100%">${html}</div><div id="hook-sh" style="position:absolute;left:0;top:-100px;width:240px;height:1000px;rotate:18deg;background:linear-gradient(90deg,transparent,rgba(255,255,255,.28),transparent)"></div></div></div>`; },
    edge: () => `<div style="position:absolute;left:0;right:0;bottom:0;height:820px;background:linear-gradient(transparent,rgba(5,4,8,.72))"></div><div style="position:absolute;left:0;right:0;top:0;height:460px;background:linear-gradient(rgba(5,4,8,.5),transparent)"></div><div style="position:absolute;inset:34px;border:2.5px solid ${rgba(m1, 0.85)}${kind === 0 ? ";border-radius:26px" : ""}"></div>${kind === 1 ? `<div style="position:absolute;inset:46px;border:1px solid ${rgba(m1, 0.6)}"></div>` : ""}`,
    end: { floor: "night", light: false, css: (f) => `#end-all{background:radial-gradient(100% 60% at 50% 30%,${mix(f.bg, W, 0.13)},${f.bg} 70%)}\n.in{color:${IVORY};gap:70px}.in p{color:${m0};font-weight:400}\n.btn{background:none;color:${IVORY};border:2.5px solid ${m1};font-family:${["'Playfair Display'", "'EB Garamond'", "'Montserrat'"][kind]},"Brand",serif;font-weight:${kind === 2 ? 700 : 400};border-radius:0}`, ask: (t) => t, js: [`tl.fromTo("#end-ft",{y:30,opacity:0},{y:0,opacity:1,duration:.8,ease:"power3.out"},0);`, `tl.fromTo("#end-ask",{opacity:0,letterSpacing:"0.06em"},{opacity:1,letterSpacing:"0em",duration:.8,ease:"power2.out"},.3);`] },
    logo: (_b, light) => ({ light, css: `background:${light ? rgba(COAL, 0.86) : IVORY};border:1.5px solid ${m1};border-radius:${kind === 2 ? 60 : 0}px;padding:15px 28px` }),
  };
}

// ---------- parts: circuits, windows and pixels, in steps ----------
function parts(l: Look, kind: number): Skin {
  const BONE = "#EAF1F6", INKY = "#0C1218", sig = (b: Brand) => lit(b.main, INKY, 5.2), mono = ['"Space Mono"', '"JetBrains Mono"', '"IBM Plex Mono"'][kind];
  // A window opens as a line, then to its full height.
  const boot = (axis: "X" | "Y") => (s: string, t: number) => { const o = axis === "X" ? "Y" : "X"; return [`tl.set("${s}",{transformOrigin:"50% 50%"},0);`, tween(s, `scale${axis}:0,scale${o}:.03`, `scale${axis}:1,scale${o}:.03`, 0.12, "steps(5)", t), tween(s, `scale${o}:.03`, `scale${o}:1`, 0.18, "steps(6)", t + 0.12, true)]; };
  const slide = (x: number, y: number) => (s: string, t: number, _k: number, side: number) => [tween(s, `x:${x * (side < 0 ? -1 : 1)},y:${y},opacity:1`, "x:0,y:0", 0.3, "steps(9)", t), tween(s, "opacity:0", "opacity:1", 0.02, "none", t)];
  const towers = (k: number) => poly([...evens(9, (i) => [i, 0]).flatMap(([i]) => { const top = 100 - k * (118 + ((i * 53) % 97)); return [[(i * 100) / 9, top], [((i + 1) * 100) / 9, top]] as [number, number][]; }), [100, 300], [0, 300]]);
  const T = { css: `${mono},"Brand"`, wide: 0.575, big: 0.94, strong: 700, quiet: 400, space: "-.05em" };
  return {
    id: "parts", kind, cards: "sheet", left: true, tail: (id, js, len) => { js.push(...sway(`#${id}-cur`, "opacity:1", "opacity:0", 0.42, 0.5, len, "steps(1)")); return `<i id="${id}-cur" style="display:inline-block;width:.5em;height:.8em;margin-left:.14em;vertical-align:-.08em;background:currentColor"></i>`; }, text: ["Space Mono", "JetBrains Mono", "IBM Plex Mono"][kind], type: T, rad: 6, low: kind === 0, drift: 26, thuds: [], pop: small("scaleX:0", "scaleX:1", 0.16, "steps(5)"), box: { d: 0.18, ease: "steps(6)" }, first: small("x:-26", "x:0", 0.2, "steps(4)"),
    ring: (c, w) => `border-color:${c};box-shadow:${w * 1.6}px ${w * 1.6}px 0 ${rgba(c, 0.4)}`,
    link: (g, down, f, b) => { const c = f.dark ? sig(b) : strongOf(b); return step(g, down, `<path d="M0 36h24M56 36h24" stroke="${c}" stroke-width="7"/><path d="M26 22h28v28H26z" fill="none" stroke="${c}" stroke-width="6"/><path d="M35 31h10v10H35z" fill="${c}"/>`); },
    moods: { problem: ["night", "blue", "deep"], answer: ["light", "blue"], brand: ["burst", "night"], neutral: ["deep", "light", "night"] },
    floors: (b) => { const s = sig(b), d = darkOf(b), F = (n: string, bg: string, ...box: string[]) => floor(n, bg, BONE, INKY, [...box, s, BONE, INKY]); return { blue: F("blue", mix(b.main, "#06101A", 0.55), s), glow: F("glow", mix(b.main, "#06101A", 0.68), s), night: F("night", mix(b.main, "#080C10", 0.94), s), deep: F("deep", mix(d, "#0A1420", 0.5), s), light: F("light", mix(b.main, "#E6ECF0", 0.96), strongOf(b)), pale: F("pale", "#F3F6F8", strongOf(b)), burst: F("burst", strongOf(b), BONE) }; },
    ground: (f) => (f.dark ? `radial-gradient(100% 70% at 50% 40%,${mix(f.bg, W, 0.05)},${f.bg} 70%)` : f.bg),
    tex: (f) => { const c = f.dark ? "#fff" : "#0C1218", o = f.dark ? 0.12 : 0.1; return kind === 0 ? `background-image:${image(480, 480, `<g fill='none' stroke='${c}' stroke-opacity='${o}' stroke-width='5'><path d='M0 70H120L190 140V260L250 320H480M60 480V330L130 260M330 0V90L390 150H480M0 400H90M240 480V430L300 370H400'/><g stroke-width='6'><circle cx='130' cy='250' r='11'/><circle cx='400' cy='370' r='11'/><circle cx='90' cy='400' r='11'/></g></g>`)};background-size:480px 480px` : kind === 1 ? `background-image:radial-gradient(${rgba(f.dark ? "#FFFFFF" : INKY, o)} 4px,transparent 4.5px);background-size:40px 40px` : `background-image:linear-gradient(${rgba(f.dark ? "#FFFFFF" : INKY, o * 0.7)} 2px,transparent 2px),linear-gradient(90deg,${rgba(f.dark ? "#FFFFFF" : INKY, o * 0.7)} 2px,transparent 2px);background-size:90px 90px`; },
    deco: ({ f, b, id, n, len, js }) => {
      const c = f.dark ? sig(b) : strongOf(b);
      if (kind === 0) { // Signals run along the lines, a chip sits at the edge.
        const runs = ["M-20 170H260L330 240H700L760 180H1100", "M1100 1650H820L740 1570H300L230 1640H-20", "M54 1920V1500L110 1444V900", "M1026 0V420L970 476V1100"].map((d, i) => { const q = 1.3 + (i % 3) * 0.35; js.push(`tl.fromTo("#${id}-s${i}",{strokeDashoffset:.12},{strokeDashoffset:-1,duration:${q},repeat:${Math.max(0, Math.ceil(len / q) - 1)},ease:"none"},${n3((i * 0.31) % 0.9)});`); return `<path d="${d}" fill="none" stroke="${c}" stroke-opacity=".3" stroke-width="6"/><path id="${id}-s${i}" d="${d}" pathLength="1" stroke-dasharray=".12 2" stroke-dashoffset=".12" fill="none" stroke="${mix(c, W, f.dark ? 0.35 : 0)}" stroke-width="10" stroke-linecap="square"/>`; }).join("");
        const chip = (x: number, y: number) => `<g transform="translate(${x} ${y})">${Array.from({ length: 6 }, (_, i) => `<path d="M${14 + i * 24} -18v18M${14 + i * 24} 150v18M-18 ${14 + i * 24}h18M150 ${14 + i * 24}h18" stroke="#AEB9C4" stroke-width="9"/>`).join("")}<rect width="150" height="150" rx="8" fill="#141B22"/><rect x="16" y="16" width="118" height="118" rx="4" fill="none" stroke="${c}" stroke-opacity=".6" stroke-width="4"/><circle cx="30" cy="30" r="6" fill="${c}"/></g>`;
        return `<svg width="1080" height="1920" viewBox="0 0 1080 1920" style="position:absolute;inset:0">${runs}${n % 2 ? chip(890, 1490) : chip(40, 1500)}</svg>`;
      }
      if (kind === 1) return [[60, 120, 300, 90], [760, 1610, 260, 150], [-40, 1560, 220, 220]].map(([x, y, w, h], i) => { js.push(...sway(`#${id}-w${i}`, "y:0", `y:${i % 2 ? 36 : -36}`, 1.2, 0, len, "steps(6)")); return put(`<div style="height:22px;background:${rgba(c, 0.55)}"></div>`, x, y, w, h, `${id}-w${i}`, `border:4px solid ${rgba(c, 0.55)}`); }).join("");
      // Two rows of lamps that count along.
      return [118, 1700].map((y, k) => Array.from({ length: 18 }, (_, i) => { const at = ((k ? 17 - i : i) * 0.09) % Math.max(0.2, len - 0.2); js.push(`tl.fromTo("#${id}-l${k}-${i}",{opacity:.16},{opacity:1,duration:.05,repeat:${Math.max(1, Math.floor((len - at) / 0.81)) * 2 - 1},repeatDelay:.355,yoyo:true,ease:"none"},${n3(at)});`); return `<i id="${id}-l${k}-${i}" style="position:absolute;left:${36 + i * 57}px;top:${y}px;width:36px;height:36px;background:${c};opacity:.16"></i>`; }).join("")).join("");
    },
    joins: ([(a) => [cuts(a, "inset(0% 0% 100% 0%)", "inset(0% 0% 0% 0%)", 0.36, "steps(12)")], (a) => [cuts(a, towers(0), towers(1), 0.42, "steps(14)")], (a) => [cuts(a, "inset(50% 0% 50% 0%)", "inset(0% 0% 0% 0%)", 0.3, "steps(9)")], (a) => [tween(a, "x:-140,opacity:0", "x:0,opacity:1", 0.18, "steps(4)", 0), tween(a, "x:26", "x:0", 0.12, "steps(3)", 0.2, true)]] as Join[]).map((_, i, all) => all[(i + kind) % 4]),
    css: (f, b) => { const s = sig(b), d = f.dark, c = d ? s : INKY, face = d ? "#121A21" : W; return `${d ? vars(BONE, "#A9B9C6", "#FF7468", "#48DDA5") : vars(INKY, "#4A5A68", "#D23528", "#0C8A5E")}
.card{background:${face};border:4px solid ${c};border-radius:${kind === 1 ? 0 : 8}px;box-shadow:14px 14px 0 ${rgba(d ? s : INKY, 0.22)}${kind === 0 ? ";padding-top:34px" : ""}}
${kind === 0 ? `.card::before{content:"";position:absolute;left:0;right:0;top:0;height:34px;background:linear-gradient(90deg,transparent 12px,${face} 12px 24px,transparent 24px 34px,${face} 34px 46px,transparent 46px 56px,${face} 56px 68px,transparent 68px) 0 11px/100% 12px no-repeat,${c}}` : kind === 1 ? `.card::before{content:"";position:absolute;inset:-14px;background:linear-gradient(${c},${c}) 0 0/44px 8px,linear-gradient(${c},${c}) 0 0/8px 44px,linear-gradient(${c},${c}) 100% 100%/44px 8px,linear-gradient(${c},${c}) 100% 100%/8px 44px;background-repeat:no-repeat}` : `.card::before,.card::after{content:"";position:absolute;top:26px;bottom:26px;width:20px;background:repeating-linear-gradient(0deg,#A9B5C0 0 16px,transparent 16px 40px)}.card::before{left:-24px}.card::after{right:-24px}`}
.say.b{border-radius:0;padding:.06em .24em .12em}
.card.big{background:#fff;--ct:${INKY}}
.card.big.sht{background:${face};--ct:${d ? BONE : INKY}}
.stmp{background:${INKY};border:8px solid;border-radius:0;font-family:${T.css},monospace;box-shadow:16px 16px 0 ${rgba(s, 0.4)}}
.tag,.lab b{border-radius:0;font-family:${mono},"Brand",monospace;letter-spacing:-.04em;padding:.2em .6em .28em}
.row{background:${face};color:var(--ct);border:3px solid ${rgba(d ? s : INKY, 0.55)};border-left:16px solid ${c};border-radius:0}
.tb{background:${INKY};color:${BONE};border-radius:0;border-left:14px solid ${s};padding:.28em .7em .36em}
.bub{background:${face};color:var(--ct);border:3px solid ${rgba(d ? s : INKY, 0.6)};font-family:${mono},"Brand",monospace;letter-spacing:-.05em}.bub.me{background:${s};color:${on(s, BONE, INKY)}}`; },
    word: (s, t) => [`tl.fromTo("${s}",{clipPath:"inset(-10% 100% -20% 0%)"},{clipPath:"inset(-10% -6% -20% 0%)",duration:.2,ease:"steps(6)"},${n3(t)});`],
    row: (s, t) => [tween(s, 'clipPath:"inset(0% 100% 0% 0%)"', 'clipPath:"inset(0% 0% 0% 0%)"', 0.24, "steps(10)", t)],
    ways: [boot("X"), slide(900, 0), boot("Y"), slide(0, 900)],
    idle: (s, t, end) => sway(s, "y:0", "y:-12", 0.7, t + 0.4, end, "steps(3)"),
    cam: { near: 0.08, drift: 0.006, time: 0.08, ease: "steps(3)" }, shake: 1,
    inks: (b) => ({ M: sig(b), D: "#22303C", T: mix(sig(b), "#121A21", 0.68), W: BONE, R: "#FF6459", G: "#35D49A", A: "#FFB938", Y: "#FFE394", S: "#8395A5", B: "#5F7284", C: "#93A6B7" }),
    art: (s) => s, tag: tags(BONE, INKY, "#E23B30", "#0C8A5E"),
    caps: (l, b) => `${capBox(l)}
.g{font-family:${mono},"Brand","Hindi",monospace;letter-spacing:-.05em}
.g span{display:inline-block;background:${rgba(INKY, 0.94)};color:${BONE};padding:.34em .7em .42em;border-left:12px solid ${sig(b)}}
.g.f-talk span{background:${sig(b)};color:${on(sig(b), BONE, INKY)};border-color:${BONE}}
.g i{color:${sig(b)}}
.g.f-talk i{color:inherit;text-decoration:underline 5px;text-underline-offset:.18em}`,
    capIn: (s, t) => [`tl.fromTo("${s}",{clipPath:"inset(-10% 60% -10% 0%)"},{clipPath:"inset(-10% -4% -10% 0%)",duration:.14,ease:"steps(5)"},${n3(t)});`],
    face: (html, b, f, js, len) => { const s = sig(b); js.push(tween("#hook-sc", "y:-40", "y:680", Math.max(1.2, len * 0.8), "steps(40)", 0), ...sway("#hook-cu", "opacity:1", "opacity:0", 0.35, 0, len, "steps(1)")); return `<div style="position:relative;width:700px;height:700px;flex:none;background:${mix(f.bg, s, 0.22)};border:5px solid ${s};box-shadow:20px 20px 0 ${rgba(s, 0.25)};overflow:hidden"><div style="position:absolute;inset:44px 0 0;background:radial-gradient(${rgba(W, 0.16)} 5px,transparent 5.5px) 0 0/44px 44px"></div><div style="position:absolute;left:0;right:0;top:44px;bottom:0;display:flex;justify-content:center;align-items:flex-end">${html}</div><div id="hook-sc" style="position:absolute;left:0;right:0;top:0;height:46px;background:linear-gradient(transparent,${rgba(s, 0.42)})"></div><div style="position:absolute;left:0;right:0;top:0;height:46px;background:${s};display:flex;align-items:center;gap:12px;padding-left:16px">${[0, 1, 2].map(() => `<i style="width:16px;height:16px;background:${INKY}"></i>`).join("")}<i id="hook-cu" style="width:16px;height:16px;border-radius:50%;background:#FF6459;margin-left:auto;margin-right:18px"></i></div></div>`; },
    edge: (b, id, js, len) => { const s = sig(b), c = 96; js.push(...sway(`#${id}-rc`, "opacity:1", "opacity:.15", 0.45, 0, len, "steps(1)")); const br = [["top:40px;left:40px", "8px 0 0 8px"], ["top:40px;right:40px", "8px 8px 0 0"], ["bottom:40px;left:40px", "0 0 8px 8px"], ["bottom:40px;right:40px", "0 8px 8px 0"]].map(([at, w]) => `<i style="position:absolute;${at};width:${c}px;height:${c}px;border:solid ${s};border-width:${w}"></i>`).join(""); return `${kind === 2 ? `<div style="position:absolute;inset:30px;border:4px solid ${rgba(s, 0.8)}"></div><i style="position:absolute;left:30px;top:30px;width:150px;height:22px;background:${s}"></i><i style="position:absolute;right:30px;bottom:30px;width:150px;height:22px;background:${s}"></i>` : br}${kind === 1 ? `<div style="position:absolute;left:40px;top:560px;width:34px;height:800px;background:repeating-linear-gradient(0deg,${rgba(s, 0.9)} 0 4px,transparent 4px 40px)"></div>` : ""}<i id="${id}-rc" style="position:absolute;left:66px;top:66px;width:22px;height:22px;background:${s}"></i>`; },
    end: { floor: "night", light: false, css: (f, b) => { const s = sig(b); return `#end-all{background:${f.bg}}\n.in{color:${BONE}}.in p{color:#A9B9C6;font-family:${mono},"Brand",monospace;letter-spacing:-.04em}\n.btn{background:${s};color:${on(s, BONE, INKY)};font-family:${mono},"Brand",monospace;letter-spacing:-.05em;border-radius:0;box-shadow:14px 14px 0 ${rgba(s, 0.28)}}`; }, ask: (t) => `${t}<span id="end-cu">_</span>`, js: [`tl.fromTo("#end-ft",{clipPath:"inset(50% 0% 50% 0%)"},{clipPath:"inset(0% 0% 0% 0%)",duration:.26,ease:"steps(7)"},0);`, `tl.fromTo("#end-ask",{clipPath:"inset(-20% 100% -20% 0%)"},{clipPath:"inset(-20% -6% -30% 0%)",duration:.5,ease:"steps(18)"},.3);`, `tl.fromTo("#end-cu",{opacity:1},{opacity:0,duration:.3,repeat:5,yoyo:true,ease:"steps(1)"},.5);`] },
    logo: (b, light) => ({ light, css: `background:${light ? INKY : W};border:3px solid ${sig(b)}` }),
  };
}

// ---------- wood: lacquered blocks and rings, dropping and rolling ----------
const PINE = "#F9E9CB", OAK = "#C28F52", BARK = "#2C1A0F";
function wood(l: Look, kind: number): Skin {
  const disc = (c: string[], cut = 100) => `radial-gradient(circle,${c.map((x, i) => `${x} ${n1((i * cut) / c.length)}% ${n1(((i + 1) * cut) / c.length)}%`).join(",")})`, rings = (b: Brand) => [PINE, b.main, PINE, second(b), darkOf(b), second(b), b.main];
  const planks = (k: number) => poly(evens(6, (i) => [i, 0]).flatMap(([i]) => { const y = (i * 100) / 6, z = y + 100 / 6 + 0.1, w = 100 * k; return (i % 2 ? [[0, y], [100, y], [100, z], [100 - w, z], [100 - w, y], [0, y], [0, z]] : [[0, y], [w, y], [w, z], [0, z]]) as [number, number][]; }));
  const grain = (c: string, o: number) => image(900, 300, `<g fill='none' stroke='${c}' stroke-opacity='${o}' stroke-width='5'><path d='M0 40C200 10 300 80 520 50S800 20 900 40M0 110C160 90 260 150 470 120S760 90 900 110M0 180C240 160 330 230 560 200S820 160 900 180M0 255C200 235 360 290 540 265S780 240 900 255'/><ellipse cx='610' cy='150' rx='46' ry='15'/><ellipse cx='610' cy='150' rx='24' ry='7'/></g>`);
  const side = (c: string) => mix(c, "#3A1E08", 0.4), block = (c: string, h = 14) => `0 ${h}px 0 ${side(c)},0 ${h * 2.6}px ${h * 2.4}px -${h * 0.6}px rgba(50,25,5,.5),inset 0 4px 0 rgba(255,255,255,.4)`;
  const fall = (a: string, d: number, ease: string) => (s: string, t: number, tilt: number, sd: number) => [tween(s, a.replace(/\[(-?\d+)\]/g, (_, k) => String(Number(k) * (sd < 0 ? -1 : 1))), `x:0,y:0,rotation:${n1(tilt * 0.3)},rotationY:0`, d, ease, t), tween(s, "opacity:0", "opacity:1", 0.05, "none", t)];
  const T = [{ css: '"Poppins","Brand"', wide: 0.66, big: 0.96, strong: 900, quiet: 700, space: "-.045em" }, { css: '"Oswald","Brand"', wide: 0.49, big: 1.2, strong: 700, quiet: 700, space: "-.01em" }, { css: '"Nunito","Brand"', wide: 0.61, big: 1.02, strong: 900, quiet: 900, space: "-.03em" }][kind];
  return {
    id: "wood", kind, cards: "shelf", step: (i, n) => (i - (n - 1) / 2) * 76,
    rig: ({ id, w, s, rows, js }) => rows.map((y, i) => { js.push(tween(`#${id}-sf${i}`, `x:${i % 2 ? 1200 : -1200}`, "x:0", 0.4, "power3.out", i * 0.12)); return `<div id="${id}-sf${i}" style="position:absolute;left:-60px;width:${w + 120}px;top:${n1(y + s)}px;height:58px;border-radius:10px;background:linear-gradient(rgba(255,255,255,.35),transparent 14%,rgba(60,30,5,.18)),${mix(PINE, OAK, 0.55)};box-shadow:0 14px 0 ${side(mix(PINE, OAK, 0.55))},0 40px 36px -10px rgba(50,25,5,.5)"></div>`; }).join(""), type: T, text: ["Poppins", "Lato", "Nunito"][kind], rad: 22, low: kind === 1, drift: 8, thuds: [0], pop: small("y:-150,opacity:0", "y:0,opacity:1", 0.4, "bounce.out"), box: { d: 0.3, ease: "back.out(1.4)" }, first: small("y:-44", "y:0", 0.45, "bounce.out"),
    ring: (c, w) => `box-shadow:0 0 0 ${w}px ${c},0 ${w + 16}px 0 ${side(c)}`,
    link: (g, down, _f, b) => step(g, down, `<rect x="0" y="27" width="80" height="18" rx="9" fill="${OAK}"/><rect x="4" y="30" width="72" height="5" rx="2.5" fill="#fff" fill-opacity=".45"/><circle cx="40" cy="36" r="19" fill="${second(b)}"/><circle cx="34" cy="29" r="6" fill="#fff" fill-opacity=".6"/>`),
    moods: { problem: ["night", "blue", "deep"], answer: ["light", "burst"], brand: ["burst", "blue"], neutral: ["light", "blue", "burst"] },
    floors: (b) => { const m = strongOf(b), d = darkOf(b), s = second(b), F = (n: string, bg: string, ...box: string[]) => floor(n, bg, "#FFF6E4", BARK, [...box, PINE, m, BARK]); return { blue: F("blue", m, PINE), glow: F("glow", mix(m, d, 0.2), PINE), night: F("night", mix(d, "#2A170C", 0.7), s, PINE), deep: F("deep", mix(d, "#3B2213", 0.35), s, PINE), light: F("light", mix(m, "#F3DEB9", 0.95), m), pale: F("pale", "#FAEED7", m), burst: F("burst", s, m, d) }; },
    // The gloss of something round that was turned and lacquered.
    ground: (f) => (f.name === "light" || f.name === "pale" ? (kind === 1 ? `repeating-linear-gradient(0deg,rgba(90,50,15,.28) 0 5px,rgba(255,255,255,.25) 5px 9px,transparent 9px 274px),${f.bg}` : `linear-gradient(90deg,rgba(120,70,20,.2),transparent 16%,rgba(255,255,255,.3) 38%,transparent 60%,rgba(120,70,20,.22)),${f.bg}`) : `linear-gradient(90deg,rgba(20,8,0,.34),transparent 20%,rgba(255,255,255,.2) 33%,rgba(255,255,255,.03) 47%,transparent 62%,rgba(20,8,0,.36)),${f.bg}`),
    tex: (f) => (f.name === "light" || f.name === "pale" ? `background-image:${grain("#8A5522", 0.2)};background-size:900px 300px` : ""),
    deco: ({ f, b, id, n, len, js }) => {
      const m = b.main, s = second(b), d = darkOf(b), band = (y: number, list: [string, number][], k: number) => { let at = 0; js.push(tween(`#${id}-bd${k}`, `y:${k ? 260 : -260}`, "y:0", 0.5, "bounce.out", 0.05)); return `<div id="${id}-bd${k}" style="position:absolute;left:0;top:${y}px;width:1080px;height:260px">${list.map(([c, h]) => { const x = `<div style="position:absolute;left:0;right:0;top:${at}px;height:${h}px;background:linear-gradient(90deg,rgba(20,8,0,.36),transparent 20%,rgba(255,255,255,.34) 33%,transparent 50%,rgba(20,8,0,.36)),${c};box-shadow:inset 0 5px 0 rgba(255,255,255,.25),inset 0 -6px 0 rgba(20,8,0,.25)"></div>`; at += h; return x; }).join("")}</div>`; };
      if (kind === 0) { const c = [s, m, PINE, d].filter((x) => contrast(x, f.bg) > 1.15), h = [46, 24, 62, 24]; return band(0, c.map((x, i) => [x, h[i]] as [string, number]), 0) + band(1920 - c.reduce((a, _, i) => a + h[i], 0), [...c].reverse().map((x, i) => [x, h[c.length - 1 - i]] as [string, number]), 1); }
      if (kind === 1) { // Toy blocks at the foot of the picture.
        const at: [number, number, number, number, string, string][] = [[-20, 1730, 210, 200, m, "12px"], [190, 1790, 140, 140, s, "50%"], [860, 1720, 240, 210, s, "120px 120px 10px 10px"], [720, 1800, 140, 130, m, "10px"], [-10, 1600, 130, 130, s, "10px"]]; return at.slice(0, n % 2 ? 5 : 4).map(([x, y, w, h, c, r], i) => { js.push(tween(`#${id}-o${i}`, `y:${-500 - i * 90},rotation:${i % 2 ? 24 : -24}`, "y:0,rotation:0", 0.6, "bounce.out", 0.06 + i * 0.09)); return put(`<div style="width:100%;height:100%;border-radius:${r};background:linear-gradient(120deg,rgba(255,255,255,.28),transparent 45%),${c};box-shadow:${block(c, 12)}"></div>`, x, y, w, h, `${id}-o${i}`); }).join("");
      }
      // Beads on strings that swing from the top.
      return [70, 165, 915, 1010].map((x, i) => { js.push(...sway(`#${id}-o${i}`, `rotation:${i % 2 ? 4 : -4}`, `rotation:${i % 2 ? -4 : 4}`, 0.95, 0, len)); const c = [s, m, PINE, d]; return put(`<i style="position:absolute;left:50%;top:0;width:5px;height:100%;margin-left:-2px;background:${side(PINE)}"></i>${[0, 1, 2, 3].slice(0, 2 + ((i + n) % 3)).map((k) => { const z = 46 + ((i * 3 + k * 5) % 4) * 11; return `<i style="position:absolute;left:50%;margin-left:${-z / 2}px;bottom:${k * 84}px;width:${z}px;height:${z}px;border-radius:50%;background:radial-gradient(circle at 34% 28%,rgba(255,255,255,.75),transparent 34%),${c[(k + i) % 4]};box-shadow:0 8px 10px rgba(50,25,5,.35)"></i>`; }).join("")}`, x - 45, -60, 90, 190 + ((i * 67) % 90), `${id}-o${i}`, "transform-origin:50% 0"); }).join("");
    },
    joins: ([(a) => [cuts(a, planks(0), planks(1), 0.42, "power3.inOut")], (a) => [`tl.set("${a}",{transformOrigin:"50% 50% -960px",transformPerspective:2600},0);`, tween(a, "rotationX:-90", "rotationX:0", 0.5, "back.out(1.05)", 0)], (a) => [tween(a, "y:-1940", "y:0", 0.6, "bounce.out", 0)], (a) => [cuts(a, "circle(0% at 50% 46%)", "circle(76% at 50% 46%)", 0.5, "back.out(1.2)")]] as Join[]).map((_, i, all) => all[(i + kind) % 4]),
    css: (_f, b) => `${vars(BARK, "#7A5C3E", "#B9321F", "#2E7D4A")}
.stmp{background:linear-gradient(105deg,${mix(PINE, W, 0.45)},${PINE} 55%,${mix(PINE, OAK, 0.3)});border:14px solid;border-radius:${[24, 10, 60][kind]}px;font-family:${T.css},"Hindi",sans-serif;box-shadow:${block(PINE, 22)}}
.card{background:linear-gradient(105deg,${mix(PINE, W, 0.45)},${PINE} 55%,${mix(PINE, OAK, 0.3)});border-radius:${[24, 14, 44][kind]}px;box-shadow:${block(PINE, 18)}}
.card::before{content:"";position:absolute;inset:13px;border:3px solid rgba(150,95,40,.3);border-radius:${[14, 6, 32][kind]}px}
.say.b{border-radius:.16em;padding:.08em .3em .16em;box-shadow:0 12px 0 rgba(40,18,4,.35),inset 0 4px 0 rgba(255,255,255,.3)}
.tag,.lab b{border-radius:12px;padding:.24em .66em .32em;box-shadow:0 8px 0 rgba(40,18,4,.35),inset 0 3px 0 rgba(255,255,255,.35)}
.row{background:linear-gradient(105deg,${mix(PINE, W, 0.45)},${PINE});border-radius:18px;box-shadow:${block(PINE, 11)}}
.tb{background:linear-gradient(105deg,${mix(PINE, W, 0.45)},${PINE});color:${BARK};border-radius:16px;box-shadow:${block(PINE, 11)};padding:.26em .7em .34em}
.bub{background:linear-gradient(105deg,${mix(PINE, W, 0.45)},${PINE});border-radius:26px 26px 26px 6px;box-shadow:${block(PINE, 10)}}.bub.me{background:${strongOf(b)};color:#FFF6E4;border-radius:26px 26px 6px 26px;box-shadow:${block(strongOf(b), 10)}}`,
    word: (s, t, i) => [`tl.fromTo("${s}",{y:-150,rotation:${i % 2 ? 12 : -12},opacity:0},{y:0,rotation:0,opacity:1,duration:.42,ease:"bounce.out"},${n3(t)});`],
    row: (s, t, i) => [tween(s, `x:${i % 2 ? 1100 : -1100}`, "x:0", 0.5, "back.out(1.1)", t)],
    ways: [fall("y:-1100,rotation:[-14]", 0.62, "bounce.out"), fall("x:[1050],rotation:[330]", 0.75, "back.out(.9)"), fall("rotationY:-540,y:-60", 0.8, "power3.out"), fall("y:1200,rotation:[10]", 0.5, "back.out(1.2)")],
    idle: (s, t, end, tilt) => sway(s, `rotation:${n1(tilt * 0.3)}`, `rotation:${n1(tilt * -0.3)}`, 0.6, t + 0.8, end),
    cam: { near: 0.06, drift: 0.015, time: 0.24, ease: "bounce.out" }, shake: 1,
    inks: (b) => ({ M: b.main, D: darkOf(b), T: mix(b.main, PINE, 0.7), W: "#FFF7E6", R: "#D33B22", G: "#2F8F52", A: "#F0A22E", Y: "#FAD471", S: "#D3BC92", B: "#7E4C22", C: "#B67A3D" }),
    // Each icon stands on a turned disc with rings.
    art: (s, b) => `<div style="position:relative;display:flex"><i style="position:absolute;inset:-3%;border-radius:50%;background:${disc(["#FFF9EA", "#FFF9EA", "#FFF9EA", "#FFF9EA", "#FFF9EA", b.main, "#FFF9EA", second(b)], 70)};box-shadow:inset 0 6px 8px rgba(80,40,10,.25)"></i><div style="position:relative;display:flex;scale:.66">${s}</div></div>`,
    tag: tags(PINE, BARK, "#C4351F", "#2F8F52"),
    caps: (l, b) => `${capBox(l)}
.g span{display:inline-block;background:linear-gradient(105deg,${mix(PINE, W, 0.45)},${PINE});color:${BARK};padding:.24em .66em .34em;border-radius:16px;box-shadow:${block(PINE, 10)}}
.g.f-talk span{background:${strongOf(b)};color:#FFF6E4;box-shadow:${block(strongOf(b), 10)}}
.g i{color:${strongOf(b)}}
.g.f-talk i{color:${mix(second(b), W, 0.4)}}`,
    capIn: (s, t) => [`tl.fromTo("${s}",{y:-46},{y:0,duration:.26,ease:"bounce.out"},${n3(t)});`],
    face: (html, b, _f, js, len) => { js.push(tween("#hook-dc", "rotation:-20", "rotation:0", 0.7, "back.out(1.6)", 0), ...sway("#hook-fc", "rotation:-2,y:0", "rotation:2,y:-10", 0.5, 0, len)); return `<div style="position:relative;width:760px;height:700px;flex:none"><div id="hook-dc" style="position:absolute;left:40px;top:20px;width:680px;height:680px;border-radius:50%;background:radial-gradient(circle at 32% 26%,rgba(255,255,255,.5),transparent 36%),${disc(rings(b), 71)};box-shadow:0 26px 0 -4px rgba(40,18,4,.4),0 40px 40px rgba(40,18,4,.35)"></div><div id="hook-fc" style="position:absolute;inset:0;display:flex;justify-content:center;align-items:flex-end;clip-path:path('M-60 -200H820V360H720A340 340 0 0 1 40 360H-60Z')">${html}</div></div>`; },
    edge: (b) => { const g = "linear-gradient(90deg,rgba(20,8,0,.36),transparent 20%,rgba(255,255,255,.34) 33%,transparent 50%,rgba(20,8,0,.36))", bar = (at: string, c: string, h: number) => `<div style="position:absolute;left:0;right:0;${at};height:${h}px;background:${g},${c}"></div>`; return kind === 1 ? `<div style="position:absolute;inset:0;border:26px solid ${mix(PINE, OAK, 0.25)};box-shadow:inset 0 0 0 5px rgba(80,40,10,.45),inset 0 14px 24px rgba(40,18,4,.35)"></div>` : `${bar("top:0", second(b), 26)}${bar("top:26px", b.main, 14)}${bar("bottom:0", second(b), 26)}${bar("bottom:26px", b.main, 14)}`; },
    end: { floor: "light", light: true, css: (f, b) => { const m = strongOf(b); return `#end-all{background:linear-gradient(90deg,rgba(120,70,20,.2),transparent 16%,rgba(255,255,255,.3) 38%,transparent 60%,rgba(120,70,20,.22)),${grain("#8A5522", 0.2)},${f.bg}}\n.in{color:${BARK}}.in p{color:#6B4B2C}\n.btn{background:linear-gradient(105deg,rgba(255,255,255,.25),transparent 45%),${m};color:#FFF6E4;border-radius:28px;box-shadow:${block(m, 20)}}`; }, ask: (t) => t, js: [`tl.fromTo("#end-ft",{y:-900},{y:0,duration:.6,ease:"bounce.out"},0);`, `tl.fromTo("#end-ask",{y:900,rotation:-6},{y:0,rotation:0,duration:.5,ease:"back.out(1.3)"},.3);`, `tl.to("#end-ask",{y:16,duration:.12,repeat:1,yoyo:true,ease:"power2.in"},1.15);`] },
    logo: () => ({ light: false, css: `border-radius:14px;box-shadow:${block(PINE, 8)};background:${mix(PINE, W, 0.3)}` }),
  };
}

// ---------- grown: leaves, stems and petals, growing and swaying ----------
const CREAM = "#FCF8EA", MOSS = "#1E2A1D";
const leafOf = (b: Brand) => { const [r, g, z] = [1, 3, 5].map((i) => parseInt(b.main.slice(i, i + 2), 16)); return g > r && g > z ? b.main : mix("#5F9348", b.main, 0.16); };
const leaf = (w: number, a: string, z: string, turn = 0) => `<svg viewBox="0 0 100 200" width="${n1(w)}" height="${n1(w * 2)}" style="display:block;overflow:visible;${turn ? `transform:rotate(${turn}deg)` : ""}"><path d="M50 200C-14 150-8 52 50 0C108 52 114 150 50 200Z" fill="${a}"/><path d="M50 200C114 150 108 52 50 0Z" fill="${z}"/><path d="M50 196V14M50 160L16 128M50 160L84 128M50 122L12 88M50 122L88 88M50 84L22 56M50 84L78 56" fill="none" stroke="${mix(a, CREAM, 0.42)}" stroke-width="3" stroke-linecap="round"/></svg>`;
function grown(l: Look, kind: number): Skin {
  const grow = (a: string, origin: string, d: number, ease: string) => (s: string, t: number, tilt: number, sd: number) => [`tl.set("${s}",{transformOrigin:"${origin}"},0);`, tween(s, a.replace(/\[(-?\d+)\]/g, (_, k) => String(Number(k) * (sd < 0 ? -1 : 1))), `x:0,y:0,scale:1,scaleY:1,rotation:${n1(tilt * 0.4)}`, d, ease, t), tween(s, "opacity:0", "opacity:1", 0.08, "none", t)];
  // Leaf and flower as growing shapes. The picture is taller than wide, so the sideways part is stretched.
  const blade = (k: number) => poly(evens(28, (i) => { const u = (i / 27) * 2, up = u <= 1 ? u : 2 - u, w = Math.sin(Math.PI * up) ** 0.75 * (u <= 1 ? -1 : 1) * 62 * k; const o = 8 + Math.min(1, k / 1.75) * 62; return [-o + up * 190 * k * 0.72 + w * 0.9, 100 + o - up * 190 * k + w * 0.42]; }));
  const bloom = (k: number, turn: number) => poly(evens(48, (i) => { const w = (i / 48) * Math.PI * 2, r = k * (1 + 0.2 * Math.cos(6 * w + turn)) * 78; return [50 + Math.cos(w) * r * 1.78, 46 + Math.sin(w) * r]; }));
  const card = ["8% 50% 8% 50%", "46% 54% 52% 48%/52% 46% 54% 48%", "26px 26px 120px 26px"][kind], pill = [".12em .85em .12em .85em", ".7em", ".2em .2em .8em .2em"][kind];
  const T = [{ css: '"EB Garamond","Brand"', wide: 0.5, big: 1.14, strong: 700, quiet: 700, space: "-.02em" }, { css: '"Lato","Brand"', wide: 0.57, big: 1.02, strong: 900, quiet: 700, space: "-.03em" }, { css: '"Playfair Display","Brand"', wide: 0.56, big: 1, strong: 900, quiet: 700, space: "-.02em" }][kind];
  return {
    id: "grown", kind, cards: "stem", step: (i) => (i % 2 ? 62 : -62),
    rig: ({ id, w, s, H, rows, js, until, b, f }) => { const x = w / 2, g = f.dark ? mix(leafOf(b), CREAM, 0.42) : leafOf(b), d = Math.max(0.6, until + 0.5); js.push(tween(`#${id}-vn`, "strokeDashoffset:1", "strokeDashoffset:0", d, "power1.out", 0)); return `<svg width="${w}" height="${n1(H)}" viewBox="0 0 ${w} ${n1(H)}" style="position:absolute;left:0;top:0;overflow:visible"><path id="${id}-vn" d="M${x} -40C${x + 60} ${n1(H * 0.22)} ${x - 66} ${n1(H * 0.42)} ${x} ${n1(H * 0.6)}S${x + 40} ${n1(H * 0.9)} ${x - 10} ${n1(H + 90)}" pathLength="1" stroke-dasharray="1" fill="none" stroke="${mix(g, MOSS, 0.2)}" stroke-width="13" stroke-linecap="round"/></svg>${rows.flatMap((y, i) => [0, 1].map((k) => { const q = `${id}-lv${i}${k}`, r = (i % 2 ? 1 : -1) * (k ? -52 : 64), t = Math.min(until + 0.3, (d * (y + s * (k ? 0.8 : 0.35))) / H * 0.8); js.push(`tl.set("#${q}",{transformOrigin:"50% 100%"},0);`, tween(`#${q}`, `scale:0,rotation:${r}`, `scale:1,rotation:${r}`, 0.5, "back.out(2)", n3(t))); return put(leaf(k ? 46 : 62, g, mix(g, MOSS, 0.15)), x - (k ? 23 : 31), y + s * (k ? 0.8 : 0.35) - (k ? 92 : 124), k ? 46 : 62, k ? 92 : 124, q); })).join("")}`; },
    type: T, text: "Lato", rad: 30, low: kind === 0, drift: 12, thuds: [], pop: small('scale:0,rotation:-30,transformOrigin:"50% 100%"', "scale:1,rotation:0", 0.5, "back.out(1.8)"), box: { d: 0.4, ease: "power2.out" }, first: small('scaleY:.84,transformOrigin:"50% 100%"', "scaleY:1", 0.6, "back.out(1.6)"),
    ring: (c, w) => `box-shadow:0 0 0 ${w}px ${c},0 30px 44px -22px rgba(20,30,10,.6)`,
    link: (g, down, f, b) => { const c = f.dark ? mix(leafOf(b), CREAM, 0.5) : leafOf(b); return step(g, down, `<path d="M0 42C22 26 48 54 80 36" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round"/><path d="M34 40C30 14 50 4 66 6C66 24 56 40 34 40Z" fill="${c}"/><path d="M36 38L60 12" stroke="${CREAM}" stroke-opacity=".6" stroke-width="2.5"/>`); },
    moods: { problem: ["night", "blue", "deep"], answer: ["light", "burst"], brand: ["burst", "blue"], neutral: ["light", "blue", "deep"] },
    floors: (b) => { const m = strongOf(b), d = darkOf(b), g = leafOf(b), F = (n: string, bg: string, ...box: string[]) => floor(n, bg, CREAM, MOSS, [...box, CREAM, m, MOSS]); return { blue: F("blue", mix(m, "#4A5A38", 0.12), CREAM), glow: F("glow", mix(m, "#1C3020", 0.35), CREAM), night: F("night", mix(d, "#141F17", 0.72), mix(g, CREAM, 0.35)), deep: F("deep", mix(d, "#22382A", 0.6), mix(g, CREAM, 0.4)), light: F("light", mix(g, "#F8F3E2", 0.93), m), pale: F("pale", CREAM, m), burst: F("burst", mix(g, CREAM, contrast(g, m) < 1.3 ? 0.55 : 0.12), m, MOSS) }; },
    // Light that falls through leaves.
    ground: (f) => `radial-gradient(46% 22% at 22% 16%,rgba(255,255,230,${f.dark ? 0.16 : 0.75}),transparent),radial-gradient(40% 26% at 86% 44%,rgba(255,255,230,${f.dark ? 0.1 : 0.6}),transparent),radial-gradient(52% 24% at 30% 82%,rgba(255,255,230,${f.dark ? 0.12 : 0.55}),transparent),${f.bg}`,
    tex: (f) => (kind === 2 ? `background-image:${image(260, 260, `<g fill='${f.dark ? "#fff" : "#4A6B3A"}' fill-opacity='.09'><ellipse cx='60' cy='70' rx='9' ry='22' transform='rotate(28 60 70)'/><ellipse cx='190' cy='40' rx='9' ry='22' transform='rotate(-40 190 40)'/><ellipse cx='150' cy='180' rx='9' ry='22' transform='rotate(70 150 180)'/><ellipse cx='40' cy='210' rx='9' ry='22' transform='rotate(-12 40 210)'/></g>`)};background-size:260px 260px` : ""),
    deco: ({ f, b, id, n, len, js }) => {
      const g = leafOf(b), a = f.dark ? mix(f.bg, g, 0.55) : mix(g, CREAM, 0.16), z = mix(a, MOSS, 0.16), a2 = f.dark ? mix(f.bg, g, 0.32) : mix(g, CREAM, 0.42), z2 = mix(a2, MOSS, 0.12);
      if (kind === 0) return [[-95, -300, 150, 158, 0], [50, -330, 150, 214, 1], [870, 1590, 280, -28, 0], [700, 1710, 200, -62, 1]].map(([x, y, w, r, k], i) => { js.push(tween(`#${id}-o${i}`, `scale:.2,rotation:${r + 40}`, `scale:1,rotation:${r}`, 0.9, "back.out(1.3)", 0.04 + i * 0.06), ...sway(`#${id}-o${i}`, `rotation:${r}`, `rotation:${r + (i % 2 ? 7 : -7)}`, 1.25, 0.95 + i * 0.06, len)); return put(leaf(w, k ? a2 : a, k ? z2 : z), x, y, w, w * 2, `${id}-o${i}`, "transform-origin:50% 100%"); }).join("");
      if (kind === 1) { // A stem climbs on each side and opens its leaves on the way.
        const stem = (right: boolean) => { const x = (v: number) => (right ? 1080 - v : v), k = right ? 1 : 0, d = `M${x(20)} 1960C${x(110)} 1640 ${x(-10)} 1400 ${x(44)} 1120S${x(90)} 700 ${x(26)} 380`; js.push(tween(`#${id}-v${k}`, "strokeDashoffset:1", "strokeDashoffset:0", Math.min(2.2, Math.max(0.9, len * 0.7)), "power1.out", 0.05)); return `<path id="${id}-v${k}" d="${d}" pathLength="1" stroke-dasharray="1" fill="none" stroke="${z}" stroke-width="10" stroke-linecap="round"/>${[[62, 1640, 40], [22, 1420, -46], [36, 1200, 44], [70, 950, -38], [66, 720, 46]].map(([px, py, r], i) => { const q = `${id}-lf${k}${i}`, t = Math.min(len * 0.6, 0.2 + i * 0.24); js.push(`tl.set("#${q}",{transformOrigin:"50% 100%"},0);`, tween(`#${q}`, "scale:0", "scale:1", 0.5, "back.out(2)", t), ...sway(`#${q}`, "rotation:0", `rotation:${i % 2 ? 9 : -9}`, 1.1, t + 0.5, len)); return `<g transform="translate(${x(px)} ${py}) rotate(${right ? -r : r}) translate(-34 -136)"><g id="${q}"><svg width="68" height="136" viewBox="0 0 100 200" overflow="visible"><path d="M50 200C-14 150-8 52 50 0C108 52 114 150 50 200Z" fill="${i % 2 ? a2 : a}"/><path d="M50 200C114 150 108 52 50 0Z" fill="${i % 2 ? z2 : z}"/></svg></g></g>`; }).join("")}`; };
        return `<svg width="1080" height="1920" viewBox="0 0 1080 1920" style="position:absolute;inset:0">${stem(false)}${stem(true)}</svg>`; }
      // Petals and leaves drift down.
      return Array.from({ length: 8 }, (_, i) => { const x = (i * 311 + n * 97) % 1000, y = ((i * 457 + n * 211) % 1700) - 60, w = 34 + ((i * 13) % 34), s = i % 3 ? a : contrast(second(b), f.bg) > 1.3 ? second(b) : a2; js.push(tween(`#${id}-o${i}`, `y:0,rotation:${(i * 71) % 360}`, `y:${n1(len * (60 + ((i * 31) % 70)))},rotation:${((i * 71) % 360) + (i % 2 ? 130 : -130)}`, len, "none", 0), ...sway(`#${id}-p${i}`, "x:-34", "x:34", 1 + (i % 3) * 0.2, 0, len)); return put(`<div id="${id}-p${i}">${leaf(w, s, mix(s, MOSS, 0.14))}</div>`, x, y, w, w * 2, `${id}-o${i}`); }).join("");
    },
    joins: ([(a) => [cuts(a, blade(0.01), blade(1.75), 0.55, "power2.inOut")], (a) => [cuts(a, bloom(0, 0), bloom(1.75, 1.6), 0.55, "power2.inOut")], (a) => [cuts(a, wave("bottom", 112, 5, 1.5), wave("bottom", -12, 5, 1.5, 3), 0.5, "power2.inOut")], (a) => [cuts(a, wave("left", -22, 9, 1.2), wave("left", 122, 9, 1.2, 2.4), 0.5, "sine.inOut")]] as Join[]).map((_, i, all) => all[(i + kind) % 4]),
    css: (f, b) => { const g = leafOf(b); return `${vars(MOSS, "#5C6650", "#B0432E", "#3B7A3A")}
.card.pic,.card.pic::before{border-radius:30px}${kind === 0 ? "\n.card.big,.card.note,.card.big::before,.card.note::before{border-radius:36px 170px 36px 36px}" : ""}
.stmp{background:${CREAM};border:10px solid;border-radius:${card};font-family:${T.css},"Hindi",serif;box-shadow:0 30px 44px -22px rgba(20,30,10,.6)}${kind === 1 ? "\n.card.big,.card.note,.card.big::before,.card.note::before{border-radius:120px!important}" : ""}
.card{background:${CREAM};border-radius:${card};box-shadow:0 30px 44px -22px rgba(20,30,10,.6),inset 0 0 0 3px ${rgba(g, 0.35)}}
.card::before{content:"";position:absolute;inset:14px;border:2.5px solid ${rgba(g, 0.4)};border-radius:${card}}
.say.b{border-radius:${pill};padding:.06em .42em .14em}
.tag,.lab b{border-radius:${pill};padding:.22em .8em .32em;box-shadow:0 12px 18px -8px rgba(20,30,10,.5)}
.row{background:${CREAM};border-radius:${kind === 1 ? "60px" : "10px 56px 10px 56px"};box-shadow:0 20px 30px -18px rgba(20,30,10,.55),inset 0 0 0 3px ${rgba(g, 0.3)}}
.tb{background:${CREAM};color:${MOSS};border-radius:${pill};padding:.24em .9em .36em;box-shadow:0 20px 34px -16px rgba(20,30,10,.6)}
.bub{background:${CREAM};border-radius:44px 44px 44px 4px;box-shadow:0 20px 30px -18px rgba(20,30,10,.55)}.bub.me{background:${mix(g, CREAM, 0.6)};border-radius:44px 44px 4px 44px}`; },
    word: (s, t, i) => [`tl.fromTo("${s}",{y:70,scaleY:.2,rotation:${i % 2 ? 7 : -7},opacity:0,transformOrigin:"50% 100%"},{y:0,scaleY:1,rotation:0,opacity:1,duration:.46,ease:"power3.out"},${n3(t)});`],
    row: (s, t, i) => grow(`scale:.3,rotation:${i % 2 ? 12 : -12}`, i % 2 ? "100% 100%" : "0% 100%", 0.6, "back.out(1.5)")(s, t, 0, 1),
    ways: [grow("scale:0,rotation:[-34]", "50% 100%", 0.85, "elastic.out(1,.8)"), grow("y:-760,x:[260],rotation:[80]", "50% 50%", 1, "power2.out"), grow("scaleY:0,rotation:[8]", "50% 100%", 0.6, "back.out(1.7)"), grow("scale:0,rotation:[60]", "0% 100%", 0.8, "back.out(1.3)")],
    idle: (s, t, end, tilt) => sway(s, `rotation:${n1(tilt * 0.4)}`, `rotation:${n1(tilt * -0.3 + (tilt < 0 ? 2.4 : -2.4))}`, 1.15, t + 0.95, end),
    cam: { near: 0.04, drift: 0.035, time: 0.45, ease: "power2.inOut" }, shake: 0.35,
    inks: (b) => ({ M: b.main, D: darkOf(b), T: mix(leafOf(b), CREAM, 0.72), W: "#FFFDF3", R: "#C4523A", G: leafOf(b), A: "#DDA135", Y: "#F2DB91", S: "#BCC2A8", B: "#7A5233", C: "#A97B4F" }),
    art: (s) => s, tag: tags(CREAM, MOSS, "#B0432E", "#3B7A3A"),
    caps: (l, b) => `${capBox(l)}
.g span{display:inline-block;background:${CREAM};color:${MOSS};padding:.24em .86em .36em;border-radius:${pill};box-shadow:0 18px 30px -16px rgba(20,30,10,.6)}
.g.f-talk span{background:${mix(leafOf(b), MOSS, contrast(leafOf(b), CREAM) >= 4 ? 0 : 0.4)};color:${CREAM}}
.g i{padding:.02em .3em .1em;border-radius:${pill};background:${mix(leafOf(b), CREAM, 0.62)}}
.g.f-talk i{background:${CREAM};color:${MOSS}}`,
    capIn: (s, t) => [`tl.fromTo("${s}",{y:26,scale:.86,transformOrigin:"50% 100%"},{y:0,scale:1,duration:.24,ease:"back.out(1.5)"},${n3(t)});`],
    face: (html, b, f, js, len) => { const g = leafOf(b), a = contrast(g, f.bg) > 1.35 ? g : mix(g, CREAM, 0.45); js.push(...[0, 1, 2, 3].flatMap((i) => sway(`#hook-v${i}`, `rotation:${[-62, 62, -98, 98][i]}`, `rotation:${[-54, 54, -106, 106][i]}`, 0.9 + (i % 2) * 0.15, 0, len)), ...sway("#hook-fc", "rotation:-1.6", "rotation:1.6", 0.8, 0, len)); return `<div style="position:relative;width:760px;height:720px;flex:none">${[[120, 200], [500, 200], [90, 330], [530, 330]].map(([x, y], i) => put(leaf(150, i > 1 ? mix(a, CREAM, 0.25) : a, mix(a, MOSS, i > 1 ? 0.06 : 0.16)), x, y, 150, 300, `hook-v${i}`, "transform-origin:50% 100%")).join("")}<div style="position:absolute;left:90px;top:40px;width:580px;height:680px;border-radius:50% 50% 46% 46%/54% 54% 46% 46%;background:radial-gradient(90% 60% at 50% 20%,#fff,transparent 70%),${mix(g, CREAM, 0.72)};box-shadow:0 34px 44px -20px rgba(20,30,10,.55)"></div><div id="hook-fc" style="position:absolute;inset:0;display:flex;justify-content:center;align-items:flex-end;transform-origin:50% 100%;clip-path:path('M-60 -200H820V360H670C670 600 560 720 380 720S90 600 90 360H-60Z')">${html}</div></div>`; },
    edge: (b, id, js, len) => { const g = leafOf(b), sprig = (k: number) => [[-46, 0], [6, 1], [58, 0]].map(([r, c], i) => { js.push(...sway(`#${id}-e${k}${i}`, `rotation:${r}`, `rotation:${r + (i % 2 ? 7 : -7)}`, 1.2, 0, len)); return put(leaf(74, c ? mix(g, CREAM, 0.25) : g, mix(g, MOSS, c ? 0.05 : 0.18)), -37, -148, 74, 148, `${id}-e${k}${i}`, "transform-origin:50% 100%"); }).join(""); return `<div style="position:absolute;left:0;top:0;rotate:135deg;filter:drop-shadow(0 8px 8px rgba(20,30,10,.35))">${sprig(0)}</div><div style="position:absolute;right:0;bottom:0;rotate:-45deg;filter:drop-shadow(0 8px 8px rgba(20,30,10,.35))">${sprig(1)}</div>`; },
    end: { floor: "light", light: true, css: (f, b) => `#end-all{background:radial-gradient(70% 40% at 50% 30%,#fff,transparent),${f.bg}}\n.in{color:${MOSS}}.in p{color:#5C6650}\n.btn{background:${strongOf(b)};color:${CREAM};border-radius:${kind === 1 ? "2em" : ".3em 1.4em .3em 1.4em"};box-shadow:0 26px 34px -18px rgba(20,30,10,.65)}`, ask: (t) => t, js: [`tl.fromTo("#end-ft",{scale:.3,opacity:0,transformOrigin:"50% 100%"},{scale:1,opacity:1,duration:.7,ease:"back.out(1.5)"},0);`, `tl.fromTo("#end-ask",{scaleY:0,transformOrigin:"50% 100%"},{scaleY:1,duration:.55,ease:"back.out(1.7)"},.35);`, `tl.to("#end-ask",{rotation:1.2,duration:.5,repeat:1,yoyo:true,ease:"sine.inOut"},1);`] },
    logo: () => ({ light: false, css: `background:${CREAM};border-radius:4px 34px 4px 34px;padding:18px 34px` }),
  };
}

// ---------- toy, second: shining vinyl, and stickers that are slapped on ----------
const burst = (points: number, out: number, inner: number) => Array.from({ length: points * 2 }, (_, i) => { const a = (i * Math.PI) / points, r = i % 2 ? inner : out; return `${i ? "L" : "M"}${n1(50 + Math.sin(a) * r)} ${n1(50 - Math.cos(a) * r)}`; }).join("") + "Z";
function vinyl(l: Look, kind: number): Skin {
  const PAPER = "#FFFFFF", INK = "#15121D", r = 46, hard = (x: number, y: number, a = 0.3) => `${x}px ${y}px 0 rgba(8,6,20,${a})`, edge = (w: number, k = 1) => `box-shadow:0 0 0 ${w}px ${PAPER},${n1(w * 0.7 * k)}px ${n1(w * 1.1 * k)}px 0 ${w}px rgba(8,6,20,.3)`;
  const shine = "linear-gradient(118deg,rgba(255,255,255,.62) 0 17%,rgba(255,255,255,0) 17.4% 21%,rgba(255,255,255,.4) 21.4% 24%,rgba(255,255,255,0) 24.4%)";
  const slap = (a: string, d: number, ease: string) => (s: string, t: number, tilt: number, side: number) => [tween(s, `${a.replace(/\[(-?\d+)\]/g, (_, k) => String(Number(k) * (side < 0 ? -1 : 1)))},opacity:0`, `x:0,y:0,scale:1,scaleX:1,skewX:0,rotation:${n1(tilt * 1.15)},opacity:1`, d, ease, t)];
  const T = { css: '"Archivo Black","Brand"', wide: 0.7, big: 0.96, strong: 400, quiet: 400, space: "-.035em" };
  const stick = (i: number, w: number, c: string) => `<svg width="${w}" height="${w}" viewBox="0 0 100 100" style="overflow:visible;filter:drop-shadow(${hard(7, 10, 0.28)})"><path d="${[burst(8, 48, 27), "M58 2L14 58H44L36 98L86 38H54Z", burst(14, 48, 39), "M50 90C10 62 4 36 20 20C34 8 47 18 50 28C53 18 66 8 80 20C96 36 90 62 50 90Z"][i % 4]}" fill="${c}" stroke="#fff" stroke-width="9" stroke-linejoin="round" paint-order="stroke"/><path d="M30 36C33 28 38 25 44 24" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".85"/></svg>`;
  return {
    ...toy(l, 0), id: "vinyl", kind, cards: "pile", type: T, text: undefined, rad: r, drift: 0, low: false, thuds: [0, 1, 2, 3], pop: small("scale:2.1,rotation:12", "scale:1,rotation:-3", 0.16, "power4.in"), box: { d: 0.12, ease: "power4.out" }, first: small("scale:1.12,rotation:3", "scale:1,rotation:0", 0.2, "power4.out"),
    ring: (c, w) => `box-shadow:0 0 0 ${w + 3}px ${c},0 0 0 ${w + 13}px ${PAPER},10px 17px 0 ${w + 13}px rgba(8,6,20,.3)`,
    link: (g, down, f) => step(g, down, `<path d="M4 22H40V4L78 36L40 68V50H4Z" fill="${f.box}" stroke="#fff" stroke-width="7" stroke-linejoin="round" paint-order="stroke"/>`),
    step: (i) => (i % 2 ? 34 : -34),
    moods: { problem: ["night", "deep", "blue"], answer: ["burst", "light"], brand: ["burst", "blue"], neutral: ["blue", "burst", "light", "deep"] },
    floors: (b) => { const m = strongOf(b), d = darkOf(b), s = second(b), F = (n: string, bg: string, ...box: string[]) => floor(n, bg, PAPER, INK, [...box, INK, PAPER]); return { blue: F("blue", m, s, INK), glow: F("glow", mix(m, INK, 0.22), s, PAPER), night: F("night", mix(INK, m, 0.08), m, s), deep: F("deep", mix(d, INK, 0.45), s, PAPER), light: F("light", mix(m, PAPER, 0.84), m, INK), pale: F("pale", "#F4F2FA", m, INK), burst: F("burst", s, m, INK) }; },
    ground: (f) => { const other = mix(f.bg, f.dark ? "#000000" : f.name === "light" || f.name === "pale" ? "#FFFFFF" : "#000000", f.dark ? 0.16 : 0.09); return `linear-gradient(158deg,${f.bg} 0 57%,${other} 57.1% 100%)`; },
    tex: (f) => `background-image:radial-gradient(circle,${rgba(f.dark ? PAPER : INK, f.dark ? 0.13 : 0.09)} 0 11px,transparent 11.6px);background-size:46px 46px;-webkit-mask-image:linear-gradient(338deg,#000 4%,transparent 42%)`,
    deco: ({ f, b, id, n, len, js }) => { const s = second(b), c = [contrast(s, f.bg) > 1.25 ? s : strongOf(b), contrast(b.main, f.bg) > 1.25 ? b.main : PAPER === f.bg ? INK : "#FFD84D"]; return [[-44, 1500, 210], [992, 262, 150], [930, 1680, 200], [-70, 470, 130]].slice(0, 2 + (n % 2)).map(([x, y, w], i) => { const k = (n + i) % 4, tilt = [-14, 11, 16, -9][i]; js.push(...slap("scale:2.4,rotation:[40]", 0.17, "power4.in")(`#${id}-o${i}`, 0.12 + i * 0.13, tilt / 1.5, i % 2 ? 1 : -1), ...sway(`#${id}-o${i}`, `rotation:${tilt}`, `rotation:${tilt + 7}`, 0.42, 0.5 + i * 0.13, len, "power1.inOut")); return put(stick(k, w, c[i % 2]), x, y, w, w, `${id}-o${i}`); }).join(""); },
    joins: ([(a) => [cuts(a, "polygon(100% 100%,100% 100%,100% 100%)", "polygon(-110% 100%,100% -110%,100% 100%)", 0.3, "power3.in")], (a) => [tween(a, "scale:1.42,rotation:7,opacity:0", "scale:1,rotation:0,opacity:1", 0.2, "power4.in", 0)], (a) => [cuts(a, "inset(0% 50% 0% 50%)", "inset(0% 0% 0% 0%)", 0.24, "power4.out")], (a) => [cuts(a, "polygon(0% 0%,0% 0%,0% 50%,100% 50%,100% 50%,100% 100%,100% 100%,100% 50%,0% 50%)", "polygon(0% 0%,100% 0%,100% 50%,100% 50%,100% 50%,100% 100%,0% 100%,0% 50%,0% 50%)", 0.3, "power4.inOut")]] as Join[]),
    css: (f, b) => { const m = strongOf(b); return `${vars(INK, "#55506A")}
.stmp{background:${PAPER};border:20px solid;border-radius:30px;font-family:${T.css},"Hindi",sans-serif;${edge(12)}}
.card{background:${shine},${mix(m, PAPER, 0.86)};border-radius:${r}px;${edge(13)}}
.card.big,.card.note{border-radius:${r + 8}px}.card.pic{background:${PAPER}}
.say.b{border-radius:.22em;padding:.1em .34em .16em;${edge(11)}}
.tag,.lab b{border-radius:16px;padding:.3em .64em .38em;font-family:${T.css},"Hindi",sans-serif;font-weight:400;letter-spacing:-.02em;${edge(7)}}
.find{border-radius:34px!important;${edge(10)}}
.bub{background:${PAPER};color:${INK};border-radius:38px 38px 38px 0;box-shadow:${hard(9, 13)}}.bub.me{background:${mix(second(b), PAPER, 0.4)};border-radius:38px 38px 0 38px}
.row{background:${mix(m, PAPER, 0.9)};border-radius:26px;${edge(9)}}
.tb{background:${PAPER};color:${INK};border-radius:18px;font-family:${T.css},"Hindi",sans-serif;font-weight:400;letter-spacing:-.03em;padding:.34em .6em .44em;box-shadow:${hard(9, 13, 0.36)}}`; },
    word: (s, t, i) => [`tl.fromTo("${s}",{scale:1.7,rotation:${i % 2 ? 9 : -9},opacity:0},{scale:1,rotation:0,opacity:1,duration:.14,ease:"power4.in"},${n3(t)});`],
    row: (s, t, i) => [tween(s, `x:${i % 2 ? 1100 : -1100},skewX:${i % 2 ? 22 : -22}`, "x:0,skewX:0", 0.3, "back.out(1.5)", t)],
    ways: [slap("scale:2.2,rotation:[24]", 0.2, "power4.in"), slap("x:[1100],skewX:[-26]", 0.32, "back.out(1.4)"), slap("scaleX:0,rotation:[-10]", 0.26, "back.out(2)"), slap("y:-1000,rotation:[-18]", 0.3, "power4.in")],
    idle: (s, t, end, tilt) => sway(s, `rotation:${n1(tilt * 1.15)}`, `rotation:${n1(tilt * 1.15 + (tilt < 0 ? 2.2 : -2.2))}`, 0.5, t + 0.5, end, "power1.inOut"),
    cam: { near: 0.09, drift: 0.02, time: 0.09, ease: "power4.out" }, shake: 1.2,
    inks: (b) => ({ M: b.main, D: darkOf(b), T: mix(b.main, W, 0.72), W, R: "#FF3B4E", G: "#00B67A", A: "#FFB020", Y: "#FFE04D", S: "#A9A4C2", B: "#8A4F2B", C: "#C98350" }),
    art: (s) => `<div style="display:flex;filter:drop-shadow(${hard(6, 9, 0.24)})">${s}</div>`, tag: tags(PAPER, INK, "#E0243A", "#00875C"),
    caps: (l, b) => `${capBox(l)}
.g{font-family:${T.css},"Hindi",sans-serif;font-weight:400;letter-spacing:-.03em;text-shadow:${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `${n1(Math.cos((a * Math.PI) / 180) * 6)}px ${n1(Math.sin((a * Math.PI) / 180) * 6)}px 0 ${INK}`).join(",")},6px 12px 0 ${INK}}
.g i{display:inline-block;background:${second(b)};color:${on(second(b), PAPER, INK)};padding:0 .22em .06em;border-radius:.2em;transform:rotate(-3deg);text-shadow:none;box-shadow:0 0 0 7px ${PAPER},5px 9px 0 7px ${INK}}`,
    capIn: (s, t) => [`tl.fromTo("${s}",{scale:1.28},{scale:1,duration:.1,ease:"power4.out"},${n3(t)});`],
    // Cut out like a sticker, before a turning star.
    face: (html, b, f, js, len) => { js.push(`tl.fromTo("#hook-st",{rotation:0},{rotation:${n1(len * 24)},duration:${n3(len)},ease:"none"},0);`, ...sway("#hook-fc", "rotation:-3", "rotation:2.5", 0.4, 0, len, "power1.inOut")); return `<div id="hook-fc" style="position:relative;width:760px;height:700px;flex:none"><svg id="hook-st" width="760" height="760" viewBox="0 0 100 100" style="position:absolute;left:0;top:-20px;overflow:visible"><path d="${burst(18, 50, 41)}" fill="${contrast(second(b), f.bg) > 1.25 ? second(b) : PAPER}"/></svg><div style="position:absolute;inset:0;display:flex;justify-content:center;align-items:flex-end;filter:drop-shadow(9px 0 0 #fff) drop-shadow(-9px 0 0 #fff) drop-shadow(0 9px 0 #fff) drop-shadow(0 -9px 0 #fff) drop-shadow(${hard(12, 16)})">${html}</div></div>`; },
    edge: () => `<div style="position:absolute;inset:0;border:24px solid ${PAPER}"></div><div style="position:absolute;inset:24px;box-shadow:inset 9px 13px 0 rgba(8,6,20,.22)"></div>`,
    end: { floor: "burst", light: true, css: (f, b) => `#end-all{background:${f.bg}}\n.in{color:${f.ink};font-family:${T.css},"Hindi",sans-serif;font-weight:400}.in p{color:${f.ink}}\n.btn{background:${shine},${f.box};color:${f.onBox};border-radius:34px;font-weight:400!important;${edge(14)}}`, ask: (t) => t, js: [`tl.fromTo("#end-ft",{scale:1.9,rotation:-14,opacity:0},{scale:1,rotation:0,opacity:1,duration:.18,ease:"power4.in"},0);`, `tl.fromTo("#end-ask",{scale:2.1,rotation:12,opacity:0},{scale:1,rotation:-3,opacity:1,duration:.18,ease:"power4.in"},.38);`, `tl.to("#end-ask",{rotation:2,duration:.3,repeat:4,yoyo:true,ease:"power1.inOut"},.75);`] },
    logo: () => ({ light: false, css: `background:${PAPER};border-radius:18px;box-shadow:${hard(6, 9)}` }),
  };
}

// ---------- toy, third: clay, pressed and rolled by hand ----------
function clay(l: Look, kind: number): Skin {
  const MILK = "#FFF7EE", SOIL = "#2B2130", r = 70, soft = (a = 1) => `inset 0 ${n1(12 * a)}px ${n1(18 * a)}px rgba(255,255,255,.55),inset 0 ${n1(-16 * a)}px ${n1(24 * a)}px rgba(60,30,40,.2),0 ${n1(26 * a)}px ${n1(34 * a)}px -14px rgba(50,25,40,.45)`;
  // The lines of a thumb, very faint.
  const thumb = (a: number) => image(300, 300, [26, 48, 70, 92, 114, 136].map((k) => `<ellipse cx='150' cy='150' rx='${k * 0.78}' ry='${k}' transform='rotate(24 150 150)' fill='none' stroke='#5A3040' stroke-opacity='${a}' stroke-width='7'/>`).join(""));
  const pebble = ["26% 32% 28% 24% / 30% 24% 32% 26%", "30% 24% 26% 32% / 25% 31% 24% 30%"], round = "50% 47% 52% 49% / 48% 52% 48% 51%";
  const press = (a: string, d: number, ease: string, origin = "50% 100%") => (s: string, t: number, tilt: number, side: number) => [`tl.set("${s}",{transformOrigin:"${origin}"},0);`, tween(s, a.replace(/\[(-?\d+)\]/g, (_, k) => String(Number(k) * (side < 0 ? -1 : 1))), `x:0,y:0,scaleX:1,scaleY:1,rotation:${n1(tilt)}`, d, ease, t), tween(s, "opacity:0", "opacity:1", 0.06, "none", t)];
  const blob = (k: number, up = 60) => poly(evens(28, (i) => { const a = (i / 28) * Math.PI * 2, q = k * (1 + 0.09 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 5)); return [50 + Math.sin(a) * q, up - Math.cos(a) * q * 0.62]; }));
  // Two sheets that are pressed together: k is how far each one reaches.
  const squeeze = (k: number) => { const top = evens(13, (i) => [i * (100 / 12), k + Math.sin(i * 1.3) * 2.4]), low = evens(13, (i) => [i * (100 / 12), 100 - k + Math.sin(i * 1.3) * 2.4]); return poly([[0, -5], [100, -5], ...[...top].reverse(), ...low, [100, 105], [0, 105]]); };
  const T = { css: '"Outfit","Brand"', wide: 0.6, big: 1.04, strong: 900, quiet: 700, space: "-.03em" }, roll = (c: string, w: number, d: string, gid: string) => `<svg id="${gid}" width="420" height="300" viewBox="0 0 420 300" style="overflow:visible;filter:drop-shadow(0 16px 12px rgba(50,25,40,.3))"><path d="${d}" fill="none" stroke="${mix(c, SOIL, 0.2)}" stroke-width="${w}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w * 0.84}" stroke-linecap="round" transform="translate(-2 -4)"/><path d="${d}" fill="none" stroke="#fff" stroke-opacity=".34" stroke-width="${w * 0.2}" stroke-linecap="round" transform="translate(-6 -15)"/></svg>`;
  return {
    ...toy(l, 0), id: "clay", kind, cards: "disc", type: T, text: "Outfit", rad: r, drift: 6, low: true, thuds: [0], pop: small("scaleX:1.7,scaleY:.1", "scaleX:1,scaleY:1", 0.42, "elastic.out(1,.5)"), box: { d: 0.3, ease: "back.out(2)" }, first: small("scaleX:1.08,scaleY:.86", "scaleX:1,scaleY:1", 0.55, "elastic.out(1,.5)"),
    ring: (c, w) => `box-shadow:inset 0 0 0 ${w + 7}px ${c},0 26px 34px -14px rgba(50,25,40,.45)`,
    link: (g, down, f) => step(g, down, `<path d="M8 36H66M48 16l20 20-20 20" fill="none" stroke="${mix(f.box, SOIL, 0.18)}" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 34H66M48 14l20 20-20 20" fill="none" stroke="${f.box}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>`),
    step: (i) => [-46, 40, -22, 46][i % 4],
    moods: { problem: ["deep", "blue", "night"], answer: ["light", "burst"], brand: ["burst", "light"], neutral: ["burst", "light", "blue"] },
    floors: (b) => { const m = strongOf(b), d = darkOf(b), s = second(b), F = (n: string, bg: string, ...box: string[]) => floor(n, bg, MILK, SOIL, [...box, MILK, SOIL]); return { blue: F("blue", mix(m, MILK, 0.12), MILK, s), glow: F("glow", mix(m, SOIL, 0.24), MILK), night: F("night", mix(SOIL, d, 0.35), s, MILK), deep: F("deep", mix(d, SOIL, 0.35), s, MILK), light: F("light", mix(m, MILK, 0.8), m, SOIL), pale: F("pale", MILK, m), burst: F("burst", mix(s, MILK, 0.42), m, SOIL) }; },
    ground: (f) => `radial-gradient(70% 34% at 24% 12%,${rgba(f.dark ? "#FFFFFF" : "#FFFFFF", f.dark ? 0.12 : 0.5)},transparent),radial-gradient(120% 50% at 60% 108%,rgba(60,30,40,${f.dark ? 0.4 : 0.2}),transparent),${f.bg}`,
    tex: (f) => `background-image:${thumb(f.dark ? 0.1 : 0.055)},${thumb(f.dark ? 0.08 : 0.045)};background-size:520px 520px,760px 760px;background-position:60px 90px,-180px 300px`,
    deco: ({ f, b, id, n, len, js }) => {
      const s = second(b), fits = [mix(b.main, MILK, 0.2), mix(s, MILK, 0.15), mix(b.main, s, 0.5), MILK, mix(b.main, MILK, 0.6), darkOf(b)].filter((x) => contrast(x, f.bg) > 1.22), c = [0, 1, 2].map((i) => fits[i % fits.length]);
      const coil = n % 2 ? "M30 230C120 60 210 60 220 160S330 250 390 90" : "M40 120C130 20 250 60 220 150S90 210 130 130S300 60 390 170", [x, y] = n % 2 ? [760, 1560] : [-150, 1540];
      js.push(...press("scaleX:.2,scaleY:.2,rotation:[50]", 0.7, "elastic.out(1,.55)", "50% 50%")(`#${id}-o0`, 0.1, n % 2 ? -8 : 12, 1), ...sway(`#${id}-o0`, `rotation:${n % 2 ? -8 : 12}`, `rotation:${n % 2 ? -2 : 6}`, 1.1, 0.85, len));
      return put(roll(c[n % 3], 62, coil, `${id}-ro`), x, y, 420, 300, `${id}-o0`) + [[932, 190, 170], [-60, 300, 130], [950, 380, 76]].slice(0, 2 + (n % 2)).map(([bx, by, w], i) => { const g = `${id}-b${i}`; js.push(`tl.set("#${g}",{transformOrigin:"50% 100%"},0);`, tween(`#${g}`, "y:-700", "y:0", 0.34, "power2.in", 0.05 + i * 0.09), tween(`#${g}`, "scaleX:1.32,scaleY:.62", "scaleX:1,scaleY:1", 0.7, "elastic.out(1,.4)", 0.39 + i * 0.09, true)); return put("", bx, by, w, w, g, `border-radius:${round};background:radial-gradient(circle at 34% 28%,rgba(255,255,255,.55),transparent 46%),${c[(n + i + 1) % 3]};box-shadow:${soft(w / 170)}`); }).join("");
    },
    joins: ([(a) => [cuts(a, squeeze(-6), squeeze(56), 0.4, "power3.inOut")], (a) => [cuts(a, blob(0), blob(215), 0.5, "power2.in")], (a) => [`tl.set("${a}",{transformOrigin:"50% 100%"},0);`, tween(a, "y:1920,scaleY:1.18", "y:0,scaleY:1", 0.55, "back.out(1.15)", 0)]] as Join[]),
    css: (f, b) => { const m = strongOf(b); return `${vars(SOIL, "#6B5868", "#CF3F3B", "#2C8C62")}
.stmp{background:${MILK};border:18px solid;border-radius:${pebble[0]};font-family:${T.css},"Hindi",sans-serif;box-shadow:${soft()}}
.card{background:${thumb(0.05)} 60% 40%/340px,${MILK};border-radius:${r}px ${r + 18}px ${r - 10}px ${r + 12}px;box-shadow:${soft()}}
.card.dsc{border-radius:${round}}
.card.big,.card.pic,.card.note{border-radius:${r}px ${r + 16}px ${r - 8}px ${r + 10}px}
.say.b{border-radius:.42em .5em .38em .46em;padding:.12em .42em .2em;box-shadow:${soft(0.8)}}
.tag,.lab b{border-radius:26px 32px 24px 30px;padding:.34em .78em .44em;box-shadow:${soft(0.5)}}
.find{border-radius:70px 80px 66px 76px!important}
.bub{background:${MILK};color:${SOIL};border-radius:56px 62px 58px 16px;box-shadow:${soft(0.6)}}.bub.me{background:${mix(m, MILK, 0.6)};border-radius:62px 56px 16px 58px}
.row{background:${MILK};border-radius:52px 60px 48px 56px;box-shadow:${soft(0.7)}}
.tb{background:${MILK};color:${SOIL};border-radius:36px 42px 34px 40px;padding:.4em .8em .5em;box-shadow:${soft(0.7)}}`; },
    word: (s, t) => [`tl.set("${s}",{transformOrigin:"50% 100%"},0);`, `tl.fromTo("${s}",{scaleX:1.5,scaleY:.12,opacity:0},{scaleX:1,scaleY:1,opacity:1,duration:.5,ease:"elastic.out(1,.55)"},${n3(t)});`],
    row: (s, t) => [`tl.set("${s}",{transformOrigin:"50% 100%"},0);`, tween(s, "scaleX:1.2,scaleY:0", "scaleX:1,scaleY:1", 0.55, "elastic.out(1,.6)", t)],
    ways: [(s, t, tilt) => [`tl.set("${s}",{transformOrigin:"50% 100%"},0);`, tween(s, `y:-1300,rotation:${n1(tilt)}`, "y:0", 0.3, "power2.in", t), tween(s, "scaleX:1.3,scaleY:.62", "scaleX:1,scaleY:1", 0.75, "elastic.out(1,.42)", t + 0.3, true)], press("scaleX:0,scaleY:0", 0.7, "elastic.out(1,.55)", "50% 50%"), press("x:[1200],rotation:[300]", 0.6, "power3.out", "50% 50%"), press("scaleX:.5,scaleY:0,y:120", 0.65, "elastic.out(1,.55)")],
    idle: (s, t, end) => sway(s, "scaleX:1,scaleY:1", "scaleX:1.035,scaleY:.968", 0.7, t + 1.1, end),
    cam: { near: 0.05, drift: 0.018, time: 0.24, ease: "back.out(2)" }, shake: 0.7,
    inks: (b) => ({ M: b.main, D: darkOf(b), T: mix(b.main, MILK, 0.68), W: MILK, R: "#DB4C46", G: "#3E9E74", A: "#EFA63A", Y: "#F9D582", S: "#BFB0BC", B: "#8B5A42", C: "#BD8360" }),
    art: (s) => `<div style="display:flex;filter:drop-shadow(0 -4px 1px rgba(255,255,255,.5)) drop-shadow(0 8px 4px rgba(60,30,40,.32))">${s}</div>`, tag: tags(MILK, SOIL, "#CF3F3B", "#2C8C62"),
    caps: (l, b) => `${capBox(l)}
.g span{display:inline-block;background:${MILK};color:${SOIL};padding:.4em .95em .52em;border-radius:46px 54px 42px 50px;box-shadow:${soft(0.7)}}
.g.f-talk span{background:${SOIL};color:${MILK}}
.g i{color:${contrast(strongOf(b), MILK) >= 3 ? strongOf(b) : SOIL}}.g.f-talk i{color:${mix(second(b), MILK, 0.35)}}`,
    capIn: (s, t) => [`tl.fromTo("${s}",{scaleX:1.12,scaleY:.7},{scaleX:1,scaleY:1,duration:.34,ease:"elastic.out(1,.6)"},${n3(t)});`],
    // Before a dent that a thumb has pressed into the wall.
    face: (html, b, _f, js, len) => { js.push(`tl.set("#hook-fc",{transformOrigin:"50% 100%"},0);`, ...sway("#hook-fc", "scaleX:1,scaleY:1", "scaleX:1.025,scaleY:.975", 0.6, 0, len)); const c = mix(second(b), MILK, 0.3); return `<div id="hook-fc" style="position:relative;width:760px;height:700px;flex:none"><div style="position:absolute;left:30px;top:20px;width:700px;height:690px;border-radius:${round};background:${thumb(0.12).replaceAll('"', "&quot;")} 50% 50%/620px,${c};box-shadow:inset 0 34px 44px rgba(60,30,40,.34),inset 0 -14px 22px rgba(255,255,255,.4)"></div><div style="position:absolute;inset:0;display:flex;justify-content:center;align-items:flex-end;clip-path:path('M-60 -200H820V380H716C716 590 570 706 380 706S44 590 44 380H-60Z')">${html}</div></div>`; },
    edge: (b) => `<div style="position:absolute;inset:30px;border-radius:84px 104px 78px 96px;box-shadow:0 0 0 160px ${mix(strongOf(b), MILK, 0.72)},inset 0 14px 18px rgba(60,30,40,.34)"></div>`,
    end: { floor: "light", light: true, css: (f, b) => `#end-all{background:${f.bg}}\n.in{color:${f.ink}}.in p{color:${mix(f.ink, f.bg, 0.3)}}\n.btn{background:${strongOf(b)};color:${on(strongOf(b), MILK, SOIL)};border-radius:66px 78px 60px 72px;padding:.76em 1.2em .88em!important;box-shadow:${soft()}}`, ask: (t) => t, js: [`tl.fromTo("#end-ft",{y:-700},{y:0,duration:.3,ease:"power2.in"},0);`, `tl.fromTo("#end-ft",{scaleX:1.3,scaleY:.6,transformOrigin:"50% 100%"},{scaleX:1,scaleY:1,duration:.8,ease:"elastic.out(1,.42)",immediateRender:false},.3);`, `tl.fromTo("#end-ask",{scaleX:1.4,scaleY:0,transformOrigin:"50% 100%"},{scaleX:1,scaleY:1,duration:.7,ease:"elastic.out(1,.5)"},.5);`] },
    logo: () => ({ light: false, css: `background:${MILK};border-radius:28px 34px 26px 32px;box-shadow:${soft(0.4)};padding:22px 32px` }),
  };
}

// ---------- studio: a modern photo studio, tiles that fit together, calm and quick ----------
const COAL_ = "#14161F", SNOW = "#FBFAF7";
function modern(l: Look, kind: number): Skin {
  const r = [34, 26, 40][kind], lift = (k = 1) => `0 ${n1(30 * k)}px ${n1(54 * k)}px -${n1(26 * k)}px rgba(10,14,30,.42)`, glide = (a: string, d: number, ease = "expo.out") => (s: string, t: number, tilt: number, side: number) => [tween(s, a.replace(/\[(-?\d+)\]/g, (_, k) => String(Number(k) * (side < 0 ? -1 : 1))), "x:0,y:0,scale:1,rotation:0", d, ease, t), tween(s, "opacity:0", "opacity:1", 0.1, "none", t)];
  const door = (a: string) => `inset(${a} round 70px)`, T = { css: '"Brand",sans-serif', wide: 0.62, big: 1.16, strong: [800, 700, 800][kind], quiet: [600, 500, 600][kind], space: ["-.04em", "-.03em", "-.035em"][kind] };
  return {
    ...toy(l, 0), id: "studio", kind, cards: "tiles", type: T, rad: r, drift: 0, low: kind === 1, thuds: [], pop: small("scale:.6,opacity:0", "scale:1,opacity:1", 0.34, "back.out(1.5)"), box: { d: 0.34, ease: "expo.out" }, first: small("y:26,scale:.98", "y:0,scale:1", 0.5, "expo.out"),
    ring: (c, w) => `box-shadow:inset 0 0 0 ${w}px ${c},${lift()}`,
    link: (g, down, f) => step(g, down, `<circle cx="40" cy="36" r="34" fill="${f.box}"/><path d="M26 36h26M42 25l11 11-11 11" fill="none" stroke="${f.onBox}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`),
    moods: [{ problem: ["night", "deep"], answer: ["blue", "light"], brand: ["burst", "light"], neutral: ["blue", "pale", "deep"] }, { problem: ["deep", "pale"], answer: ["light", "blue"], brand: ["burst", "light"], neutral: ["light", "pale", "blue"] }, { problem: ["night", "deep"], answer: ["blue", "glow"], brand: ["burst", "night"], neutral: ["deep", "blue", "night"] }][kind],
    floors: (b) => { const m = strongOf(b), d = darkOf(b), s = second(b), F = (n: string, bg: string, ...box: string[]) => floor(n, bg, W, COAL_, [...box, W, COAL_]), sun = "#FBE2BC";
      return { blue: F("blue", kind === 2 ? mix(m, "#0B0D18", 0.3) : m, W, s), glow: F("glow", kind === 1 ? mix(m, d, 0.12) : mix(m, W, kind === 2 ? 0.06 : 0.12), W), night: F("night", mix(COAL_, d, kind === 2 ? 0.34 : 0.16), s, W), deep: F("deep", mix(d, COAL_, 0.42), s, W), light: F("light", mix(m, W, kind === 1 ? 0.74 : 0.8), m, COAL_), pale: F("pale", kind === 1 ? sun : mix(m, SNOW, 0.9), m, COAL_), burst: F("burst", kind === 1 ? mix(s, SNOW, 0.12) : mix(m, d, 0.18), W, COAL_) }; },
    // A studio wall that runs into the floor without an edge, lit from one side.
    ground: (f) => (kind === 2 ? `radial-gradient(60% 34% at 16% 20%,${rgba(mix(f.bg, W, 0.42), 0.55)},transparent),radial-gradient(56% 30% at 92% 74%,${rgba(mix(f.bg, "#FF8A5C", 0.55), 0.4)},transparent),${f.bg}` : `linear-gradient(180deg,transparent 0 70%,${rgba(f.dark ? "#000000" : "#3A2A18", f.dark ? 0.16 : 0.06)} 79%,transparent 92%),radial-gradient(90% 56% at 30% 24%,${mix(f.bg, W, f.dark ? 0.12 : 0.28)},${f.bg} 72%)`),
    tex: () => "",
    deco: ({ f, id, n, len, js }) => {
      const g = `${id}-o0`, pale = rgba(W, contrast(f.bg, W) > 2 ? 0.07 : 0.26);
      if (kind === 1) { js.push(tween(`#${g}`, "x:-70", "x:70", len, "none", 0)); return `<div id="${g}" style="position:absolute;left:${n % 2 ? 40 : 330}px;top:-120px;width:760px;height:2200px;opacity:.9"><div style="position:absolute;inset:0;transform:skewX(${n % 2 ? 16 : -16}deg);background:linear-gradient(90deg,${pale} 0 29%,transparent 29% 36%,${pale} 36% 65%,transparent 65% 72%,${pale} 72% 100%);-webkit-mask-image:linear-gradient(transparent,#000 26%,#000 52%,transparent 78%)"></div></div>`; }
      if (kind === 2) { const x = [70, 930, 500][n % 3]; js.push(tween(`#${g}`, "opacity:.35", "opacity:1", Math.min(1, len * 0.6), "power2.out", 0)); return `<div id="${g}" style="position:absolute;inset:0"><i style="position:absolute;left:${x}px;top:-40px;width:12px;height:${[760, 980, 420][n % 3]}px;border-radius:9px;background:${mix(f.box, W, 0.5)};box-shadow:0 0 60px 18px ${rgba(mix(f.box, W, 0.2), 0.34)}"></i></div>`; }
      const [x, y, w] = [[620, -240, 900], [-420, 1180, 1000], [560, 1260, 860]][n % 3]; js.push(tween(`#${g}`, "scale:.94", "scale:1.05", len, "none", 0)); return `<div id="${g}" style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${w}px;border-radius:50%;background:${rgba(W, f.dark ? 0.07 : 0.55)}"></div>`;
    },
    joins: ([(a) => [cuts(a, door("100% 0% 0% 0%"), door("0% 0% 0% 0%"), 0.46, "expo.inOut")], (a) => [cuts(a, door("0% 0% 0% 100%"), door("0% 0% 0% 0%"), 0.44, "expo.inOut")], (a) => [cuts(a, door("50% 12% 50% 12%"), door("0% 0% 0% 0%"), 0.46, "expo.inOut")], (a) => [tween(a, "scale:1.16,opacity:0", "scale:1,opacity:1", 0.42, "expo.out", 0)]] as Join[]).map((_, i, all) => all[(i + kind) % 4]),
    css: (f, b) => { const m = strongOf(b), tile = kind === 1 ? "#FFFFFF" : kind === 2 ? mix(W, m, 0.05) : W; return `${vars(COAL_, "#535A6C", "#D93A34", "#138A5E")}
.card{background:${tile};border-radius:${r}px;box-shadow:${lift()}}
.card.tile .ic{display:flex;align-items:center;justify-content:center;flex:none;border-radius:50%;background:${mix(m, W, 0.88)}}
.card.big{border-radius:${r + 12}px}
.stmp{background:${tile};border:14px solid;border-radius:${r}px}
.say.b{border-radius:${n1(r * 0.6)}px;padding:.08em .32em .14em}
.tag,.lab b{border-radius:${n1(r * 0.55)}px;padding:.3em .72em .38em;box-shadow:${lift(0.5)}}
.find{border-radius:${r}px!important}
.bub{background:${tile};color:${COAL_};border-radius:${r}px ${r}px ${r}px 10px;box-shadow:${lift(0.6)}}.bub.me{background:${m};--ct:#fff;color:#fff;border-radius:${r}px ${r}px 10px ${r}px;box-shadow:${contrast(m, f.bg) < 1.5 ? `inset 0 0 0 3px ${rgba(W, 0.75)}` : lift(0.6)}}
.row{background:${tile};border-radius:${n1(r * 0.8)}px;box-shadow:${lift(0.7)}}
.tb{background:${tile};color:${COAL_};border-radius:${n1(r * 0.6)}px;padding:.36em .8em .44em;box-shadow:${lift(0.6)}}`; },
    word: (s, t) => [tween(s, "yPercent:62,opacity:0", "yPercent:0,opacity:1", 0.42, "expo.out", t)],
    row: (s, t, i) => [tween(s, `x:${i % 2 ? 160 : -160},opacity:0`, "x:0,opacity:1", 0.46, "expo.out", t)],
    ways: [glide("y:170,scale:.96", 0.52), glide("x:[420],scale:.96", 0.54), glide("scale:.72", 0.46, "back.out(1.25)"), glide("y:-190,scale:.97", 0.54)],
    idle: (s, t, end) => sway(s, "y:0", "y:-9", 1.05, t + 0.7, end),
    cam: { near: 0.045, drift: 0.022, time: 0.34, ease: "power3.inOut" }, shake: 0.35,
    inks: (b) => ({ M: b.main, D: darkOf(b), T: mix(b.main, W, 0.78), W, R: "#E0443D", G: "#1B9C6C", A: "#F0A33A", Y: "#FFDB8A", S: "#B4BBCB", B: "#8A5D3F", C: "#BD8258" }), art: (s) => s, tag: tags(W, COAL_, "#D93A34", "#138A5E"),
    caps: (l, b) => `${capBox(l)}
.g span{display:inline-block;background:${rgba(COAL_, 0.9)};color:#fff;padding:.34em .78em .44em;border-radius:${n1(r * 0.7)}px}
.g.f-talk span{background:#fff;color:${COAL_}}
.g i{color:${lit(mix(second(b), W, 0.2), COAL_, 7)}}.g.f-talk i{color:${strongOf(b)}}`,
    capIn: (s, t) => [tween(s, "y:14", "y:0", 0.2, "expo.out", t)],
    // In an arch, the way a portrait stands in a modern studio.
    face: (html, b, f, js, len) => { js.push(tween("#hook-fc", "scale:1", "scale:1.05", len, "none", 0)); const s = second(b), c = contrast(s, f.bg) > 1.3 ? s : mix(f.bg, W, 0.3); return `<div id="hook-fc" style="position:relative;width:760px;height:700px;flex:none"><div style="position:absolute;left:70px;top:40px;width:620px;height:660px;border-radius:310px 310px ${r}px ${r}px;background:linear-gradient(${mix(c, W, 0.28)},${c})"></div><div style="position:absolute;inset:0;display:flex;justify-content:center;align-items:flex-end;clip-path:path('M-60 -200H820V350H690V700H70V350H-60Z')">${html}</div></div>`; },
    edge: () => "",
    end: { floor: "blue", light: false, css: (f, b) => `#end-all{background:${f.bg}}\n.in{color:${f.ink}}.in p{color:${mix(f.ink, f.bg, 0.2)}}\n.btn{background:${f.box};color:${f.onBox};border-radius:${r}px}`, ask: (t) => t, js: [tween("#end-ft", "y:120,opacity:0", "y:0,opacity:1", 0.5, "expo.out", 0), tween("#end-ask", "y:90,opacity:0", "y:0,opacity:1", 0.5, "expo.out", 0.28), `tl.to("#end-ask",{scale:1.035,duration:.5,repeat:2,yoyo:true,ease:"sine.inOut"},.9);`] },
    logo: () => ({ light: false, css: `background:#fff;border-radius:20px;box-shadow:${lift(0.4)}` }),
  };
}

const ALL: Record<string, (l: Look, kind: number) => Skin> = { toy: (l, k) => [toy, vinyl, clay][k](l, k), fold, stitch, glass, parts, wood: (l, k) => wood(l, [0, 2, 1][k]), grown, studio: modern };
/** The look of the world this brand lives in. */
export function skinOf(l: Look): Skin {
  const K = l.motion ? motion(l) : (ALL[l.world ?? "toy"] ?? toy)(l, ((l.kind ?? 0) % 3 + 3) % 3), made = K.floors;
  // Whatever the brand colour is, words stay easy to read on it.
  const firm = (f: Floor): Floor => { let bg = f.bg; for (let i = 0; i < 14 && contrast(f.ink, bg) < 4.6; i++) bg = mix(bg, contrast(f.ink, "#000000") > contrast(f.ink, W) ? "#000000" : W, 0.05); return bg === f.bg ? f : { ...f, bg }; };
  return { ...K, floors: (b) => Object.fromEntries(Object.entries(made(b)).map(([n, f]) => [n, firm(f as Floor)])) as ReturnType<Skin["floors"]> };
}
export const SKINS = Object.keys(ALL);
