// The second way to draw a video: bold words, tilted cards with colour icons, and a background that changes with the point being made.
import { ACTS, STAGE, act, alive } from "./acts.ts";
import { ICONS } from "./icons.ts";
import { contrast, darkOf, mix, type Brand } from "./design.ts";
import type { Look } from "./look.ts";
import { PLACES, person, placeArt, whoIs, type Face, type Place } from "./people.ts";
import { bigPart, esc, moment, n3, type Hit, type Part, type Said, type Scene } from "./scenes.ts";

export const STUDIO_KINDS = ["phrase", "cards", "flow", "search", "list", "compare", "count", "chat", "photo", "brand", "act", "people", "keep"] as const;
type Box = { x: number; y: number; w: number; h: number };
/** One background with the colours that can be read on it. */
export type Floor = { name: string; bg: string; ink: string; soft: string; box: string; onBox: string; line: string; dark: boolean };
const RED = "#E5322D", GREEN = "#0FA873", AMBER = "#F59E0B", NIGHT = "#0E0F13", W = "#FFFFFF";
const on = (c: string) => (contrast(c, W) >= 3 ? W : NIGHT);
export function floors(b: Brand): Record<string, Floor> {
  const strong = contrast(b.main, W) >= 3.5, blue = strong ? b.main : darkOf(b), deep = mix(darkOf(b), "#05070F", 0.15), pop = strong ? W : b.main, tag = contrast(b.main, NIGHT) >= 2.2 ? b.main : mix(b.main, W, 0.3), dayBox = strong ? b.main : deep;
  const make = (name: string, bg: string, box: string, dark: boolean): Floor => ({ name, bg, ink: dark ? W : NIGHT, soft: dark ? "rgba(255,255,255,.78)" : "#4A5468", box, onBox: box === W ? blue : on(box), line: dark ? "rgba(255,255,255,.13)" : mix(b.main, W, 0.86), dark });
  return { blue: make("blue", blue, pop, true), glow: make("glow", mix(blue, deep, 0.35), pop, true), night: make("night", NIGHT, tag, true), deep: make("deep", deep, pop, true), light: make("light", mix(b.main, W, 0.94), dayBox, false), pale: make("pale", "#FBFCFE", dayBox, false), burst: make("burst", blue, pop, true) };
}
const MOOD: Record<string, string[]> = { problem: ["night", "blue", "deep"], answer: ["light", "blue"], brand: ["burst", "blue"], neutral: ["blue", "light", "deep"] };
const FAMILY: Record<string, string> = { blue: "brand", glow: "brand", burst: "brand", night: "dark", deep: "dark", light: "light", pale: "light" };
/** The background follows the point: dark for the problem, light for the answer. The next one is of another kind where the mood allows it, so a cut is always seen. */
export const pickFloor = (mood: string, before: string) => { const all = MOOD[mood] ?? MOOD.neutral; return all.find((x) => FAMILY[x] !== FAMILY[before]) ?? all.find((x) => x !== before)!; };

const texture = (l: Look, f: Floor) => f.name === "burst" ? "" : l.ground === "dots" ? `background-image:radial-gradient(${f.line} 5px,transparent 5.5px);background-size:60px 60px` : l.ground === "lines" ? `background-image:linear-gradient(${f.line} 3px,transparent 3px);background-size:100% 104px` : l.ground === "grid" || l.ground === "paper" ? `background-image:linear-gradient(${f.line} 2px,transparent 2px),linear-gradient(90deg,${f.line} 2px,transparent 2px);background-size:120px 120px` : "";
const shade = (f: Floor) => f.name === "glow" || f.name === "blue" ? `radial-gradient(circle at 50% 38%,${mix(f.bg, W, f.name === "glow" ? 0.2 : 0.08)} 0,${f.bg} 46%,${mix(f.bg, "#05070F", 0.38)} 100%)` : f.name === "deep" ? `linear-gradient(${f.bg},${mix(f.bg, "#05070F", 0.55)})` : f.name === "burst" ? f.bg : f.bg;
/** The background, how it comes in, and how it moves. */
export function backdrop(l: Look, f: Floor, id: string, length: number, n: number, first: boolean, still = false): Part {
  const js: string[] = [], hits: Hit[] = [], burst = f.name === "burst", far = Math.min(420, 60 + length * 70);
  js.push(burst ? `tl.fromTo("#${id}-tex",{rotation:0},{rotation:${n3(length * 7)},duration:${n3(length)},ease:"none"},0);` : `tl.fromTo("#${id}-tex",{y:0,x:0},{y:${n3((n % 2 ? -1 : 1) * far)},x:${n3(((n % 3) - 1) * far * 0.5)},duration:${n3(length)},ease:"none"},0);`);
  // A few soft shapes float past at their own speed, so the picture has depth.
  const orbs = burst || still || n % 3 === 0 ? [] : [[[-60, 1500, 150], [985, 520, 110]], [[960, 1380, 170], [-50, 300, 100]], [[-80, 820, 130], [900, 1640, 190]], [[1000, 900, 120], [120, 1700, 160]]][n % 4].map(([x, y, s], i) => { js.push(`tl.fromTo("#${id}-o${i}",{y:0,rotation:0},{y:${n3((i % 2 ? 1 : -1) * (far + 60 * i))},rotation:${n % 2 ? 50 : -50},duration:${n3(length)},ease:"none"},0);`); return `<div id="${id}-o${i}" style="position:absolute;left:${x}px;top:${y}px;width:${s}px;height:${s}px;border-radius:${l.shape === "sharp" ? "18%" : "50%"};background:radial-gradient(circle at 34% 30%,${mix(f.bg, W, f.dark ? 0.16 : 0.6)},${f.dark ? mix(f.bg, W, 0.04) : mix(f.bg, f.box, 0.06)})"></div>`; });
  if (!first) {
    const all = `#${id}-all`, zig = (y: number) => `polygon(${[...Array.from({ length: 13 }, (_, i) => `${n3((i * 100) / 12)}% ${y + (i % 2 ? 4 : 0)}%`), "100% 130%", "0% 130%"].join(",")})`;
    if (still) js.push(`tl.fromTo("${all}",{opacity:0},{opacity:1,duration:.16},0);`);
    else js.push([`tl.fromTo("${all}",{clipPath:"circle(0% at 50% 46%)"},{clipPath:"circle(125% at 50% 46%)",duration:.42,ease:"power3.inOut"},0);`, `tl.fromTo("${all}",{clipPath:"${zig(112)}"},{clipPath:"${zig(-12)}",duration:.42,ease:"power3.inOut"},0);`, `tl.fromTo("${all}",{y:1920},{y:0,duration:.38,ease:"power4.out"},0);`, `tl.fromTo("${all}",{scale:1.5,opacity:0,filter:"blur(30px)"},{scale:1,opacity:1,filter:"blur(0px)",duration:.34,ease:"power3.out"},0);`, `tl.fromTo("${all}",{clipPath:"polygon(0% 0%,0% 0%,-45% 100%,-45% 100%)"},{clipPath:"polygon(0% 0%,150% 0%,105% 100%,-45% 100%)",duration:.38,ease:"power3.inOut"},0);`, `tl.fromTo("${all}",{x:1080,rotation:8},{x:0,rotation:0,duration:.36,ease:"power4.out"},0);`][n % 6]);
    hits.push({ t: 0, kind: "whoosh" });
  }
  const rays = `repeating-conic-gradient(from 0deg,${mix(f.bg, f.box === W ? W : NIGHT, 0.16)} 0deg 10deg,transparent 10deg 20deg)`;
  return { css: `#${id}-all{position:absolute;inset:0;background:${shade(f)};overflow:hidden}\n.tex{position:absolute;${burst ? `left:-900px;top:-480px;width:2880px;height:2880px;background:${rays}` : `inset:${n3(-far - 20)}px;${texture(l, f)}`}}`, html: `<div class="tex" id="${id}-tex"></div>${orbs.join("")}`, js, hits };
}

const FONT: Record<Look["type"], { css: string; wide: number }> = { weights: { css: '"Brand"', wide: 0.62 }, serif: { css: '"Playfair Display","Brand"', wide: 0.6 }, condensed: { css: '"Narrow","Brand"', wide: 0.5 }, heavy: { css: '"Archivo Black","Brand"', wide: 0.72 }, hand: { css: '"Hand","Brand"', wide: 0.58 }, mono: { css: '"Space Mono","Brand"', wide: 0.64 } };
/** Four sizes, so the eye knows where to go: the one strong word or number, the headline, the labels, the small notes. */
const TYPE = { strong: 168, head: 88, label: 46, note: 36 }, LOW = { strong: 104, head: 42, label: 32, note: 24 };
const SHORT = /^(SEO|SEM|PPC|CPC|CPL|CPA|CPM|CTR|ROAS|ROI|KPI|CRM|ERP|CTA|FAQ|GST|EMI|OTP|SMS|DM|DMS|AI|API|UGC|D2C|B2B|B2C|DBS|GMB|GBP|USP|MRP|COD|TV|PDF|HR|IT|UK|US|USA|UAE|OK|INR|USD)$/;
/** No words in capitals. Short forms like SEO stay, and a word keeps the letters it has in the spoken line. */
export function calm(t: string, said = "") {
  const as = new Map(said.split(/\s+/).map((w) => [bare(w), w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")])); let first = true;
  return t.replace(/[\p{L}\p{N}\p{M}]+/gu, (w) => { const start = first; first = false; if (!/\p{Lu}.*\p{Lu}/u.test(w) || w !== w.toUpperCase() || SHORT.test(w)) return w; const own = as.get(bare(w)), low = own && own !== own.toUpperCase() ? own.toLowerCase() : own ?? w.toLowerCase(); return start ? low[0].toUpperCase() + low.slice(1) : low; });
}
const RAD = { sharp: 4, soft: 26, round: 48 };
const COLOUR = { good: GREEN, bad: RED } as Record<string, string>;
export const icon = (name = "bulb", b: Brand, size: number) => {
  const deep = darkOf(b), map: Record<string, string> = { M: b.main, D: deep, T: mix(b.main, W, 0.84), W, R: RED, G: GREEN, A: AMBER, Y: "#FFD36A", S: "#AEB8CC", B: "#8A5A33", C: "#A9713F" };
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}">${((has(name) ? ICONS[name] : ICONS.bulb)).replace(/\{([A-Z])\}/g, (_, k) => map[k] ?? b.main)}</svg>`;
};
export const studioCss = (l: Look, f: Floor) => `.box{position:absolute;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:${f.ink}}
.say{font-family:${FONT[l.type].css},"Hindi",sans-serif;font-weight:800;letter-spacing:${l.type === "weights" ? "-.03em" : "-.01em"};line-height:1.08;white-space:nowrap;word-spacing:.1em}
.say span{display:inline-block;margin:0 .03em}.say.b{border-radius:${RAD[l.shape] * 0.7}px;padding:.1em .22em .15em}
.card{position:relative;border:0;background:#fff;color:${NIGHT};border-radius:${RAD[l.shape]}px;box-shadow:0 34px 60px -22px rgba(3,8,30,.5),0 6px 16px rgba(3,8,30,.14);display:flex;flex-direction:column;align-items:center;justify-content:center}
.card>p{margin:0;font-weight:600;line-height:1.15}
.tag{position:absolute;left:50%;z-index:2;white-space:nowrap;font-weight:700;letter-spacing:-.01em;border-radius:${RAD[l.shape] * 0.45}px;padding:.24em .5em .3em;box-shadow:0 10px 22px -8px rgba(3,8,30,.45)}
.x{position:absolute;inset:-4%;width:108%;height:108%;overflow:visible;z-index:3}
.row{display:flex;align-items:center;gap:26px;background:#fff;color:${NIGHT};border-radius:${RAD[l.shape] * 0.8}px;box-shadow:0 22px 40px -20px rgba(3,8,30,.45);text-align:left;font-weight:600;line-height:1.18;width:100%}
.row>span{flex:1}.row>b{font-weight:800;white-space:nowrap}`;

/** One scene in this kit. Everything comes in at the word that names it. */
export function studioScene(l: Look, b: Brand, f: Floor, id: string, x: Scene, lines: Said[], q: Box, start: number, end: number, extra: { logo?: string; photo?: string; cast?: Record<string, number> } = {}): Part {
  const heard = lines.map((y) => y.text).join(" "), calmly = (t: string) => calm(t, heard); x = { ...x, title: calmly(x.title), rows: x.rows.map((y) => ({ ...y, text: calmly(y.text), value: calmly(y.value) })) };
  const js: string[] = [], hits: Hit[] = [], len = end - start, tall = q.h > 600, T = tall ? TYPE : LOW, css = `${studioCss(l, f)}\n.box{left:${q.x}px;top:${q.y}px;width:${q.w}px;height:${q.h}px}`;
  const at = (ref: string, i: number) => n3(Math.min(Math.max(0, len - 0.8), (moment(lines, ref, start) ?? 0) + (ref.includes(":") ? 0 : i * 0.12)));
  /** The camera: a slow push all the time, and a quick cut closer or back out when something new is said. No stretch over about two seconds goes without one. */
  const camera = () => {
    const near = tall ? 0.07 : 0.02, drift = tall ? 0.025 : 0.008, beats: number[] = [0], said = lines.flatMap((y) => y.words.map((w) => w - start)).sort((a, z) => a - z);
    for (const h of hits.filter((h) => h.kind !== "whoosh" && h.kind !== "pen").map((h) => h.t).sort((a, z) => a - z)) if (h - beats.at(-1)! > 0.7 && h < len - 0.3) beats.push(h);
    for (let k = 0; k < beats.length && beats.length < 14; k++) { const a = beats[k], z = beats[k + 1] ?? len; if (z - a <= 2.2) continue; const want = z - a > 3.6 ? a + 1.7 : (a + z) / 2, t = said.filter((w) => w > a + 0.8 && w < z - 0.6).sort((m, n) => Math.abs(m - want) - Math.abs(n - want))[0] ?? want; beats.splice(k + 1, 0, t); }
    beats.forEach((t, i) => { const until = beats[i + 1] ?? len, jump = i ? 0.12 : 0, s = 1 + (i % 2 ? near : 0), was = 1 + (i % 2 ? 0 : near) + drift; if (i) js.push(`tl.fromTo("#${id}-box",{scale:${n4(was)}},{scale:${n4(s)},duration:.12,ease:"power3.out",immediateRender:false},${n3(t)});`); js.push(`tl.fromTo("#${id}-box",{scale:${n4(s)}},{scale:${n4(s + drift)},duration:${n3(Math.max(0.05, until - t - jump))},ease:"none"${i ? ",immediateRender:false" : ""}},${n3(t + jump)});`); });
  };
  const jolt = (t: number, by = 18) => { if (t < len - 0.3) js.push(`tl.fromTo("#${id}-box",{x:${-by}},{x:${by},duration:.04,repeat:5,yoyo:true,immediateRender:false},${n3(t)});`, `tl.set("#${id}-box",{x:0},${n3(t + 0.25)});`); };
  const done = (html: string, more = ""): Part => (camera(), { css: `${css}\n${more}`, html: `<div class="box" id="${id}-box">${html}</div>`, js, hits });
  const size = (t: string, w: number, most: number) => Math.round(Math.max(34, Math.min(most, w / (Math.max(3, [...t].length) * FONT[l.type].wide))));
  const spoken = lines.flatMap((y) => y.text.split(/\s+/).filter(Boolean).map((w, i) => ({ w: bare(w), t: n3(Math.max(0, (y.words[i] ?? y.s) - start)) })));
  /** Words that come in one after the other, each when it is said. */
  let mark = 0;
  const speak = (gid: string, text: string, t0: number) => {
    let last = t0; return text.split(/\s+/).filter(Boolean).map((w, i) => {
      const k = spoken.findIndex((y, j) => j >= mark && y.w === bare(w) && y.t >= t0 - 0.05 && y.t < t0 + 3); if (k >= 0) mark = k + 1;
      const t = n3(Math.min(Math.max(0, len - 0.3), !i ? t0 : k >= 0 ? Math.max(last, spoken[k].t) : i ? last + 0.1 : t0)); last = t;
      js.push(`tl.fromTo("#${gid}-${i}",{x:-70,opacity:0,filter:"blur(14px)"},{x:0,opacity:1,filter:"blur(0px)",duration:.24,ease:"power3.out"},${t});`); return `<span id="${gid}-${i}">${big(w)}</span>`;
    }).join(" ");
  };
  /** "Example" is a small tag, the rest is the headline. It is there from the start, so no scene begins empty. */
  const example = /^example\b[:\s-]*/i.test(x.title), head = x.title.replace(/^example\b[:\s-]*/i, ""), titled = head ? even(head, tall ? 19 : 26) : [];
  const headline = (max: number = T.head) => {
    if (!x.title) return ""; let k = 0;
    const words = (t: string) => t.split(" ").map((w) => { const g = `${id}-t${k}`; js.push(`tl.fromTo("#${g}",{x:-70,opacity:0,filter:"blur(14px)"},{x:0,opacity:1,filter:"blur(0px)",duration:.22,ease:"power3.out"},${n3(Math.min(k++ * 0.06, 0.4))});`); return `<span id="${g}">${big(w)}</span>`; }).join(" ");
    const tag = example ? `<div id="${id}-ex" style="display:inline-block;font-size:${T.note}px;font-weight:500;padding:.24em .8em .3em;border-radius:60px;border:2px solid ${f.ink};opacity:.7;margin-bottom:${titled.length ? (tall ? 26 : 8) : 0}px">Example</div>` : "";
    return `<div style="margin-bottom:${tall ? 60 : 18}px">${tag}${titled.length ? `<div class="say" style="font-size:${size(longest(titled), q.w, max)}px">${titled.map((r) => `<div>${words(r)}</div>`).join("")}</div>` : ""}</div>`;
  };
  /** Four ways to arrive. Which one depends on the scene, so two scenes in a row never move alike. */
  const way = Number(/\d+/.exec(id)?.[0] ?? 0) % 4;
  const fly = (sel: string, t: number, tilt: number, from = 0) => {
    const turn = from < 0 ? -1 : 1, [start, time, ease] = [[`y:190,x:${from},rotation:${tilt + 16 * turn},scale:.72`, 0.44, "back.out(1.45)"], [`y:-900,x:0,rotation:${tilt - 24 * turn},scale:1`, 0.55, "bounce.out"], [`y:0,x:0,rotation:${tilt + 10 * turn},scale:2.6`, 0.26, "power4.in"], [`y:80,x:${(from || 220) * 4},rotation:${tilt + 70 * turn},scale:.9`, 0.46, "back.out(1.2)"]][tall && t >= 0.1 ? way : 0] as [string, number, string]; // the first thing rises with the cut, so it is seen at once
    js.push(`tl.fromTo("${sel}",{${start},opacity:0},{y:0,x:0,rotation:${tilt},scale:1,opacity:1,duration:${time},ease:"${ease}"},${t});`, `tl.fromTo("${sel}",{filter:"blur(16px)"},{filter:"blur(0px)",duration:${n3(time * 0.6)},ease:"power2.out"},${t});`); // apart from the movement, which goes past its end and would blur it again
    if (len - t > 1.3) js.push(`tl.fromTo("${sel}",{y:0},{y:-16,rotation:${n3(tilt * 0.4)},duration:.62,repeat:${Math.max(0, Math.floor((len - t - 0.56) / 0.62) - 1)},yoyo:true,ease:"sine.inOut",immediateRender:false},${n3(t + 0.56)});`); hits.push({ t, kind: way === 2 && tall && t >= 0.1 ? "thud" : "pop" }); };
  /** An icon that keeps doing something. */
  const live = (key: string, name: string | undefined, px: number, t: number) => { alive(js, `#${key}-m`, name ?? "", t + 0.5, len); return `<div id="${key}-m" style="display:flex">${icon(name, b, px)}</div>`; };
  const cross = (key: string, t: number, w = 7) => { js.push(...[1, 2].map((k) => `tl.fromTo("#${key}${k}",{strokeDashoffset:1,opacity:0},{strokeDashoffset:0,opacity:1,duration:.16,ease:"power2.in"},${n3(t + k * 0.12)});`)); hits.push({ t: n3(t + 0.2), kind: "thud" }); jolt(t + 0.2, 10); return `<svg class="x" viewBox="0 0 100 100" preserveAspectRatio="none">${["M6 8L94 92", "M94 8L6 92"].map((d, k) => `<path id="${key}${k + 1}" d="${d}" pathLength="1" stroke-dasharray="1" fill="none" stroke="${RED}" stroke-width="${w}" stroke-linecap="round"/>`).join("")}</svg>`; };
  const tagOf = (m: string) => (COLOUR[m] ? { bg: COLOUR[m], fg: W } : m === "key" ? { bg: f.box, fg: f.onBox } : f.dark ? { bg: W, fg: NIGHT } : { bg: NIGHT, fg: W });

  if (x.kind === "photo" && extra.photo) {
    const y = x.rows[0], side = Math.min(q.h - (x.title ? 200 : 40), 900); fly(`#${id}-p`, 0.08, -2.5);
    js.push(`tl.fromTo("#${id}-i",{scale:1},{scale:1.08,duration:${n3(len)},ease:"none"},0);`); if (y?.text) js.push(`tl.fromTo("#${id}-g",{xPercent:-50,scale:0},{xPercent:-50,scale:1,duration:.26,ease:"back.out(2)"},${n3(at(y.line, 0) + 0.3)});`);
    return done(`${headline()}<div class="card" id="${id}-p" style="padding:16px">${y?.text ? `<div class="tag" id="${id}-g" style="top:-44px;font-size:${T.label}px;background:${tagOf(y.mark).bg};color:${tagOf(y.mark).fg}">${esc(y.text)}</div>` : ""}<div style="overflow:hidden;border-radius:${RAD[l.shape] * 0.7}px"><img id="${id}-i" src="${extra.photo}" alt="" style="display:block;max-width:${q.w - 60}px;max-height:${side}px"></div></div>`);
  }
  if (x.kind === "brand") {
    js.push(`tl.fromTo("#${id}-l",{scale:0,rotation:-14},{scale:1,rotation:0,duration:.5,ease:"back.out(1.7)"},.12);`); hits.push({ t: 0.15, kind: "thud" });
    return done(`<div class="card" id="${id}-l" style="padding:${tall ? 74 : 40}px 56px;border-radius:${RAD.round}px;margin-bottom:${tall ? 60 : 20}px">${extra.logo ? `<img src="${extra.logo}" alt="" style="display:block;max-width:${Math.min(680, q.w - 160)}px;max-height:200px">` : `<p style="font-size:84px;font-weight:800">${esc(b.name)}</p>`}</div>${headline()}`);
  }
  if (x.kind === "people") {
    // One or two people, each in a frame. The face changes at the word, the one who speaks is larger, and the words stand in a bubble.
    const all = x.rows.flatMap((y, i) => { const w = whoIs(y.value); return w ? [{ ...y, ...w, i, t: i ? at(y.line, i) : 0 }] : []; }), names = [...new Set(all.map((y) => y.name))].slice(0, 2), rows = all.filter((y) => names.includes(y.name)), two = names.length > 1;
    const top = x.title ? titled.length * (tall ? 100 : 50) + (tall ? 80 : 20) + (example ? (tall ? 90 : 50) : 0) : 0, talks = rows.some((y) => y.text), say = talks && tall ? 250 : 0, where = PLACES.includes(x.place as Place) ? (x.place as Place) : null, w = Math.min(two ? (q.w - 50) / 2 : 660, (q.h - top - say - 30) / 1.16), h = w * 1.16, wide = where && !two && tall ? q.w : w, // alone in a place, the frame is wide enough to see where we are
      back = x.mood === "problem" ? "#FFE1DC" : x.mood === "answer" ? "#DDF5E9" : mix(b.main, W, 0.84);
    const tiles = names.map((name, k) => {
      const mine = rows.filter((y) => y.name === name), faces = [...new Set(mine.map((y) => y.face))] as Face[], g = `${id}-p${k}`, first = mine[0].t, tilt = two ? (k ? 2 : -2) : [-2, 2, -1.5, 1.5][way];
      js.push(`tl.fromTo("#${g}",{x:${k ? 500 : -500},rotation:${tilt * 5},opacity:0},{x:0,rotation:${tilt},opacity:1,duration:.32,ease:"back.out(1.3)"},${n3(first)});`); hits.push({ t: first, kind: "pop" });
      mine.forEach((y, j) => {
        const until = n3(Math.min(len, rows.find((z) => z.t > y.t)?.t ?? len)), f = faces.indexOf(y.face), strong = y.face === "shocked" || y.face === "angry";
        if (j && mine[j - 1].face !== y.face) { faces.forEach((_, n) => js.push(`tl.set("#${g}-f${n}",{opacity:${n === f ? 1 : 0}},${y.t});`)); hits.push({ t: y.t, kind: strong ? "thud" : "tick" }); }
        // A small move of the head for every feeling, so a drawn person is never a still.
        js.push(strong ? `tl.fromTo("#${g}-head",{y:-34},{y:0,duration:.34,ease:"bounce.out",immediateRender:false},${n3(y.t + 0.05)});` : y.face === "sad" || y.face === "tired" ? `tl.fromTo("#${g}-head",{y:0,rotation:0,transformOrigin:"50% 90%"},{y:14,rotation:${k ? -5 : 5},duration:.5,ease:"power2.out",immediateRender:false},${n3(y.t + 0.05)});` : `tl.fromTo("#${g}-head",{rotation:${k ? 5 : -5},transformOrigin:"50% 90%"},{rotation:${k ? -2 : 2},duration:.4,ease:"back.out(2)",immediateRender:false},${n3(y.t + 0.05)});`);
        if (strong) jolt(y.t + 0.05, 14);
        if (y.text) for (let t = y.t + 0.05, open = true; t < Math.min(until, y.t + Math.max(0.7, y.text.length * 0.055)) - 0.08; t += 0.11, open = !open) js.push(`tl.set("#${g}-talk",{opacity:${open ? 1 : 0}},${n3(t)});`, `tl.set("#${g}-m${f}",{opacity:${open ? 0 : 1}},${n3(t)});`);
        if (y.text) js.push(`tl.set("#${g}-talk",{opacity:0},${n3(Math.min(until, y.t + Math.max(0.7, y.text.length * 0.055)))});`, `tl.set("#${g}-m${f}",{opacity:1},${n3(Math.min(until, y.t + Math.max(0.7, y.text.length * 0.055)))});`);
        if (two && y.t > first) js.push(`tl.to("#${g}-z",{scale:1.06,duration:.16,ease:"power3.out"},${y.t});`);
        if (two && until < len) js.push(`tl.to("#${g}-z",{scale:.93,duration:.16,ease:"power3.out"},${until});`);
      });
      const held = mine.filter((y) => has(y.icon)).slice(0, 2).map((y, j, l2) => { const o = `${g}-o${j}`, s = Math.round(w * 0.34), next = l2[j + 1]; js.push(`tl.fromTo("#${o}",{scale:0,rotation:-40},{scale:1,rotation:${k ? -8 : 8},duration:.3,ease:"back.out(2)"},${n3(Math.min(len - 0.3, y.t + 0.22))});`); if (next) js.push(`tl.to("#${o}",{scale:0,duration:.12},${n3(Math.max(y.t + 0.5, next.t))});`); return `<div class="card" id="${o}" style="position:absolute;${k || !two ? "right" : "left"}:${-Math.round(w * 0.06)}px;bottom:${Math.round(w * 0.04)}px;width:${s}px;height:${s}px;z-index:3">${live(o, y.icon, Math.round(s * 0.68), y.t)}</div>`; }).join("");
      return `<div id="${g}-z" style="width:${n3(wide)}px;height:${n3(h)}px;flex:none"><div id="${g}" style="position:relative;width:100%;height:100%"><div style="position:absolute;inset:0;overflow:hidden;border-radius:${RAD[l.shape] * 1.6}px;background:${back};box-shadow:0 34px 60px -22px rgba(3,8,30,.5);padding-top:${n3(h * 0.04)}px">${where ? placeArt(where, back) : ""}<div style="position:relative;margin:0 auto;width:${n3(w)}px;height:${n3(w * 1.2)}px">${person(b, extra.cast?.[name] ?? k, g, faces)}</div></div>${held}</div></div>`;
    }).join("");
    const bubbles = say ? rows.map((y, n) => { if (!y.text) return ""; const g = `${id}-b${n}`, next = rows[n + 1], side = names.indexOf(y.name), t = Math.min(y.t + 0.06, len - 0.4), lines = even(y.text, 21), fs = size(longest(lines), q.w - 110, lines.length > 2 ? 54 : 68), bg = y.mark === "bad" ? RED : y.mark === "good" ? GREEN : W, tail = !two ? "50%" : side ? "76%" : "24%";
      js.push(`tl.fromTo("#${g}",{scale:0,opacity:0,transformOrigin:"${tail} 110%"},{scale:1,opacity:1,duration:.24,ease:"back.out(1.8)"},${n3(t)});`); if (next) js.push(`tl.set("#${g}",{opacity:0},${n3(Math.max(t + 0.3, next.t))});`);
      return `<div id="${g}" style="position:absolute;left:0;right:0;bottom:34px"><div class="say" style="position:relative;display:inline-block;background:${bg};color:${bg === W ? NIGHT : W};font-size:${fs}px;font-weight:700;padding:.34em .55em .42em;border-radius:${Math.max(18, RAD[l.shape])}px;box-shadow:0 22px 40px -18px rgba(3,8,30,.45)">${lines.map((r) => `<div>${big(r)}</div>`).join("")}</div><svg width="60" height="40" viewBox="0 0 60 40" style="position:absolute;left:calc(${tail} - 30px);bottom:-30px"><path d="M4 0h52L30 38z" fill="${bg}"/></svg></div>`; }).join("") : "";
    return done(`${headline()}${say ? `<div style="position:relative;width:100%;height:${say}px;z-index:4">${bubbles}</div>` : ""}<div style="display:flex;justify-content:center;gap:50px;width:100%">${tiles}</div>`);
  }
  if (x.kind === "phrase" || !x.rows.length) {
    // Without rows the spoken line itself is set: quiet words, then the strong ones in a box.
    const raw = x.rows.length ? x.rows : lines.flatMap((y) => { const z = bigPart(y.text, y.key), n = y.text.split(/\s+/).length, ref = (w: string) => `${y.id}:${w}`; return n > 14 ? [{ line: y.id, text: y.text, value: "", mark: "none" as const, icon: "" }] : [z.before, z.big, z.after].flatMap((w, k) => (w.length ? [{ line: ref(w[0]), text: w.join(" "), value: "", mark: k === 1 ? ("key" as const) : ("none" as const), icon: "" }] : [])); });
    const rows = raw.slice(0, 6).flatMap((y) => { const max = y.mark === "none" ? 20 : 13, parts = wrap(y.text.replace(/["“”]/g, ""), max); return parts.map((t, i) => ({ ...y, t, icon: i ? "" : y.icon, first: !i })); });
    const icons = rows.filter((y) => has(y.icon)).length, room = q.h - icons * (tall ? 250 : 0), most = Math.min(T.strong, room / Math.max(1, rows.length) / 1.35), fit = (strong: boolean) => Math.min(...rows.filter((y) => (y.mark !== "none") === strong).map((y) => size(y.t, q.w - (strong ? 90 : 10), strong ? most : Math.min(T.head, most * 0.62)))), strong = fit(true), quiet = Math.min(rows.some((y) => y.mark !== "none") ? strong * 0.7 : 999, fit(false)); let last = 0;
    const html = rows.map((y, i) => {
      const boxed = y.mark !== "none", col = tagOf(y.mark), s = Math.round(boxed ? strong : quiet), t = !i ? Math.min(0.06, at(y.line, i)) : y.first ? Math.max(last, at(y.line, i)) : n3(last + 0.12), g = `${id}-w${i}`; last = t;
      let art = ""; if (has(y.icon) && tall) { fly(`#${g}-i`, n3(Math.max(0, t)), i % 2 ? 6 : -6); art = `<div class="card" id="${g}-i" style="width:210px;height:210px;margin:10px 0 24px">${live(`${g}-i`, y.icon, 140, t)}${y.mark === "bad" && !WRONG.includes(y.icon!) ? cross(`${g}-x`, t + 0.45, 9) : ""}</div>`; }
      if (boxed) { js.push(`tl.fromTo("#${g}-b",{scaleX:0,transformOrigin:"0% 50%"},{scaleX:1,duration:.2,ease:"power4.out"},${t});`); hits.push({ t, kind: y.mark === "bad" ? "thud" : "tick" }); if (y.mark === "bad") jolt(t + 0.1, 12); }
      const text = speak(g, y.t, t);
      return `${art}<div class="say${boxed ? " b" : ""}" style="position:relative;font-size:${s}px;font-weight:${boxed ? 800 : 600};margin:${boxed ? ".1em 0 .16em" : ".03em 0"};${boxed ? `color:${col.fg}` : ""}">${boxed ? `<div id="${g}-b" style="position:absolute;inset:0;background:${col.bg};border-radius:inherit"></div><div style="position:relative">${text}</div>` : text}</div>`;
    }).join("\n");
    return done(html);
  }
  const rows = x.rows.map((y, i) => ({ ...y, i, t: i || !(["chat", "cards", "flow", "compare", "list"].includes(x.kind) || x.act === "break") ? at(y.line, i) : Math.min(x.title ? 0.35 : 0.06, at(y.line, i)) })); // without a headline the first thing is there at once, so no scene begins empty
  // Labels that follow each other in one place each stay long enough to be read.
  if (x.kind === "act" && ["crowd", "target", "ring"].includes(x.act ?? "") && rows.length > 1) {
    const gap = Math.min(0.8, Math.max(0, len - 0.6) / rows.length); rows[0].t = Math.min(rows[0].t, 0.06);
    rows.forEach((y, i) => { if (i) y.t = n3(Math.max(rows[i - 1].t + gap, Math.min(y.t, Math.max(0, len - 0.6 - (rows.length - 1 - i) * gap)))); });
  }
  if (x.kind === "act") {
    const room = q.h - (tall ? 70 : 0) - (x.title ? titled.length * (tall ? 100 : 50) + (example ? (tall ? 95 : 45) : 0) + (tall ? 65 : 18) : 0), k = Math.min(1, room / STAGE.h, q.w / STAGE.w);
    const stage = act((ACTS as readonly string[]).includes(x.act ?? "") ? x.act! : "stamp", { id, b, rows, len, js, hits, ink: f.ink, dark: f.dark, css, icon: (n, s) => icon(n, b, s), tag: tagOf });
    return done(`${headline()}<div style="width:${STAGE.w}px;height:${n3(STAGE.h * k)}px;position:relative"><div style="position:absolute;left:0;top:0;width:${STAGE.w}px;height:${STAGE.h}px;transform:scale(${n3(k)});transform-origin:50% 0">${stage}</div></div>`, `.lab{position:absolute;left:0;width:100%;text-align:center;white-space:nowrap;line-height:1.1}\n.lab b{display:inline-block;font-weight:800;letter-spacing:-.01em;border-radius:${RAD[l.shape] * 0.6}px;padding:.18em .5em .26em;box-shadow:0 14px 26px -10px rgba(3,8,30,.5)}`);
  }
  if (x.kind === "cards") {
    const n = Math.min(4, rows.length), top = x.title ? titled.length * (tall ? 100 : 50) + (tall ? 80 : 20) + (example ? (tall ? 90 : 50) : 0) : 0, h = q.h - top - 30, grid = tall && (n > 3 || (n > 2 && h > 820)), cols = grid ? 2 : n, lay = grid ? 2 : 1;
    const s = Math.round(Math.min((q.w - (cols - 1) * 70) / cols, h / lay - 110, tall ? (n === 1 ? 560 : 410) : 250)), gap = 70;
    const shown = rows.slice(0, n), fs = Math.min(n === 1 && tall ? 60 : T.label, ...shown.map((y) => (s + (n === 1 ? 200 : 0)) / (Math.max(4, y.text.length) * 0.66))), short = (t: string) => !!t && [...t].length <= 4, ps = Math.min(T.note + 4, ...shown.filter((y) => !short(y.value)).map((y) => (s - 40) / (Math.max(1, y.value.length) * 0.58))); const one = shown.map((y) => {
      const g = `${id}-c${y.i}`, tilt = [-5, 5, 4, -4][y.i], col = tagOf(y.mark); fly(`#${g}`, y.t, tilt, y.i % 2 ? 220 : -220);
      js.push(`tl.fromTo("#${g}-g",{xPercent:-50,scale:0},{xPercent:-50,scale:1,duration:.24,ease:"back.out(2.2)"},${n3(y.t + 0.2)});`);
      return `<div class="card" id="${g}" style="width:${s}px;height:${s}px;${short(y.value) && y.text ? `padding-top:${Math.round(fs * 0.7)}px;` : ""}${grid && n === 3 ? ["", "margin-top:90px", ""][y.i] : !grid && tall && n === 2 && y.i ? "margin-top:130px" : ""}">${y.text ? `<div class="tag" id="${g}-g" style="top:${-Math.round(fs * 0.95)}px;font-size:${Math.round(fs)}px;background:${col.bg};color:${col.fg}">${esc(y.text)}</div>` : ""}${live(g, y.icon, Math.round(s * (short(y.value) ? 0.32 : y.value ? 0.56 : 0.68)), y.t)}${short(y.value) ? `<p style="font-size:${Math.round(Math.min(s * 0.42, (s - 60) / ([...y.value].length * FONT[l.type].wide)))}px;font-weight:800;line-height:1;color:${COLOUR[y.mark] ?? NIGHT};margin-top:${Math.round(s * 0.04)}px">${esc(y.value)}</p>` : y.value ? `<p style="font-size:${Math.round(ps)}px;color:#4A5468;margin-top:${Math.round(s * 0.05)}px">${esc(y.value)}</p>` : ""}${y.mark === "bad" && !WRONG.includes(y.icon!) ? cross(`${g}-x`, y.t + 0.5) : ""}</div>`;
    }).join("");
    return done(`${headline()}<div style="display:flex;flex-wrap:wrap;justify-content:center;align-items:flex-start;gap:${grid ? 90 : 0}px ${gap}px;padding-top:50px;width:${q.w}px">${one}</div>`);
  }
  if (x.kind === "flow") {
    const n = Math.min(4, rows.length), down = tall && n > 2, s = down ? Math.min(230, (q.h - (x.title ? 240 : 0)) / n - 80) : Math.min(tall ? 390 : 210, (q.w - (n - 1) * 80) / n), ps = Math.min(T.label + (down ? 8 : 0), ...rows.slice(0, n).map((y) => (down ? 460 : (s - 30) * (/\s/.test(y.text) ? 1.7 : 1)) / (Math.max(4, y.text.length) * 0.58)));
    return done(`${headline()}<div style="display:flex;flex-direction:${down ? "column" : "row"};align-items:center;gap:0">${rows.slice(0, n).map((y) => {
      const g = `${id}-f${y.i}`; fly(`#${g}`, y.t, 0, down ? 0 : -60); let arrow = "";
      if (y.i) { js.push(`tl.fromTo("#${g}-a",{strokeDashoffset:1,opacity:0},{strokeDashoffset:0,opacity:1,duration:.22,ease:"power2.out"},${n3(Math.max(0, y.t - 0.12))});`); arrow = `<svg width="80" height="72" viewBox="0 0 80 72" style="flex:none"><path id="${g}-a" d="${down ? "M40 6v56M22 46l18 18 18-18" : "M10 36h58M50 18l18 18-18 18"}" pathLength="1" stroke-dasharray="1" fill="none" stroke="${f.ink}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>`; }
      const key = y.mark === "key" ? `box-shadow:0 0 0 10px ${f.box === W ? AMBER : f.box},0 34px 60px -22px rgba(3,8,30,.5);` : "";
      return `${arrow}<div class="card" id="${g}" style="${down ? `flex-direction:row;gap:36px;width:${Math.min(q.w, 760)}px;height:${s}px;justify-content:flex-start;padding:0 48px` : `width:${s}px;height:${s}px;gap:14px;padding:0 12px`};${key}">${live(g, y.icon, Math.round(s * (down ? 0.66 : 0.48)), y.t)}<p style="font-size:${Math.round(ps)}px;text-align:${down ? "left" : "center"}">${esc(y.text)}</p></div>`;
    }).join("")}</div>`);
  }
  if (x.kind === "search") {
    const [first, ...rest] = rows, typed = Math.max(0.5, Math.min(1.2, first.text.length * 0.04)), fs = Math.min(50, 640 / (first.text.length * 0.54)); fly(`#${id}-s`, 0.05, 0);
    js.push(`tl.fromTo("#${id}-q",{clipPath:"inset(-10% 100% -10% 0%)"},{clipPath:"inset(-10% 0% -10% 0%)",duration:${n3(typed)},ease:"steps(${Math.min(40, first.text.length)})"},${n3(first.t + 0.2)});`); hits.push({ t: n3(first.t + 0.2), kind: "pen" });
    return done(`${headline()}<div class="row" id="${id}-s" style="border-radius:80px;padding:32px 42px;font-size:${n3(fs)}px;margin-bottom:34px">${icon("search", b, 62)}<span><span id="${id}-q" style="display:inline-block;white-space:nowrap">${esc(first.text)}</span></span></div>${rest.map((y) => {
      const g = `${id}-r${y.i}`, k = y.mark === "key" || y.mark === "good"; fly(`#${g}`, n3(Math.max(y.t, first.t + typed + 0.1 + y.i * 0.08)), 0);
      return `<div class="row" id="${g}" style="padding:30px 38px;font-size:${T.label}px;margin-bottom:22px;${k ? `box-shadow:0 0 0 7px ${y.mark === "good" ? GREEN : b.main},0 22px 40px -20px rgba(3,8,30,.45)` : ""}"><span>${esc(y.text)}</span>${y.value ? `<b style="font-size:${T.note + 4}px;color:${y.mark === "bad" ? RED : y.mark === "good" ? GREEN : "#4A5468"}">${esc(y.value)}</b>` : ""}</div>`;
    }).join("")}`);
  }
  if (x.kind === "keep") {
    // The part worth saving: the whole note at once, so one screenshot has everything.
    const list = x.rows.slice(0, 5), fs = tall ? Math.min(64, (q.h - 330) / list.length / 2.75) : 34, turnFor = Math.max(0.5, (len - 0.9) / list.length); fly(`#${id}-n`, 0.02, -1.2); js.push(`tl.fromTo("#${id}-tg",{scale:0,rotation:-20},{scale:1,rotation:4,duration:.3,ease:"back.out(2)"},.5);`);
    return done(`<div class="card" id="${id}-n" style="width:${q.w}px;align-items:stretch;padding:${tall ? "70px 50px 46px" : "26px 30px"}"><div class="tag" id="${id}-tg" style="left:auto;right:36px;top:-34px;font-size:${T.note + 6}px;background:${AMBER};color:${NIGHT}">Save this</div><div class="say" style="font-size:${size(longest(titled), q.w - 120, T.head * 0.86)}px;margin-bottom:${tall ? 36 : 12}px">${titled.map((r) => `<div>${big(r)}</div>`).join("")}</div>${list.map((y, i) => { const t = n3(0.18 + i * 0.12), g = `${id}-k${i}`; const on_ = n3(0.8 + i * turnFor), off = n3(Math.min(len, on_ + turnFor)); js.push(`tl.fromTo("#${g}",{x:-60,opacity:0},{x:0,opacity:1,duration:.2,ease:"power3.out"},${t});`, `tl.to("#${g}-h",{opacity:1,duration:.12},${on_});`, `tl.fromTo("#${g}-m",{scale:1},{scale:1.35,duration:.16,repeat:1,yoyo:true,immediateRender:false},${on_});`); if (i < list.length - 1) js.push(`tl.to("#${g}-h",{opacity:0,duration:.12},${off});`); if (on_ < len - 0.2) hits.push({ t: on_, kind: "tick" }); hits.push({ t, kind: "tick" });
      return `<div id="${g}" style="position:relative;display:flex;align-items:center;gap:30px;padding:${tall ? 26 : 8}px 10px;border-top:2px solid #E3E7F0;text-align:left;font-size:${n3(fs)}px;font-weight:600;line-height:1.18"><b id="${g}-h" style="position:absolute;inset:0 -22px;border-radius:18px;background:${mix(b.main, W, 0.86)};opacity:0"></b><i id="${g}-m" style="position:relative;display:flex;flex:none">${icon(y.mark === "bad" ? "no" : has(y.icon) ? y.icon : "yes", b, Math.round(fs * 1.35))}</i><span style="position:relative">${esc(y.text)}${y.value ? `<span style="display:block;font-size:${n3(fs * 0.7)}px;font-weight:500;color:#4A5468">${esc(y.value)}</span>` : ""}</span></div>`; }).join("")}</div>`);
  }
  if (x.kind === "list") {
    const fs = tall ? 52 : Math.min(38, (q.h / rows.length) * 0.4), pad = tall ? 30 : 12;
    return done(`${headline()}${rows.map((y) => {
      const g = `${id}-r${y.i}`, m = y.mark === "good" ? "yes" : y.mark === "bad" ? "no" : has(y.icon) ? y.icon : ""; js.push(`tl.fromTo("#${g}",{x:${y.i % 2 ? 420 : -420},rotation:${y.i % 2 ? 7 : -7},opacity:0},{x:0,rotation:0,opacity:1,duration:.34,ease:"back.out(1.3)"},${y.t});`, `tl.fromTo("#${g}",{filter:"blur(14px)"},{filter:"blur(0px)",duration:.2,ease:"power2.out"},${y.t});`); hits.push({ t: y.t, kind: y.mark === "bad" ? "thud" : "tick" });
      if (m) js.push(`tl.fromTo("#${g}-m",{scale:0,rotation:-40},{scale:1,rotation:0,duration:.26,ease:"back.out(2.4)"},${n3(y.t + 0.16)});`);
      return `<div class="row" id="${g}" style="padding:${pad}px 36px;font-size:${n3(fs)}px;margin-bottom:${tall ? 24 : 10}px;${y.mark === "key" ? `background:${f.box};color:${f.onBox}` : ""}">${m ? `<i id="${g}-m" style="display:flex">${icon(m, b, Math.round(fs * 1.3))}</i>` : ""}<span>${esc(y.text)}</span>${y.value ? `<b>${esc(y.value)}</b>` : ""}</div>`;
    }).join("")}`);
  }
  if (x.kind === "compare") {
    const side = tall ? Math.min(420, (q.w - 60) / 2) : Math.min(230, q.h - 70);
    const pair = rows.slice(0, 2), fs = Math.min(T.label, ...pair.map((y) => (side + 10) / (Math.max(4, y.text.length) * 0.66))), ps = Math.min(T.label, ...pair.map((y) => (side * 1.6) / (Math.max(4, y.value.length) * 0.58)));
    return done(`${headline()}<div style="display:flex;gap:60px;align-items:flex-start;padding-top:40px">${rows.slice(0, 2).map((y) => {
      const g = `${id}-c${y.i}`, m = y.mark === "none" ? (rows[1 - y.i]?.mark === "bad" ? "good" : "bad") : y.mark === "key" ? "good" : y.mark; fly(`#${g}`, y.t, y.i ? 4 : -4, y.i ? 220 : -220); js.push(`tl.fromTo("#${g}-g",{xPercent:-50,scale:0},{xPercent:-50,scale:1,duration:.24,ease:"back.out(2.2)"},${n3(y.t + 0.2)});`);
      return `<div class="card" id="${g}" style="width:${side}px;height:${Math.round(side * (y.value && tall ? 1.3 : 1))}px;gap:22px;box-shadow:0 0 0 8px ${COLOUR[m]},0 34px 60px -22px rgba(3,8,30,.5)"><div class="tag" id="${g}-g" style="top:${-Math.round(fs)}px;font-size:${Math.round(fs)}px;background:${COLOUR[m]};color:#fff">${esc(y.text)}</div>${live(g, has(y.icon) ? y.icon : m === "good" ? "yes" : "no", Math.round(side * 0.52), y.t)}${y.value ? `<p style="font-size:${Math.round(ps)}px;padding:0 24px;color:${COLOUR[m]};font-weight:700">${esc(y.value)}</p>` : ""}</div>`;
    }).join("")}</div>`);
  }
  if (x.kind === "chat") return done(`${headline()}${rows.map((y) => {
    const g = `${id}-r${y.i}`, me = y.value === "me"; js.push(`tl.fromTo("#${g}",{y:70,scale:.6,opacity:0,transformOrigin:"${me ? "100%" : "0%"} 100%"},{y:0,scale:1,opacity:1,duration:.32,ease:"back.out(1.7)"},${y.t});`); hits.push({ t: y.t, kind: "pop" });
    // Three dots type until the message is there.
    const from = n3(y.i ? rows[y.i - 1].t + 0.4 : 0), wait = y.t - from, dots = wait > 0.5 && y.i ? `<div id="${g}-d" style="position:absolute;${me ? "right" : "left"}:0;top:0;display:flex;gap:14px;padding:${tall ? 34 : 18}px 38px;border-radius:42px;background:${me ? "#D8FBD9" : W};opacity:0">${[0, 1, 2].map((k) => { js.push(`tl.fromTo("#${g}-d${k}",{y:0},{y:-14,duration:.2,repeat:${Math.max(1, Math.floor((wait - k * 0.09) / 0.2) - 1)},yoyo:true,ease:"sine.inOut"},${n3(from + k * 0.09)});`); return `<i id="${g}-d${k}" style="width:20px;height:20px;border-radius:50%;background:#7B8598"></i>`; }).join("")}</div>` : "";
    if (dots) js.push(`tl.fromTo("#${g}-d",{opacity:0,scale:.5},{opacity:1,scale:1,duration:.18,ease:"back.out(2)"},${from});`, `tl.set("#${g}-d",{opacity:0},${y.t});`);
    return `<div style="position:relative;align-self:${me ? "flex-end" : "flex-start"};max-width:84%">${dots}<div id="${g}" style="text-align:left;font-size:${tall ? (rows.length < 2 ? Math.min(96, size(y.text, 800, 96) < 60 ? 60 : size(y.text, 800, 96)) : 50) : 32}px;font-weight:500;line-height:1.25;padding:${tall ? (rows.length < 2 ? "46px 58px" : "30px 40px") : "16px 26px"};margin-bottom:${tall ? 26 : 12}px;border-radius:42px 42px ${me ? "10px 42px" : "42px 10px"};background:${me ? "#D8FBD9" : W};color:${NIGHT};box-shadow:0 20px 40px -22px rgba(3,8,30,.5)">${esc(y.text)}</div></div>`;
  }).join("")}`);
  // count: one number that rolls up to its value
  // It stops rolling when it is said, and then stays for more than a second.
  const y = { ...rows[0], t: n3(Math.max(0, Math.min(rows[0].t - 0.3, len - 1.6))) }, s = size(y.value, q.w - 130, tall ? 300 : 130); for (let t = 0.1; t < y.t - 0.2; t += 0.28) hits.push({ t: n3(t), kind: "tick" }); hits.push({ t: n3(y.t + 0.36), kind: "thud" });
  const flat = tall ? "" : "display:flex;align-items:center;gap:34px";
  const digits = [...y.value].map((ch, k) => { if (!/\d/.test(ch)) return `<span style="margin:0${ch === "₹" ? " .05em 0 0" : ""}">${esc(ch)}</span>`; const turns = Math.floor(y.t / 0.28); if (turns > 0) js.push(`tl.fromTo("#${id}-n${k}",{yPercent:${-(k * 17) % 60}},{yPercent:-90,duration:.28,repeat:${turns - 1},ease:"none"},0);`); js.push(`tl.fromTo("#${id}-n${k}",{yPercent:0},{yPercent:${-10 * Number(ch)},duration:${n3(0.34 + k * 0.05)},ease:"back.out(1.4)"${turns > 0 ? ",immediateRender:false" : ""}},${y.t});`); return `<span class="roll"><i id="${id}-n${k}">${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((v) => `<s>${v}</s>`).join("")}</i></span>`; }).join("");
  if (has(y.icon) && tall) fly(`#${id}-i`, 0.25, -5);
  js.push(`tl.fromTo("#${id}-u",{scale:.7,opacity:${y.t > 0.4 ? 0.45 : 0}},{scale:${tall ? 1.1 : 1},opacity:1,duration:.26,ease:"back.out(2.4)"},${n3(Math.min(y.t + 0.2, len - 0.3))});`, `tl.fromTo("#${id}-lb",{scale:0},{scale:1,duration:.22,ease:"back.out(2.2)"},${n3(Math.min(y.t + 0.4, len - 0.25))});`); jolt(y.t + 0.36, y.mark === "bad" ? 24 : 12);
  return done(`${headline()}${has(y.icon) && tall ? `<div class="card" id="${id}-i" style="width:240px;height:240px;margin-bottom:44px">${live(`${id}-i`, y.icon, 160, 0.25)}</div>` : ""}<div id="${id}-u" style="${flat}"><div class="say" style="display:flex;justify-content:center;font-size:${s}px;color:${y.mark === "bad" ? (f.dark ? "#FF6B63" : RED) : f.ink}">${digits}</div><div class="say b" id="${id}-lb" style="display:inline-block;margin-top:14px;background:${tagOf(y.mark).bg};color:${tagOf(y.mark).fg};font-size:${size(y.text, tall ? q.w - 60 : q.w - 330, tall ? 56 : 44)}px;font-weight:700">${esc(y.text)}</div></div>`, `.roll{height:1.08em;overflow:hidden;margin:0!important}\n.roll i{display:block;font-style:normal}\n.roll s{display:block;height:1.08em;text-decoration:none}`);
}
const big = (t: string) => esc(t).replace(/₹(?=\d)/g, '<span style="margin:0 .05em 0 0">₹</span>'), WRONG = ["question", "leave", "miss", "missed", "no", "warning", "bin", "down", "flat"];
const n4 = (v: number) => Math.round(v * 1e4) / 1e4;
const bare = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}\p{M}₹%]/gu, ""), has = (n?: string) => !!n && Object.hasOwn(ICONS, n), longest = (a: string[]) => a.reduce((x, y) => (y.length > x.length ? y : x), "");
/** The same number of lines as wrap, but of even length, so no word is left alone on a line. */
export function even(t: string, max: number) { const n = wrap(t, max).length; let m = Math.max(...t.split(/\s+/).map((w) => w.length)); while (m < max && wrap(t, m).length > n) m++; return wrap(t, m); }
export function wrap(t: string, max: number) { const out: string[] = []; for (const w of t.split(/\s+/).filter(Boolean)) if (out.length && (out.at(-1) + " " + w).length <= max) out[out.length - 1] += " " + w; else out.push(w); return out; }

/** The first frame: a white line, then the strong words in a box. Complete from the start, because it is also the cover. */
export function studioHook(l: Look, b: Brand, f: Floor, text: string, icons: string[], length: number, full: boolean, face = ""): Part {
  const t = calm(text.trim()), js: string[] = [], cut = /^(.{4,40}?[,:.?!])\s+(.{3,})$/.exec(t), w = t.split(/\s+/), k = Math.max(1, Math.ceil(w.length / 2)), a = cut ? cut[1] : w.slice(0, w.length - k).join(" "), z = cut ? cut[2] : w.slice(w.length - k).join(" ");
  const up = even(a, full ? 16 : 24), down = even(z, full ? 13 : 18), fs = (r: string[], width: number, most: number) => Math.round(Math.max(40, Math.min(most, width / (Math.max(4, longest(r).length) * FONT[l.type].wide * 1.06)))), big = full ? 170 : 92, box = full ? { bg: f.box, fg: f.onBox } : { bg: b.main, fg: on(b.main) };
  const s1 = fs(up, full ? 740 : 780, full ? 80 : 50), s2 = fs(down, full ? 760 : 800, big), rows = [...up.map((r) => ({ r, s: s1, bg: full ? "" : W, fg: full ? f.ink : NIGHT })), ...down.map((r) => ({ r, s: s2, bg: box.bg, fg: box.fg }))].filter((x) => x.r);
  rows.forEach((_, i) => js.push(`tl.fromTo("#hook-l${i}",{scale:.92},{scale:1,duration:.32,ease:"back.out(1.6)"},${n3(i * 0.05)});`));
  if (face && full) js.push(`tl.fromTo("#hook-fc",{rotation:-3,y:0},{rotation:2,y:-18,duration:.5,repeat:${Math.max(1, Math.floor(length / 0.5) - 1)},yoyo:true,ease:"sine.inOut"},0);`);
  const pics = full && !face ? icons.filter(has).slice(0, 2) : [], beat = n3(Math.min(length * 0.45, 1.1));
  // The first frame is whole, for the cover, and moves from the very first moment.
  pics.forEach((x, i) => { js.push(`tl.fromTo("#hook-i${i}",{rotation:${i ? 9 : -9},y:0},{rotation:${i ? -4 : 4},y:-26,duration:.42,repeat:${Math.max(1, Math.floor(length / 0.42) - 1)},yoyo:true,ease:"sine.inOut"},0);`); alive(js, `#hook-i${i}-m`, x, 0, length); });
  const rain = pics.length ? Array.from({ length: 9 }, (_, i) => { const z = 70 + ((i * 37) % 80), x = (i * 397) % 1000, y = ((i * 613) % 1900) - 100; js.push(`tl.fromTo("#hook-r${i}",{y:0,rotation:${(i * 71) % 90}},{y:${n3(length * (240 + ((i * 53) % 260)))},rotation:${((i * 71) % 90) + (i % 2 ? 160 : -160)},duration:${n3(length)},ease:"none"},0);`); return `<div id="hook-r${i}" style="position:absolute;left:${x}px;top:${y}px;opacity:${z > 110 ? 0.95 : 0.55};filter:blur(${z > 110 ? 0 : 3}px)">${icon(pics[0], b, z)}</div>`; }).join("") : "";
  if (full) js.push(`tl.fromTo("#hook-in",{scale:1},{scale:1.05,duration:${beat},ease:"none"},0);`, `tl.fromTo("#hook-in",{scale:1.05},{scale:1.13,duration:.12,ease:"power4.out",immediateRender:false},${beat});`, `tl.fromTo("#hook-in",{x:-16},{x:16,duration:.04,repeat:5,yoyo:true,immediateRender:false},${beat});`, `tl.set("#hook-in",{x:0},${n3(beat + 0.25)});`, `tl.fromTo("#hook-in",{scale:1.13},{scale:1.17,duration:${n3(Math.max(0.1, length - beat - 0.12))},ease:"none",immediateRender:false},${n3(beat + 0.12)});`);
  // On the beat the strong box turns red when the hook is about a loss.
  if (full && /\b(no|not|never|stop|wrong|waste|losing|lost|zero|nahi|nahin|band)\b|नहीं/i.test(z)) rows.forEach((x, i) => { if (x.bg) js.push(`tl.to("#hook-l${i}",{backgroundColor:"${RED}",color:"#fff",duration:.08},${beat});`); });
  if (!full) js.push(`tl.fromTo("#hook-in",{scale:1},{scale:1.06,duration:${n3(Math.max(0.1, length - 0.2))},ease:"none"},0);`, `tl.to("#hook-in",{y:-70,opacity:0,filter:"blur(12px)",duration:.18,ease:"power3.in"},${n3(length - 0.2)});`);
  return { css: `${studioCss(l, f)}\n.hk{position:absolute;left:80px;width:920px;top:${full ? 280 : 230}px;${full ? "height:1160px;" : ""}display:flex;flex-direction:column;align-items:center;justify-content:${full ? "center" : "flex-start"};color:${f.ink}}`,
    html: `${rain}<div class="hk" id="hook-in">${face.startsWith("<img") && full ? `<div id="hook-fc" style="position:relative;width:760px;height:700px;flex:none;margin-bottom:34px"><div style="position:absolute;left:60px;top:60px;width:640px;height:640px;border-radius:50%;background:${mix(b.main, W, 0.3)}"></div><div style="position:absolute;inset:0;display:flex;justify-content:center;align-items:flex-end;clip-path:path('M-60 -200H820V380H700A320 320 0 0 1 60 380H-60Z')">${face}</div></div>` : face && full ? `<div id="hook-fc" style="width:480px;height:540px;flex:none;margin-bottom:56px;border-radius:${RAD[l.shape] * 1.6}px;overflow:hidden;background:#FFE1DC;box-shadow:0 34px 60px -22px rgba(3,8,30,.5);padding-top:14px">${face}</div>` : ""}${pics.length ? `<div style="display:flex;gap:70px;margin-bottom:80px">${pics.map((x, i) => `<div class="card" id="hook-i${i}" style="width:320px;height:320px"><div id="hook-i${i}-m" style="display:flex">${icon(x, b, 215)}</div></div>`).join("")}</div>` : ""}${rows.map((x, i) => `<div class="say${x.bg ? " b" : ""}" id="hook-l${i}" style="font-size:${x.s}px;font-weight:${x.bg === box.bg ? 800 : 600};margin:${x.bg === box.bg && i && rows[i - 1].bg !== x.bg ? ".16em" : ".06em"} 0 .06em;color:${x.fg};${x.bg ? `background:${x.bg}` : ""}">${esc(x.r)}</div>`).join("")}</div>`, js, hits: [{ t: 0.02, kind: "whoosh" }, ...(full ? [{ t: beat, kind: "thud" as const }] : [])] };
}
/** The closing card: dark, the logo, and one button. */
export function studioEnd(l: Look, b: Brand, ask: string, logo: string, name: string, site: string): Part {
  const s = Math.round(Math.max(38, Math.min(62, 760 / (Math.max(8, ask.length) * 0.56)))), two = ask.length * 0.56 * s > 800;
  return { css: `${studioCss(l, floors(b).night)}\n#end-all{position:absolute;inset:0;background:${NIGHT}}\n.in{position:absolute;inset:0 90px 260px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:58px;color:#fff;text-align:center}\n.in img{display:block;max-width:720px;max-height:190px}\n.in p{margin:0;font-size:40px;font-weight:600;color:#C9CFDB}\n.btn{background:${b.main};color:${on(b.main)};font-size:${s}px;font-weight:800;line-height:1.2;padding:.5em .85em .58em;border-radius:90px;${two ? "" : "white-space:nowrap"}}`,
    html: `<div id="end-all"><div class="in"><div id="end-ft">${logo || `<strong style="font-size:92px">${esc(name)}</strong>`}</div><div class="btn" id="end-ask">${esc(ask.replace(/[.\s]+$/, ""))}&nbsp;→</div>${site ? `<p id="end-s">${esc(site)}</p>` : ""}</div></div>`,
    js: [`tl.fromTo("#end-ft",{scale:.8,opacity:.6},{scale:1,opacity:1,duration:.3,ease:"back.out(1.5)"},0);`, `tl.fromTo("#end-ask",{scale:0},{scale:1,duration:.36,ease:"back.out(1.7)"},.35);`, `tl.to("#end-ask",{scale:1.05,duration:.35,repeat:3,yoyo:true,ease:"sine.inOut"},.9);`, ...(site ? [`tl.fromTo("#end-s",{opacity:0,y:20},{opacity:1,y:0,duration:.25},.6);`] : [])], hits: [{ t: 0.05, kind: "whoosh" }, { t: 0.4, kind: "pop" }] };
}
/** What lies on a filmed scene with 3D characters: its title as a small box at the top, and words that nobody says. */
export function studioFilmed(l: Look, b: Brand, id: string, x: Scene, lines: Said[], start: number, len: number): Part {
  const heard = lines.map((y) => y.text).join(" "), js: string[] = [], hits: Hit[] = [], said = new Set(heard.toLowerCase().match(/[\p{L}\p{N}\p{M}']+/gu) ?? []), R = Math.min(26, Math.max(10, RAD[l.shape])), ex = /^example\b[:\s-]*/i.test(x.title), head = calm(x.title.replace(/^example\b[:\s-]*/i, ""), heard), rows = head ? even(head, 22) : [];
  if (rows[0]) rows[0] = rows[0][0].toUpperCase() + rows[0].slice(1);
  const fs = rows.length ? Math.round(Math.min(74, 800 / (Math.max(6, longest(rows).length) * FONT[l.type].wide))) : 0;
  if (rows.length) { js.push(`tl.fromTo("#${id}-tt",{y:-60,opacity:0,scale:.9},{y:0,opacity:1,scale:1,duration:.24,ease:"back.out(1.6)"},.06);`); hits.push({ t: 0.06, kind: "pop" }); }
  // Words that are heard are in the captions already, so only what the voice does not say stands here.
  const more = x.rows.flatMap((y, i) => { const w: string[] = y.text.toLowerCase().match(/[\p{L}\p{N}\p{M}']+/gu) ?? []; return w.length && w.filter((k) => said.has(k)).length / w.length < 0.5 ? [{ t: i ? Math.min(len - 0.7, moment(lines, y.line, start) ?? 0) : 0.3, text: calm(y.text, heard), bad: y.mark === "bad" }] : []; }).filter((y) => y.t >= 0);
  more.forEach((y, i) => { js.push(`tl.fromTo("#${id}-n${i}",{scale:.5,opacity:0},{scale:1,opacity:1,duration:.24,ease:"back.out(1.7)"},${n3(y.t)});`); if (more[i + 1]) js.push(`tl.set("#${id}-n${i}",{opacity:0},${n3(Math.max(y.t + 0.3, more[i + 1].t))});`); hits.push({ t: n3(y.t), kind: "tick" }); });
  return { css: `${studioCss(l, floors(b).light)}\n.tt{position:absolute;left:60px;right:60px;top:200px;text-align:center}\n.tb{display:inline-block;background:${W};color:${NIGHT};border-radius:${R}px;padding:.26em .62em .34em;font-weight:800;line-height:1.12;letter-spacing:-.02em;box-shadow:0 20px 44px -18px rgba(3,8,30,.5)}\n.nn{position:absolute;left:60px;right:60px;bottom:560px;text-align:center}`,
    html: `${rows.length ? `<div class="tt" id="${id}-tt">${ex ? `<div><span class="tb" style="font-size:34px;font-weight:600;margin-bottom:12px;background:${NIGHT};color:${W}">Example</span></div>` : ""}<div class="tb" style="font-size:${fs}px">${rows.map((r) => `<div>${big(r)}</div>`).join("")}</div></div>` : ""}${more.map((y, i) => `<div class="nn" id="${id}-n${i}"><span class="tb" style="font-size:54px;background:${y.bad ? RED : b.main};color:${on(y.bad ? RED : b.main)}">${big(y.text)}</span></div>`).join("")}`, js, hits };
}
/** Captions: plain bold words, the key word on a pill. Red where the scene is about the problem. */
export const studioCaptions = (l: Look, b: Brand) => {
  const F = floors(b), pill = (sel: string, bg: string, fg: string) => `${sel} i{background:${bg};color:${fg}}`;
  return `.g{position:absolute;left:80px;right:100px;${l.place === "top" ? "top:250px" : l.place === "middle" ? "bottom:760px" : "bottom:400px"};text-align:center;font-family:"Brand","Hindi",sans-serif;font-weight:700;font-size:${l.words > 4 ? 48 : 54}px;line-height:1.3;letter-spacing:-.02em;color:#fff;opacity:0;text-shadow:0 3px 14px rgba(0,0,0,.55)}
.g.over{bottom:400px;top:auto;text-shadow:none}
.g.f-film{bottom:325px}
.g.f-film span{display:inline-block;background:${W};color:${NIGHT};padding:.26em .6em .36em;border-radius:${Math.min(26, Math.max(10, RAD[l.shape]))}px;box-shadow:0 18px 40px -16px rgba(3,8,30,.5)}
.g.f-talk span{background:${NIGHT};color:${W}}
.g i{font-style:normal;text-shadow:none;padding:.02em .26em .08em;border-radius:.42em}
${pill(".g", W, contrast(b.main, W) >= 3 ? b.main : NIGHT)}
${Object.values(F).map((f) => `.g.f-${f.name}{color:${f.ink}}\n${pill(`.g.f-${f.name}`, f.name === "night" ? RED : f.box, f.name === "night" ? W : f.onBox)}`).join("\n")}
${pill(".g.f-grey", RED, W)}
${pill(".g.f-film", b.main, on(b.main))}`;
};
