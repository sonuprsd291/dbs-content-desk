// Draws the scenes of a video in the client's own editing style. Pure text in, text out.
import { KERN, LEFT, RIGHT, SAFE, capOf, capSize, wideOf } from "./lettering.ts";
import type { Brand } from "./design.ts";
import type { Colours, Look } from "./look.ts";

export const KINDS = ["words", "draw", "chat", "list", "compare", "dots", "count", "phrase", "cards", "flow", "search", "photo", "brand", "act", "people", "keep"] as const;
export type Row = { line: string; text: string; value: string; mark: "none" | "good" | "bad" | "key"; icon?: string };
/** Something shown while the lines from..to are said. full: it fills the screen. Otherwise it is a card over the person. */
export type Scene = { from: string; to: string; kind: (typeof KINDS)[number]; title: string; rows: Row[]; art: string; turn: boolean; full: boolean; off?: boolean; auto?: boolean; mood?: string; person?: string; pic?: string; act?: string; place?: string };
export type Said = { id: string; text: string; key: string; zoom: string; s: number; e: number; words: number[] };
export type Hit = { t: number; kind: "tick" | "pop" | "thud" | "whoosh" | "pen" };
export type Part = { css: string; html: string; js: string[]; hits: Hit[] };

export const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const n3 = (x: number) => Number(x.toFixed(3));
/** For cutting pictures. With three decimals 4.0667 becomes 4.067, one frame too many at every such cut, and the words slip away from the voice. */
export const n6 = (x: number) => Number(x.toFixed(6));
const FACE: Record<Look["type"], { css: string; wide: number; high: number }> = {
  weights: { css: '"Brand"', wide: 0.6, high: 0.98 }, serif: { css: '"Playfair Display","Brand"', wide: 0.56, high: 1.02 }, condensed: { css: '"Narrow","Brand"', wide: 0.49, high: 0.94 },
  heavy: { css: '"Archivo Black","Brand"', wide: 0.7, high: 1 }, hand: { css: '"Hand","Brand"', wide: 0.56, high: 1.12 }, mono: { css: '"Space Mono","Brand"', wide: 0.62, high: 1.04 },
};
/** Fonts that are already on every Mac, used by name. */
export const FONTS = '@font-face{font-family:"Narrow";src:local("Avenir Next Condensed Heavy"),local("AvenirNextCondensed-Heavy")}\n@font-face{font-family:"Hand";src:local("Noteworthy Bold"),local("Noteworthy-Bold")}\n@font-face{font-family:"Quote";font-style:italic;src:local("Times New Roman Italic"),local("TimesNewRomanPS-ItalicMT")}\n';
const RADIUS = { sharp: 0, soft: 22, round: 46 }, EDGE = { none: 0, thin: 3, thick: 9 };
const centred = (l: Look) => l.type === "serif" || l.type === "heavy" || l.type === "hand";
/** The biggest size at which the longest line still fits. */
const fit = (l: Look, text: string, width: number, most: number, least = 40) => { const long = Math.max(1, ...text.split("\n").map((x) => [...x].length)); return Math.round(Math.max(least, Math.min(most, width / (long * FACE[l.type].wide * (l.upper ? 1.12 : 1))))); };
const up = (l: Look, t: string) => (l.upper ? t.toUpperCase() : t);

const SURFACE: Record<Look["ground"], (c: Colours) => string> = {
  plain: () => "", paper: (c) => `background-image:radial-gradient(circle at 20% 15%,${c.line} 0,transparent 42%),radial-gradient(circle at 85% 90%,${c.line} 0,transparent 46%);opacity:.3`,
  dots: (c) => `background-image:radial-gradient(${c.line} 4px,transparent 4.5px);background-size:54px 54px`, grid: (c) => `background-image:linear-gradient(${c.line} 2px,transparent 2px),linear-gradient(90deg,${c.line} 2px,transparent 2px);background-size:108px 108px`,
  lines: (c) => `background-image:linear-gradient(90deg,transparent 88px,${c.hit} 88px,${c.hit} 92px,transparent 92px),repeating-linear-gradient(transparent 0,transparent 93px,${c.line} 93px,${c.line} 96px)`, blocks: () => "",
};
const blocks = (c: Colours, n: number) => [`<i style="left:-190px;top:-170px;width:620px;height:620px;border-radius:50%;background:${c.hit}"></i>`, `<i style="right:-260px;bottom:-60px;width:720px;height:520px;transform:rotate(-14deg);background:${c.hit}"></i>`, `<i style="left:0;bottom:0;width:1080px;height:300px;background:${c.hit}"></i>`][n % 3];
/** The full background of a scene, with its slow movement. */
export function ground(l: Look, c: Colours, id: string, length: number, n: number, first: boolean): Part {
  const js = [`tl.fromTo("#${id}-tex",{y:0},{y:${n % 2 ? -46 : 46},duration:${n3(length)},ease:"none"},0);`], hits: Hit[] = [];
  if (!first) {
    if (l.join === "wipe") js.push(`tl.fromTo("#${id}-all",{clipPath:"inset(0% 0% 0% 100%)"},{clipPath:"inset(0% 0% 0% 0%)",duration:.3,ease:"power3.inOut"},0);`);
    if (l.join === "push") js.push(`tl.fromTo("#${id}-all",{y:1920},{y:0,duration:.34,ease:"power4.out"},0);`);
    if (l.join === "flash") js.push(`tl.fromTo("#${id}-flash",{opacity:.95},{opacity:0,duration:.2,ease:"power2.out"},0);`);
    hits.push({ t: 0, kind: l.join === "cut" ? "tick" : "whoosh" });
  }
  return { css: `#${id}-all{position:absolute;inset:0;background:${c.bg};color:${c.ink};overflow:hidden}\n.tex{position:absolute;inset:-60px;${SURFACE[l.ground](c)}}\n.tex i{position:absolute;display:block}\n.flash{position:absolute;inset:0;background:#fff;opacity:0}`,
    html: `<div class="tex" id="${id}-tex">${l.ground === "blocks" ? blocks(c, n) : ""}</div>`, js, hits };
}
/** How a thing comes in, the same way everywhere in one client's videos. */
export function arrive(l: Look, sel: string, t: number, small = false) {
  const k = small ? 0.6 : 1, at = n3(Math.max(0, t));
  if (l.enter === "snap") return `tl.fromTo("${sel}",{scale:${small ? 0.92 : 0.8},opacity:0},{scale:1,opacity:1,duration:${n3(0.18 * k + 0.04)},ease:"back.out(2.4)"},${at});`;
  if (l.enter === "slide") return `tl.fromTo("${sel}",{x:${-120 * k},opacity:0},{x:0,opacity:1,duration:.3,ease:"power4.out"},${at});`;
  if (l.enter === "rise") return `tl.fromTo("${sel}",{y:${80 * k},opacity:0},{y:0,opacity:1,duration:.42,ease:"power3.out"},${at});`;
  return `tl.fromTo("${sel}",{clipPath:"inset(-20% 100% -20% 0%)"},{clipPath:"inset(-20% -5% -20% 0%)",duration:${n3(l.enter === "type" ? 0.34 : 0.46)},ease:"${l.enter === "type" ? "steps(9)" : "power1.inOut"}"},${at});`;
}
/** The client's own way to mark the word that matters. */
function marked(l: Look, c: Colours, id: string, html: string, t: number): { html: string; js: string[] } {
  const at = n3(t + 0.24);
  if (l.mark === "highlight") return { html: `<span class="mk"><u id="${id}" style="background:${c.hit}"></u><em style="color:${c.onHit}">${html}</em></span>`, js: [`tl.fromTo("#${id}",{scaleX:0},{scaleX:1,duration:.26,ease:"power3.out"},${n3(t + 0.04)});`] };
  if (l.mark === "box") return { html: `<span class="mk"><u id="${id}" style="border:${Math.max(5, EDGE[l.edge])}px solid ${c.hit};border-radius:${RADIUS[l.shape] / 2}px"></u><em>${html}</em></span>`, js: [`tl.fromTo("#${id}",{opacity:0,scale:1.15},{opacity:1,scale:1,duration:.2,ease:"power3.out"},${at});`] };
  // A stretched line cannot be dashed evenly, so the pen stroke is uncovered instead: round for a circle, along for a line.
  const round = l.mark === "circle", d = round ? "M96 18C70 2 20 4 7 30C-4 62 30 97 60 95C92 93 104 60 95 34C88 14 60 5 34 10" : "M2 60C26 44 66 40 98 52";
  return { html: `<span class="mk"><em style="color:${c.hit}">${html}</em><svg id="${id}" viewBox="0 0 100 100" preserveAspectRatio="none" class="${l.mark}"><path d="${d}" fill="none" stroke="${c.hit}" stroke-width="${l.edge === "thick" ? 12 : 8}" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg></span>`,
    js: [round ? `tl.fromTo("#${id}",{"--a":"0deg"},{"--a":"-362deg",duration:.42,ease:"power1.inOut"},${at});` : `tl.fromTo("#${id}",{clipPath:"inset(-60% 100% -60% -2%)"},{clipPath:"inset(-60% -4% -60% -2%)",duration:.3,ease:"power2.inOut"},${at});`] };
}
export const baseCss = (l: Look, c: Colours) => `.big{font-family:${FACE[l.type].css},"Hindi",sans-serif;font-weight:${l.type === "weights" ? 800 : l.type === "serif" ? 900 : 700};letter-spacing:${l.type === "weights" || l.type === "heavy" ? "-.035em" : l.type === "serif" ? "-.02em" : "0"};line-height:${FACE[l.type].high};white-space:nowrap}
.small{font-weight:${l.type === "weights" ? 300 : 500};letter-spacing:-.02em;line-height:1.15;color:${c.ink}}
.mk{position:relative;display:inline-block;padding:0 .08em}.mk em{position:relative;font-style:normal}.mk u{position:absolute;left:-.06em;right:-.06em;top:.02em;bottom:-.04em;transform-origin:0 50%}
.mk svg{position:absolute;overflow:visible}.mk svg.underline{left:0;right:0;bottom:-.26em;width:100%;height:.4em}.mk svg.circle{left:calc(-7% - 20px);top:calc(-12% - 20px);width:calc(114% + 40px);height:calc(126% + 40px);padding:20px;--a:0deg;-webkit-mask-image:conic-gradient(from 52deg,transparent calc(360deg + var(--a)),#000 calc(360deg + var(--a)));mask-image:conic-gradient(from 52deg,transparent calc(360deg + var(--a)),#000 calc(360deg + var(--a)))}
.card{background:${c.card};border-radius:${RADIUS[l.shape]}px;${l.edge === "none" ? `box-shadow:0 26px 60px -30px rgba(0,0,0,.45)` : `border:${EDGE[l.edge]}px solid ${c.ink}`}}
.head{font-size:38px;font-weight:700;line-height:1.2;color:${c.soft}}`;

/** Splits a spoken line into a quiet part and the part that is shown big. */
export function bigPart(text: string, key: string) {
  const w = text.replace(/["“”]/g, "").trim().split(/\s+/).filter(Boolean), bare = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}\p{M}₹%]/gu, ""), keys = key.split(/\s+/).map(bare).filter(Boolean);
  let a = w.findIndex((x) => keys.includes(bare(x))), b = a;
  if (a < 0) { a = Math.max(0, w.length - 2); b = w.length - 1; } else while (b + 1 < w.length && keys.includes(bare(w[b + 1]))) b++;
  // One neighbour joins a short key word, so the big part says something by itself.
  if (w.slice(a, b + 1).join(" ").length < 6 && b + 1 < w.length && w[b + 1].length < 8) b++; else if (w.slice(a, b + 1).join(" ").length < 6 && a > 0 && w[a - 1].length < 8) a--;
  return { before: w.slice(0, a), big: w.slice(a, b + 1), after: w.slice(b + 1), at: a };
}
type Box = { x: number; y: number; w: number; h: number };
const place = (b: Box) => `position:absolute;left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px`;

/** The words themselves, big and small, at the moment they are said. */
function words(l: Look, c: Colours, id: string, lines: Said[], b: Box, start: number, end: number, n: number): Part {
  const js: string[] = [], hits: Hit[] = [], mid = centred(l), html = lines.map((x, i) => {
    const t = i ? x.s - start : 0, out = (lines[i + 1]?.s ?? end) - start, p = bigPart(x.text, x.key), g = `${id}-w${i + 1}`;
    const rows: string[] = []; let row = ""; for (const w of p.big) { if (row && (row + " " + w).length > 10) { rows.push(row); row = w; } else row = row ? row + " " + w : w; } rows.push(row);
    const size = fit(l, rows.join("\n"), b.w - 30, 250), quiet = (a: string[], k: string, at: number) => { if (!a.length) return ""; js.push(arrive(l, `#${g}-${k}`, t + at, true)); return `<div class="small" id="${g}-${k}" style="font-size:${a.join(" ").length > 34 ? 58 : 74}px">${esc(a.join(" "))}</div>`; };
    const when = (k: number) => Math.min(Math.max(0, (x.words[k] ?? x.s) - x.s), Math.max(0, x.e - x.s - 0.2)), m = marked(l, c, `${g}-m`, esc(up(l, rows.at(-1)!)), t + when(p.at));
    const body = `${quiet(p.before, "a", 0)}<div class="big" id="${g}-b" style="font-size:${size}px;margin:.14em 0 .2em">${rows.slice(0, -1).map((r) => esc(up(l, r)) + "<br>").join("")}${x.key ? m.html : esc(up(l, rows.at(-1)!))}</div>${quiet(p.after, "c", when(p.at + p.big.length))}`;
    js.push(arrive(l, `#${g}-b`, t + (p.before.length ? when(p.at) : 0))); if (x.key) js.push(...m.js);
    if (x.zoom !== "none") js.push(`tl.fromTo("#${g}-in",{scale:1},{scale:${n3(1 + (l.punch - 1) * 0.6)},duration:${x.zoom === "punch" ? 0.12 : n3(Math.max(0.3, out - t))},ease:"${x.zoom === "punch" ? "power4.out" : "none"}"},${n3(t + (x.zoom === "punch" ? when(p.at) + 0.1 : 0))});`);
    if (i) { js.push(`tl.set("#${g}",{opacity:1},${n3(t)});`); hits.push({ t, kind: "tick" }); } if (i < lines.length - 1) js.push(`tl.set("#${g}",{opacity:0,visibility:"hidden"},${n3(out)});`);
    const high = [["flex-start", "center", "flex-end"], ["center"]][mid ? 1 : 0]; // the place changes from line to line, so no two frames look the same
    return `<div class="wl" id="${g}" style="justify-content:${high[(n + i) % high.length]};${i ? "opacity:0" : ""}"><div id="${g}-in" style="transform-origin:${mid ? "50%" : "0"} 50%">${body}</div></div>`;
  }).join("\n");
  return { css: `.words{${place(b)}}\n.wl{position:absolute;inset:0;display:flex;flex-direction:column;text-align:${mid ? "center" : "left"}}`, html: `<div class="words">${html}</div>`, js, hits };
}

const TAGS = new Set(["g", "path", "circle", "ellipse", "rect", "line", "polyline", "polygon", "text"]), MOVES = new Set(["drop", "shake", "slide", "turn", "grow", "leave", "swing"]);
const NUMS = new Set(["cx", "cy", "r", "rx", "ry", "x", "y", "x1", "y1", "x2", "y2", "width", "height", "font-size"]), KLASS = new Set(["ink", "hit", "soft", "fill", "fillhit", "fillink"]);
/** A drawing written by Claude. Only plain shapes get through: no links, no scripts, no styles. */
/** Where a shape is, from its own numbers. Paths are walked command by command. */
type Area = [number, number, number, number];
function area(tag: string, a: Record<string, string>): Area | null {
  const n = (k: string, d = 0) => (a[k] === undefined ? d : Number(a[k])), pts: number[][] = [];
  if (tag === "rect") pts.push([n("x"), n("y")], [n("x") + n("width"), n("y") + n("height")]);
  else if (tag === "circle") pts.push([n("cx") - n("r"), n("cy") - n("r")], [n("cx") + n("r"), n("cy") + n("r")]);
  else if (tag === "ellipse") pts.push([n("cx") - n("rx"), n("cy") - n("ry")], [n("cx") + n("rx"), n("cy") + n("ry")]);
  else if (tag === "line") pts.push([n("x1"), n("y1")], [n("x2"), n("y2")]);
  else if (a.points) { const v = (a.points.match(/-?[\d.]+/g) ?? []).map(Number); for (let i = 0; i + 1 < v.length; i += 2) pts.push([v[i], v[i + 1]]); }
  else if (a.d) {
    let x = 0, y = 0, sx = 0, sy = 0;
    for (const m of a.d.matchAll(/([MLHVCSQTAZ])([^MLHVCSQTAZ]*)/gi)) {
      const C = m[1].toUpperCase(), rel = m[1] !== C, v = (m[2].match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number), step = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 }[C]!;
      if (C === "Z") { x = sx; y = sy; continue; }
      for (let i = 0; i + step <= v.length; i += step) {
        const ox = rel ? x : 0, oy = rel ? y : 0;
        if (C === "H") x = ox + v[i]; else if (C === "V") y = oy + v[i];
        else { const from = C === "A" ? 5 : 0; for (let k = from; k < step; k += 2) pts.push([ox + v[i + k], oy + v[i + k + 1]]); x = ox + v[i + step - 2]; y = oy + v[i + step - 1]; }
        if (C === "M" && !i) { sx = x; sy = y; } pts.push([x, y]);
      }
    }
  }
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return pts.length && [...xs, ...ys].every(Number.isFinite) ? [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] : null;
}
/** "2-7" is the moment a line starts, "2-7:vacancy" the moment that word is said. */
export function moment(lines: Said[], ref: string, start: number) {
  const [id, word = ""] = ref.split(":"), bare = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, ""), p = lines.find((y) => y.id === id.trim()); if (!p) return null;
  const k = bare(word) ? p.text.trim().split(/\s+/).findIndex((y) => bare(y) === bare(word)) : -1; return Math.max(0, (p.words[k] ?? p.s) - start);
}
export function art(src: string, id: string, l: Look, at: (line: string) => number | null, length: number): { html: string; js: string[]; hits: Hit[]; text: string; box: Area } | null {
  const js: string[] = [], hits: Hit[] = [], open: string[] = [], out: string[] = []; let groups = 0, shapes = 0, when = 0, step = 0, text = "", parts = 0, moved = false;
  const solid: { k: string; b: Area }[] = [], all: Area[] = [];
  const body = src.replace(/<\/?svg[^>]*>/gi, "");
  // A drawing with many parts, like a person, is there almost at once. Nobody talks before they are seen.
  const quick = (body.match(/<(path|circle|ellipse|rect|line|poly)/gi) ?? []).length > 14 ? 0.25 : 1;
  for (const m of body.matchAll(/<(\/?)([a-zA-Z]+)((?:\s+[\w-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)|</g)) {
    if (m[5] !== undefined) { if (open.at(-1) === "text") { const t = m[5].trim().slice(0, 40); text += ` ${t}`; out.push(esc(t)); } continue; }
    const tag = m[2]?.toLowerCase(); if (!tag || !TAGS.has(tag)) continue;
    if (m[1]) { const i = open.lastIndexOf(tag); if (i < 0) continue; while (open.length > i) { const t = open.pop()!; out.push(t === "g" ? "</g></g>" : `</${t}>`); } continue; }
    const a: Record<string, string> = {}; for (const x of (m[3] ?? "").matchAll(/([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) a[x[1].toLowerCase()] = x[2] ?? x[3] ?? "";
    const keep: string[] = [];
    for (const [k, v] of Object.entries(a)) if ((NUMS.has(k) && /^-?[\d.]+$/.test(v)) || (k === "d" && /^[MmLlHhVvCcSsQqTtAaZz\d\s.,-]+$/.test(v)) || (k === "points" && /^[\d\s.,-]+$/.test(v)) || (k === "transform" && /^(?:\s*(?:translate|rotate|scale)\([\d\s.,-]+\))+\s*$/.test(v)) || (k === "text-anchor" && /^(start|middle|end)$/.test(v))) keep.push(`${k}="${v}"`);
    if (++shapes > 90) break;
    const klass = (a.class ?? "").split(/\s+/).find((x) => KLASS.has(x)) ?? "ink";
    if (tag === "g") {
      const g = `${id}-g${++groups}`, line = a["data-at"] ? at(a["data-at"]) : null, move = MOVES.has(a["data-move"]) ? a["data-move"] : "";
      if (line !== null) { when = Math.max(0, line); step = 0; } const t = n3(when + (line === null ? step++ * 0.12 * quick : 0));
      const sel = `#${g}`, o = 'transformOrigin:"50% 50%"';
      if (move === "drop") js.push(`tl.fromTo("${sel}",{y:-420,opacity:0},{y:0,opacity:1,duration:.5,ease:"bounce.out"},${t});`);
      else if (move === "slide") js.push(`tl.fromTo("${sel}",{x:-700},{x:0,duration:.45,ease:"power4.out"},${t});`);
      else if (move === "grow") js.push(`tl.fromTo("${sel}",{scale:.1,opacity:0,${o}},{scale:1,opacity:1,duration:.35,ease:"back.out(1.8)"},${t});`);
      else if (move === "turn") js.push(`tl.fromTo("${sel}",{rotation:0,${o}},{rotation:180,duration:.6,ease:"power2.inOut"},${t});`);
      else if (move === "leave") js.push(`tl.fromTo("${sel}",{x:0,opacity:1},{x:620,opacity:0,duration:.5,ease:"power2.in"},${t});`);
      else if (move === "shake") js.push(`tl.fromTo("${sel}",{rotation:-5,${o}},{rotation:5,duration:.09,repeat:7,yoyo:true,ease:"sine.inOut"},${t});`, `tl.to("${sel}",{rotation:0,duration:.1},${n3(t + 0.75)});`);
      else if (move === "swing") js.push(`tl.fromTo("${sel}",{rotation:-7,transformOrigin:"50% 0%"},{rotation:7,duration:.8,repeat:${Math.max(1, Math.floor((length - t) / 0.8) - 1)},yoyo:true,ease:"sine.inOut"},${t});`);
      if (line !== null && !["drop", "grow", "slide", "turn", "leave", "shake", "swing"].includes(move)) js.push(`tl.fromTo("${sel}",{opacity:0},{opacity:1,duration:.12},${t});`);
      else if (line !== null && ["shake", "swing"].includes(move) && t > 0) js.push(`tl.fromTo("${sel}",{opacity:0},{opacity:1,duration:.12},${t});`);
      if (line !== null && t > 0) hits.push({ t, kind: move === "drop" ? "thud" : move === "grow" ? "pop" : move ? "whoosh" : "pen" });
      if (keep.some((x) => x.startsWith("transform"))) moved = true;
      out.push(`<g ${keep.filter((x) => x.startsWith("transform")).join(" ")}><g id="${g}">`); if (m[4]) out.push("</g></g>"); else open.push("g");
      continue;
    }
    const pid = `${id}-p${++parts}`, line = tag !== "text" && !klass.startsWith("fill");
    const b = area(tag, a); let look = klass, style = "";
    if (b) { all.push(b); if (klass.startsWith("fill")) solid.push({ k: klass, b }); }
    if (tag === "text") {
      // Words take a colour that can be read on the shape they stand on, whatever class was written, and never run off the page.
      const tx = Number(a.x) || 0, ty = Number(a.y) || 0, said = (/^[^<]*/.exec(body.slice(m.index! + m[0].length))?.[0] ?? "").trim().slice(0, 40), under = moved ? undefined : solid.findLast((z) => tx >= z.b[0] - 1 && tx <= z.b[2] + 1 && ty >= z.b[1] && ty <= z.b[3] + 10), mid = a["text-anchor"] === "middle", endAt = a["text-anchor"] === "end";
      look = under?.k === "fillhit" || under?.k === "fillink" ? under.k : klass === "hit" || klass === "fillhit" ? "hit" : klass === "soft" ? "soft" : "ink";
      const [L, R] = under && mid ? [under.b[0] + 40, under.b[2] - 40] : [10, 790], space = mid ? 2 * Math.min(tx - L, R - tx) : endAt ? tx - L : R - tx, want = Math.max(44, Math.min(200, Number(a["font-size"]) || 64)), size = Math.max(30, Math.min(want, space / (0.58 * Math.max(1, said.length)))), w = size * 0.58 * said.length;
      style = ` style="font-size:${Math.round(size)}px"`; const x0 = mid ? tx - w / 2 : endAt ? tx - w : tx; all.push([x0, ty - size * 0.8, x0 + w, ty + size * 0.25]);
    }
    out.push(`<${tag} id="${pid}" class="${look}${tag === "text" ? " t" : ""}"${style} ${keep.join(" ")}${line ? ' pathLength="1"' : ""}${m[4] || tag !== "text" ? "/>" : ">"}`);
    if (tag === "text" && !m[4]) open.push("text");
    // Lines are drawn, filled shapes fade in, so the picture builds up while the voice talks.
    const t = n3(when + 0.05 * quick + Math.min(0.9, step++ * 0.07) * quick);
    js.push(line && l.enter !== "snap" ? `tl.fromTo("#${pid}",{strokeDashoffset:1,opacity:0},{strokeDashoffset:0,opacity:1,duration:${quick < 1 ? 0.25 : 0.5},ease:"power2.inOut"},${t});` : `tl.fromTo("#${pid}",{opacity:0},{opacity:1,duration:.14},${t});`);
  }
  while (open.length) { const t = open.pop()!; out.push(t === "g" ? "</g></g>" : `</${t}>`); }
  // The picture fills its space: empty paper around a small drawing is cut away.
  const e = 36, x0 = Math.min(...all.map((b) => b[0])) - e, y0 = Math.min(...all.map((b) => b[1])) - e, w = Math.max(...all.map((b) => b[2])) + e - x0, h = Math.max(...all.map((b) => b[3])) + e - y0;
  const box: Area = moved || !all.length || !(w > 0 && h > 0) || w > 1000 || h > 1000 ? [0, 0, 800, 800] : [n3(x0), n3(y0), n3(Math.max(w, 420)), n3(Math.max(h, 300))];
  if (box[2] > w && !moved) box[0] = n3(x0 - (box[2] - w) / 2); if (box[3] > h && !moved) box[1] = n3(y0 - (box[3] - h) / 2);
  return parts ? { html: out.join(""), js, hits, text, box } : null;
}
const artCss = (l: Look, c: Colours) => { const w = { none: 9, thin: 6, thick: 14 }[l.edge]; return `.art{overflow:visible}.art .ink,.art .hit,.art .soft{fill:none;stroke-width:${w};stroke-linecap:${l.shape === "sharp" ? "butt" : "round"};stroke-linejoin:${l.shape === "sharp" ? "miter" : "round"};stroke-dasharray:1}
.art .ink{stroke:${c.ink}}.art .hit{stroke:${c.hit}}.art .soft{stroke:${c.soft}}.art .fill{fill:${c.card};stroke:${c.ink};stroke-width:${w}}.art .fillhit{fill:${c.hit};stroke:none}.art .fillink{fill:${c.ink};stroke:none}
.art .t{stroke:none;stroke-dasharray:none;font-family:${FACE[l.type].css},"Hindi",sans-serif;font-weight:800;font-size:64px}.art .t.ink,.art .t.fill{fill:${c.ink}}.art .t.hit{fill:${c.hit}}.art .t.soft{fill:${c.soft}}.art .t.fillhit{fill:${c.onHit}}.art .t.fillink{fill:${c.bg}}`; };

const tick = (c: Colours, good: boolean) => `<svg width="62" height="62" viewBox="0 0 40 40" style="flex:none"><circle cx="20" cy="20" r="19" fill="${good ? c.hit : "none"}" stroke="${good ? c.hit : c.soft}" stroke-width="2.5"/><path d="${good ? "M11 21l6 6 12-14" : "M13 13l14 14M27 13L13 27"}" fill="none" stroke="${good ? c.onHit : c.ink}" stroke-width="4" stroke-linecap="round"/></svg>`;
/** One scene: its shapes, its words and its timing. */
export function scene(l: Look, c: Colours, id: string, x: Scene, lines: Said[], b: Box, start: number, end: number, n: number): Part {
  const at = (ref: string) => moment(lines, ref, start), len = end - start;
  if (x.kind === "words") return words(l, c, id, lines, b, start, end, n);
  const js: string[] = [], hits: Hit[] = [], rows = x.rows.map((r, i) => ({ ...r, i, t: n3((at(r.line) ?? 0) + 0.06) })), title = x.title ? `<div class="head" id="${id}-t">${esc(x.title)}</div>` : "";
  const come = (r: { i: number; t: number }, kind: Hit["kind"] = "pop") => { js.push(arrive(l, `#${id}-r${r.i + 1}`, r.i || r.t > 0.1 ? r.t : 0)); hits.push({ t: r.t, kind }); };
  const wrap = (css: string, html: string): Part => ({ css: `.box{${place(b)};display:flex;flex-direction:column;justify-content:center;gap:28px}\n${css}`, html: `<div class="box">${html}</div>`, js, hits });
  if (x.kind === "draw") {
    const a = art(x.art, `${id}-a`, l, at, len); if (!a) return words(l, c, id, lines, b, start, end, n);
    const room = b.h - (title ? 170 : 0), k = Math.min((b.w * 0.98) / a.box[2], room / a.box[3], 1.7), wide = Math.round(a.box[2] * k), high = Math.round(a.box[3] * k), big = x.title ? `<div class="big" id="${id}-t" style="font-size:${fit(l, x.title, b.w, 130, 54)}px;text-align:${centred(l) ? "center" : "left"}">${esc(up(l, x.title))}</div>` : "";
    if (big) js.push(arrive(l, `#${id}-t`, 0.1));
    js.push(`tl.fromTo("#${id}-svg",{scale:1},{scale:1.045,duration:${n3(len)},ease:"none",transformOrigin:"50% 50%"},0);`, ...a.js); hits.push(...a.hits);
    return wrap(artCss(l, c), `${big}<svg class="art" id="${id}-svg" viewBox="${a.box.join(" ")}" width="${wide}" height="${high}" style="align-self:center">${a.html}</svg>`);
  }
  if (x.kind === "chat") {
    const r = RADIUS[l.shape] + 8;
    for (const y of rows) come(y);
    return wrap(`.msg{max-width:82%;padding:30px 40px;font-size:52px;font-weight:600;line-height:1.24;background:${c.card};color:${c.ink};border-radius:${r}px ${r}px ${r}px 6px;align-self:flex-start;${l.edge === "none" ? "box-shadow:0 20px 40px -26px rgba(0,0,0,.5)" : `border:${EDGE[l.edge]}px solid ${c.ink}`}}\n.msg.me{align-self:flex-end;background:${c.hit};color:${c.onHit};border-radius:${r}px ${r}px 6px ${r}px}`,
      `${title}${rows.map((y) => `<div class="msg${y.value === "me" ? " me" : ""}" id="${id}-r${y.i + 1}">${esc(y.text)}</div>`).join("\n")}`);
  }
  if (x.kind === "list") {
    for (const y of rows) come(y, y.mark === "bad" ? "thud" : "tick");
    return wrap(`.r{display:flex;align-items:center;gap:26px;padding:30px 38px;font-size:50px;font-weight:600;line-height:1.2}\n.r span{flex:1}\n.r b{font-size:62px;text-align:right}\n.r.bad span{color:${c.soft};text-decoration:line-through;text-decoration-thickness:7px;text-decoration-color:${c.hit}}\n.r.key{background:${c.hit};color:${c.onHit};border-color:${c.hit}}`,
      `${title}${rows.map((y) => `<div class="r card ${y.mark}" id="${id}-r${y.i + 1}">${y.mark === "good" || y.mark === "bad" ? tick(c, y.mark === "good") : ""}<span>${esc(y.text)}</span>${y.value ? `<b class="big">${esc(y.value)}</b>` : ""}</div>`).join("\n")}`);
  }
  if (x.kind === "compare") {
    for (const y of rows.slice(0, 2)) come(y, "thud");
    return wrap(`.c{padding:44px 46px;color:${c.ink}}\n.c p{margin:0 0 16px;font-size:50px;font-weight:600;line-height:1.2}\n.c.key,.c.good{background:${c.hit};color:${c.onHit};border-color:${c.hit}}`,
      `${title}${rows.slice(0, 2).map((y) => `<div class="c card ${y.mark}" id="${id}-r${y.i + 1}"><p>${esc(y.text)}</p><div class="big" style="font-size:${fit(l, y.value || y.text, b.w - 110, 200, 60)}px">${esc(up(l, y.value))}</div></div>`).join("\n")}`);
  }
  if (x.kind === "dots") {
    const room = (b.h - (title ? 80 : 0) - rows.length * 130) / Math.max(1, rows.length);
    return wrap(`.d p{margin:0 0 22px;display:flex;justify-content:space-between;align-items:baseline;gap:24px;font-size:52px;font-weight:600;line-height:1.1}\n.d p b{font-size:96px;color:${c.hit}}\n.d svg{display:block}`, `${title}${rows.map((y) => {
      const [hit = 0, all = 1] = `${y.value}/1`.split("/").map((v) => Math.max(0, Math.min(400, Math.round(Number(v.replace(/[^\d.]/g, "")) || 0)))), cell = Math.min(90, Math.floor(Math.sqrt((b.w * Math.max(120, room)) / Math.max(1, all)))), cols = all <= 20 && all % 5 === 0 ? Math.min(10, all) : Math.max(1, Math.floor(b.w / cell)), r = cell * 0.36, every = Math.max(1, Math.round(all / (hit || 1)));
      const on = new Set(Array.from({ length: hit }, (_, k) => Math.min(all - 1, Math.round((k + 0.62) * every)))), h = Math.ceil(all / cols) * cell;
      const dot = (k: number) => { const cx = n3((k % cols) * cell + cell / 2), cy = n3(Math.floor(k / cols) * cell + cell / 2); return l.shape === "sharp" ? `<rect x="${n3(cx - r)}" y="${n3(cy - r)}" width="${n3(r * 2)}" height="${n3(r * 2)}"/>` : `<circle cx="${cx}" cy="${cy}" r="${n3(r)}"/>`; };
      js.push(arrive(l, `#${id}-r${y.i + 1}`, y.t, true), `tl.fromTo("#${id}-d${y.i + 1}",{clipPath:"inset(0% 0% 100% 0%)"},{clipPath:"inset(0% 0% -5% 0%)",duration:.6,ease:"none"},${y.t});`, `tl.fromTo("#${id}-h${y.i + 1}",{opacity:0,scale:2.4,transformOrigin:"50% 50%"},{opacity:1,scale:1,duration:.3,ease:"back.out(1.6)"},${n3(y.t + 0.95)});`); hits.push({ t: y.t, kind: "tick" }, { t: n3(y.t + 0.95), kind: "pop" });
      const ids = Array.from({ length: all }, (_, k) => k);
      return `<div class="d" id="${id}-r${y.i + 1}"><p><span>${esc(y.text)}</span><b class="big">${hit}</b></p><svg width="${b.w}" height="${h}" viewBox="0 0 ${b.w} ${h}" overflow="visible"><g id="${id}-d${y.i + 1}" fill="${c.ink}" opacity=".24">${ids.filter((k) => !on.has(k)).map(dot).join("")}</g><g id="${id}-h${y.i + 1}" fill="${c.hit}">${ids.filter((k) => on.has(k)).map(dot).join("")}</g></svg></div>`;
    }).join("\n")}`);
  }
  // count: one number that rolls up to its value
  const y = rows[0]; if (!y) return words(l, c, id, lines, b, start, end, n);
  const size = fit(l, y.value, b.w - 20, 300, 80); hits.push({ t: y.t, kind: "tick" }, { t: n3(y.t + 0.75), kind: "thud" });
  const digits = [...y.value].map((ch, k) => { if (!/\d/.test(ch)) return `<span>${esc(ch)}</span>`; js.push(`tl.fromTo("#${id}-n${k}",{yPercent:0},{yPercent:${-10 * Number(ch)},duration:${n3(0.5 + k * 0.07)},ease:"power3.out"},${y.t});`); return `<span class="roll"><i id="${id}-n${k}">${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((v) => `<s>${v}</s>`).join("")}</i></span>`; }).join("");
  js.push(arrive(l, `#${id}-r1`, y.t, true));
  return wrap(`.num{display:flex;color:${c.hit};font-size:${size}px;line-height:1.1;${centred(l) ? "justify-content:center" : ""}}\n.roll{display:inline-block;height:1.1em;overflow:hidden}\n.roll i{display:block;font-style:normal}\n.roll s{display:block;height:1.1em;text-decoration:none}\n.lab{font-size:64px;font-weight:600;line-height:1.2;text-align:${centred(l) ? "center" : "left"}}`,
    `${title}<div class="num big">${digits}</div><div class="lab" id="${id}-r1">${esc(y.text)}</div>`);
}

/** The first frame. It is also the picture people see before they press play, so it is complete from the start. */
export function hook(l: Look, c: Colours, text: string, b: Box, length: number, full: boolean): Part {
  const t = up(l, text.trim()), w = t.split(/\s+/), js: string[] = [], out = n3(length - 0.2), mid = centred(l) || !full; let html = "", css = `.hk{${place(b)};display:flex;flex-direction:column;justify-content:${full ? "center" : "flex-start"};text-align:${mid ? "center" : "left"};align-items:${mid ? "center" : "flex-start"}}`;
  const lines = (max: number) => { const a: string[] = []; for (const x of w) if (a.length && (a.at(-1) + " " + x).length <= max) a[a.length - 1] += " " + x; else a.push(x); return a; };
  const plate = full ? "" : `text-shadow:0 4px 0 rgba(0,0,0,.35),0 0 26px rgba(0,0,0,.45);`, ink = full ? c.ink : "#FFFFFF";
  if (l.hook === "wall") {
    const rows = lines(full ? 9 : 16), h = Math.min((b.h - 20) / rows.length / FACE[l.type].high, 340);
    html = rows.map((r, i) => `<div class="big" id="hook-l${i + 1}" style="font-size:${Math.min(Math.floor(h), fit(l, r, b.w, 340))}px;color:${i === rows.length - 1 ? (full ? c.hit : ink) : ink};${plate}">${esc(r)}</div>`).join("\n");
    rows.forEach((_, i) => js.push(`tl.fromTo("#hook-l${i + 1}",{x:${i % 2 ? 26 : -26}},{x:0,duration:.5,ease:"power4.out"},0);`));
  } else if (l.hook === "split") {
    const k = Math.max(1, Math.ceil(w.length / 2)), a = w.slice(0, w.length - k).join(" "), rows: string[] = []; for (const x of w.slice(w.length - k)) if (rows.length && (rows.at(-1) + " " + x).length <= 11) rows[rows.length - 1] += " " + x; else rows.push(x);
    const last = marked(l, c, "hook-m", esc(rows.at(-1)!), 0.45);
    html = `${a ? `<div class="small" style="font-size:${fit(l, a, b.w, full ? 96 : 66, 48)}px;color:${ink};${plate}">${esc(a)}</div>` : ""}<div class="big" id="hook-l1" style="font-size:${fit(l, rows.join("\n"), b.w, full ? 240 : 128)}px;color:${full ? c.hit : ink};${plate}">${rows.map((x, i) => (full && i === rows.length - 1 ? last.html : esc(x))).join("<br>")}</div>`; if (full) js.push(...last.js);
    js.push(`tl.fromTo("#hook-l1",{scale:1.12,transformOrigin:"${mid ? "50%" : "0%"} 50%"},{scale:1,duration:.4,ease:"expo.out"},0);`);
  } else {
    const rows = lines(full ? 13 : 18), size = fit(l, rows.join("\n"), b.w - 110, full ? 170 : 96), box = l.hook !== "type" || !full;
    html = `<div id="hook-l1" class="big" style="font-size:${size}px;line-height:1.14;${box ? `background:${c.hit};color:${c.onHit};padding:.22em .34em .26em;border-radius:${RADIUS[l.shape]}px;${l.edge === "none" ? "" : `border:${EDGE[l.edge]}px solid ${c.ink};`}` : `color:${ink};`}">${rows.map(esc).join("<br>")}</div>`;
    js.push(l.hook === "stamp" ? `tl.fromTo("#hook-l1",{scale:1.25,rotation:-9},{scale:1,rotation:-4,duration:.28,ease:"power4.in"},0);` : l.hook === "type" ? `tl.fromTo("#hook-l1",{clipPath:"inset(0% 55% 0% 0%)"},{clipPath:"inset(0% 0% 0% 0%)",duration:.6,ease:"steps(10)"},0);` : `tl.fromTo("#hook-l1",{scale:1.08},{scale:1,duration:.4,ease:"expo.out"},0);`);
  }
  if (!full) js.push(`tl.to("#hook-in",{y:-60,opacity:0,duration:.18,ease:"power3.in"},${out});`);
  return { css, html: `<div class="hk" id="hook-in">${html}</div>`, js, hits: l.hook === "stamp" ? [{ t: 0.26, kind: "thud" }] : [] };
}
/** The last seconds: the ask, in the client's own way. */
export function ending(l: Look, c: Colours, ask: string, logo: string, name: string, site: string): Part {
  const js: string[] = [], hits: Hit[] = [], mid = centred(l) || l.end !== "ask", foot = `<div class="ft" id="end-ft">${logo || `<strong>${esc(name)}</strong>`}${site ? `<p>${esc(site)}</p>` : ""}</div>`, css = `.in{position:absolute;left:100px;right:130px;top:330px;height:1100px;display:flex;flex-direction:column;justify-content:center;gap:70px;text-align:${mid ? "center" : "left"};align-items:${mid ? "center" : "flex-start"}}\n.ft img{display:block;max-width:520px;max-height:130px;object-fit:contain;${mid ? "margin:0 auto" : ""}}\n.ft strong{font-size:52px}.ft p{margin:26px 0 0;font-size:40px;font-weight:600;color:${c.soft}}
.fld{display:flex;align-items:center;gap:26px;width:850px;padding:34px 40px;font-size:54px;font-weight:600;text-align:left}.fld i{width:72px;height:72px;border-radius:50%;background:${c.hit};flex:none}.fld b{font-weight:600;white-space:nowrap}`;
  const rows: string[] = []; for (const x of up(l, ask).split(/\s+/)) if (rows.length && (rows.at(-1) + " " + x).length <= 13) rows[rows.length - 1] += " " + x; else rows.push(x);
  const size = fit(l, rows.join("\n"), 840, l.end === "sign" ? 92 : rows.length > 3 ? 130 : 160, 56), word = /["“'‘]([^"”'’]{2,16})["”'’]/.exec(ask)?.[1] ?? (/comment/i.test(ask) ? ask.match(/\b[A-Z]{3,}\b/)?.[0] : undefined);
  const main = `<div class="big" id="end-ask" style="font-size:${size}px;line-height:${n3(FACE[l.type].high + 0.06)}">${rows.map(esc).join("<br>")}</div>`; js.push(arrive(l, "#end-ask", 0), `tl.fromTo("#end-ft",{opacity:0},{opacity:1,duration:.3,ease:"power2.out"},.3);`);
  // A typed comment is only shown when the ask really is to comment one word.
  const field = l.end === "comment" && word ? `<div class="fld card" id="end-fld"><i></i><b id="end-typ">${esc(word)}</b></div>` : "";
  if (field) { js.push(`tl.fromTo("#end-typ",{clipPath:"inset(0% 100% 0% 0%)"},{clipPath:"inset(0% -5% 0% 0%)",duration:.7,ease:"steps(${word!.length})"},.45);`); hits.push({ t: 0.45, kind: "pen" }); }
  return { css, html: `<div class="in">${main}${field}${foot}</div>`, js, hits };
}
/** Captions in the client's own style. over: they stand on a drawn scene, not on a filmed picture. */
const plainFace = (l: Look) => FACE[l.type === "hand" || l.type === "serif" ? "weights" : l.type].css, plainPx = (l: Look, b?: Pick<Brand, "font">) => capSize(l, plainFace(l) === '"Brand"' ? capOf(b?.font ?? "") : 0.7);
/** Does this caption fit on one line? */
export const captionFits = (l: Look, b?: Pick<Brand, "font">) => { const px = plainPx(l, b), font = plainFace(l).split('"')[1]; return (t: string) => wideOf(l.upper ? t.toUpperCase() : t, px, font) <= SAFE - (l.box === "line" ? 0.72 : 0.4) * px; };
export const captionCss = (l: Look, c: Colours, b?: Pick<Brand, "font">) => {
  const y = l.place === "top" ? "top:262px" : l.place === "middle" ? "bottom:760px" : "bottom:440px";
  return `.g{position:absolute;left:${LEFT}px;right:${RIGHT}px;${y};text-align:center;font-family:${FACE[l.type === "hand" || l.type === "serif" ? "weights" : l.type].css},"Hindi",sans-serif;font-weight:800;font-size:${plainPx(l, b)}px;${KERN};line-height:1.22;letter-spacing:-.015em;color:#fff;opacity:0;-webkit-text-stroke:14px #05070f;paint-order:stroke fill}
.g.over{color:${c.ink};-webkit-text-stroke:0;${l.place === "top" ? "" : "bottom:440px;top:auto;"}}
.g i{font-style:normal;${l.box === "word" ? `-webkit-text-stroke:0;background:${c.hit};color:${c.onHit};border-radius:${RADIUS[l.shape] / 3}px;padding:.02em .2em .06em` : l.box === "outline" ? `color:transparent;-webkit-text-stroke:4px #fff;` : `color:${l.box === "line" ? "inherit" : "inherit"};`}}
.g.over i{${l.box === "word" ? "" : `color:${c.hit};-webkit-text-stroke:0`}}
.g span{${l.box === "line" ? `-webkit-text-stroke:0;background:${c.ink};color:${c.bg};border-radius:${RADIUS[l.shape] / 2}px;padding:.12em .36em .16em;-webkit-box-decoration-break:clone;box-decoration-break:clone` : ""}}`;
};
