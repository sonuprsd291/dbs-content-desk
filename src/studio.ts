// The second way to draw a video: bold words, cards with colour icons, and a background that changes with the point being made. The world of the brand decides what all of it is made of (skins.ts).
import { SAFE, capOf, capSize, wideOf } from "./lettering.ts";
import { ACTS, STAGE, act, alive } from "./acts.ts";
import { ICONS } from "./icons.ts";
import { ownOf } from "./own.ts";
import { PROPS, prop } from "./props.ts";
import { contrast, darkOf, mix, type Brand } from "./design.ts";
import { startLook, type Look } from "./look.ts";
import { PLACES, person, placeArt, whoIs, type Face, type Place } from "./people.ts";
import { bigPart, esc, moment, n3, type Hit, type Part, type Said, type Scene } from "./scenes.ts";
import { AMBER, GREEN, NIGHT, RED, W, on, skinOf, type Floor, type Skin } from "./skins.ts";
export type { Floor };

export const STUDIO_KINDS = ["phrase", "cards", "flow", "search", "list", "compare", "count", "chat", "photo", "brand", "act", "people", "keep"] as const;
type Box = { x: number; y: number; w: number; h: number };
export const floors = (b: Brand, l: Look = startLook(1)): Record<string, Floor> => skinOf(l).floors(b);
const FAMILY: Record<string, string> = { blue: "brand", glow: "brand", burst: "brand", night: "dark", deep: "dark", light: "light", pale: "light" };
/** The background follows the point: dark for the problem, light for the answer. The next one is of another kind where the mood allows it, so a cut is always seen. */
export const pickFloor = (mood: string, before: string, l: Look = startLook(1)) => { const k = skinOf(l), all = k.moods[mood] ?? k.moods.neutral, kin = (x: string) => (x === "burst" && k.id !== "toy" ? "accent" : FAMILY[x]); return all.find((x) => kin(x) !== kin(before)) ?? all.find((x) => x !== before)!; };

/** The background, how it comes in, and how it moves. */
export function backdrop(l: Look, b: Brand, f: Floor, id: string, length: number, n: number, first: boolean, still = false): Part {
  const k = skinOf(l), js: string[] = [], hits: Hit[] = [], rays = k.id === "toy" && f.name === "burst", far = Math.min(420, 60 + length * k.drift), turn = `repeating-conic-gradient(from 0deg,${mix(f.bg, f.box === W ? W : NIGHT, 0.16)} 0deg 10deg,transparent 10deg 20deg)`;
  js.push(rays ? `tl.fromTo("#${id}-tex",{rotation:0},{rotation:${n3(length * 7)},duration:${n3(length)},ease:"none"},0);` : `tl.fromTo("#${id}-tex",{y:0,x:0},{y:${n3((n % 2 ? -1 : 1) * far)},x:${n3(((n % 3) - 1) * far * 0.5)},duration:${n3(length)},ease:"none"},0);`);
  const deco = rays || still ? "" : k.deco({ f, b, id, n, len: length, js });
  if (!first) { js.push(...(still ? [`tl.fromTo("#${id}-all",{opacity:0},{opacity:1,duration:.16},0);`] : k.joins[n % k.joins.length](`#${id}-all`))); hits.push({ t: 0, kind: "whoosh" }); }
  const out = still || !k.edge2 ? "" : k.edge2(f, b), win = out && k.frame === "window", bar = win ? `<div style="position:absolute;z-index:1;inset:36px 36px 150px;border-radius:${k.rad}px;box-shadow:0 0 0 400px ${out}"></div>` : out && (k.frame === "side" || k.frame === "base") ? `<div style="position:absolute;z-index:1;background:${out};${k.frame === "side" ? "left:0;top:0;bottom:0;width:64px" : `left:0;right:0;bottom:0;height:270px;border-radius:${k.rad}px ${k.rad}px 0 0`}"></div>` : "";
  return { css: `${win ? `#root{background:${out}}\n` : ""}#${id}-all{position:absolute;inset:0;background:${k.ground(f, b)};overflow:hidden}\n.tex{position:absolute;${rays ? `left:-900px;top:-480px;width:2880px;height:2880px;background:${turn}` : `inset:${n3(-far - 20)}px;${k.tex(f, b)}`}}`, html: `<div class="tex" id="${id}-tex"></div>${deco}${bar}`, js, hits };
}

/** Four sizes, so the eye knows where to go: the one strong word or number, the headline, the labels, the small notes. */
const TYPE = { strong: 168, head: 88, label: 46, note: 36 }, LOW = { strong: 104, head: 42, label: 32, note: 24 };
const SHORT = /^(SEO|SEM|PPC|CPC|CPL|CPA|CPM|CTR|ROAS|ROI|KPI|CRM|ERP|CTA|FAQ|GST|EMI|OTP|SMS|DM|DMS|AI|API|UGC|D2C|B2B|B2C|DBS|GMB|GBP|USP|MRP|COD|TV|PDF|HR|IT|UK|US|USA|UAE|OK|INR|USD)$/;
/** No words in capitals. Short forms like SEO stay, and a word keeps the letters it has in the spoken line. */
export function calm(t: string, said = "") {
  const as = new Map(said.split(/\s+/).map((w) => [bare(w), w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")])); let first = true;
  return t.replace(/[\p{L}\p{N}\p{M}]+/gu, (w) => { const start = first; first = false; if (!/\p{Lu}.*\p{Lu}/u.test(w) || w !== w.toUpperCase() || SHORT.test(w)) return w; const own = as.get(bare(w)), low = own && own !== own.toUpperCase() ? own.toLowerCase() : own ?? w.toLowerCase(); return start ? low[0].toUpperCase() + low.slice(1) : low; });
}
/** An icon in the colours and the material of this world. */
export const icon = (name = "bulb", b: Brand, size: number, k: Skin = skinOf(startLook(1))) => {
  const map = k.inks(b);
  return k.art(`<svg viewBox="0 0 100 100" width="${size}" height="${size}" style="display:block;overflow:visible">${(Object.hasOwn(ICONS, name) ? ICONS[name] : ICONS[ownOf(name)?.like ?? "bulb"]).replace(/\{([A-Z])\}/g, (_, c) => map[c] ?? b.main)}</svg>`, b);
};
/** Labels and captions stand in the brand's own font. A brand without one takes the font of its world. */
export const textFont = (k: Skin, b: Brand) => (k.text && !b.font ? `"${k.text}","Brand","Hindi",sans-serif` : `"Brand","Hindi",sans-serif`);
export const studioCss = (l: Look, f: Floor, b: Brand) => { const k = skinOf(l); return `#root{font-family:${textFont(k, b)}}
.box{position:absolute;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:${f.ink}}
.say{font-family:${k.type.css},"Hindi",sans-serif;font-weight:${k.type.strong};letter-spacing:${k.type.space};line-height:1.08;white-space:nowrap;word-spacing:.1em}
.say span{display:inline-block;margin:0 .03em}.say.b{position:relative;padding:.1em .22em .15em}
.card{position:relative;border:0;color:var(--ct);display:flex;flex-direction:column;align-items:center;justify-content:center}
.card.big{font-family:inherit;letter-spacing:-.01em;line-height:1.15}
.card>p{margin:0;font-weight:600;line-height:1.15}
.tag{position:absolute;left:50%;z-index:2;white-space:nowrap;font-weight:700;letter-spacing:-.01em;padding:.24em .5em .3em}
.lab{position:absolute;left:0;width:100%;text-align:center;white-space:nowrap;line-height:1.1}
.lab b{display:inline-block;font-weight:800;letter-spacing:-.01em;padding:.18em .5em .26em}
.x{position:absolute;inset:-4%;width:108%;height:108%;overflow:visible;z-index:3}
.row{display:flex;align-items:center;gap:26px;color:var(--ct);text-align:left;font-weight:600;line-height:1.18;width:100%}
.row>span{flex:1}.row>b{font-weight:800;white-space:nowrap}
.bub{color:var(--ct);text-align:left;font-weight:500;line-height:1.25}
.tb{display:inline-block;font-weight:800;line-height:1.12;letter-spacing:-.02em;padding:.26em .62em .34em}
${k.css(f, b)}`; };

/** One scene in this kit. Everything comes in at the word that names it. */
const CARD = { bg: "#FFFFFF" } as Floor;
/** A 3D object in place of the flat icon. Where 3D cannot be drawn the flat icon stays. */
const solid = (id: string, name: string | undefined, c: { a: string; b: string; w: string; k: string }, at: number, len: number, img = "") => `if(window.Desk3D)Desk3D.put(tl,document.getElementById("${id}"),${ownOf(name) ? JSON.stringify(ownOf(name)!.parts) : `"${has(name) ? name : "star"}"`},${JSON.stringify(c)},${n3(at)},${n3(len)}${img ? `,"${img}"` : ""});`;
/** The object that belongs to a line, when the scene names none. */
const MEANS: [RegExp, string][] = [[/lead|enquir|customer|client|grahak/i, "magnet"], [/\bads?\b|campaign|promot|boost|vigyapan/i, "megaphone"], [/money|paisa|paise|₹|rupee|cost|price|budget|spend|kharch|profit/i, "rupee"], [/website|landing|page|laptop|software|screen/i, "laptop"], [/whatsapp|message|chat|reply|dm\b/i, "chat"], [/call|phone|mobile/i, "phone"], [/mail|letter/i, "mail"], [/search|google|seo|find|found/i, "search"], [/time|late|wait|hour|minute|day|kal\b/i, "clock"], [/password|access|login|account|lock/i, "key"], [/grow|growth|result|sale|badh/i, "up"], [/report|proof|number|data/i, "report"], [/photo|video|film|camera|reel/i, "camera"], [/pack|product|deliver|order|box/i, "box"], [/shop|store|dukaan/i, "shop"], [/brand|logo|remember|design/i, "star"], [/idea|think|soch/i, "bulb"], [/safe|trust|guarantee/i, "shield"], [/why|what|how|kya|kyun|kaise|\?/i, "question"], [/wrong|problem|poor|lost|lose|mistake|galat/i, "warning"], [/plan|month|calendar|week/i, "calendar"]];
const meant = (t: string) => { const m = MEANS.find(([r]) => r.test(t))?.[1] ?? ""; return m === "up" && (NO.test(t) || /lost|lose|less|poor|drop|fall|slow|zero|band\b/i.test(t)) ? "down" : m; };
/** The logo, small and still, above every scene. */
const topLogo = (K: Skin, src: string) => (K.topLogo && src ? `<img src="${src}" alt="" style="position:absolute;left:50%;top:186px;transform:translateX(-50%);max-width:380px;max-height:64px;z-index:2">` : "");
export function studioScene(l: Look, b: Brand, f: Floor, id: string, x: Scene, lines: Said[], q: Box, start: number, end: number, extra: { logo?: string; top?: string; photo?: string; free?: string; cast?: Record<string, number> } = {}): Part {
  const heard = lines.map((y) => y.text).join(" "), calmly = (t: string) => calm(t, heard); x = { ...x, title: calmly(x.title), rows: x.rows.map((y) => ({ ...y, text: calmly(y.text), value: calmly(y.value) })) };
  if (skinOf(l).frame === "side" && q.h > 600) q = { ...q, x: q.x + 36, w: q.w - 36 }; // beside the strip of colour
  const K = skinOf(l), wide_ = K.type.wide, up = K.type.big, high1 = Math.max(1, up), high = high1, good = K.tag("good", f, b).bg, bad = K.tag("bad", f, b).bg, pic = (n: string | undefined, s: number) => icon(n, b, s, K), mild = (d: number) => (K.shake ? d : d * 3);
  const js: string[] = [], hits: Hit[] = [], len = end - start, tall = q.h > 600, left = !!K.left && tall, T = tall ? TYPE : LOW, css = `${studioCss(l, f, b)}\n.box{left:${q.x}px;top:${q.y}px;width:${q.w}px;height:${q.h - (tall && K.stand === "bottom" ? 50 : 0)}px${tall && K.stand && K.stand !== "middle" && x.kind !== "brand" ? `;justify-content:flex-${K.stand === "top" ? "start" : "end"}` : ""}}`;
  const at = (ref: string, i: number) => n3(Math.min(Math.max(0, len - 0.8), (moment(lines, ref, start) ?? 0) + (ref.includes(":") ? 0 : i * 0.12)));
  /** The camera: a slow push all the time, and a quick cut closer or back out when something new is said. No stretch over about two seconds goes without one. */
  const camera = () => {
    const near = tall ? K.cam.near : K.cam.near * 0.3, drift = tall ? K.cam.drift : K.cam.drift * 0.32, beats: number[] = [0], said = lines.flatMap((y) => y.words.map((w) => w - start)).sort((a, z) => a - z);
    for (const h of hits.filter((h) => h.kind !== "whoosh" && h.kind !== "pen").map((h) => h.t).sort((a, z) => a - z)) if (h - beats.at(-1)! > 0.7 && h < len - 0.3) beats.push(h);
    for (let k = 0; k < beats.length && beats.length < 14; k++) { const a = beats[k], z = beats[k + 1] ?? len; if (z - a <= 2.2) continue; const want = z - a > 3.6 ? a + 1.7 : (a + z) / 2, t = said.filter((w) => w > a + 0.8 && w < z - 0.6).sort((m, n) => Math.abs(m - want) - Math.abs(n - want))[0] ?? want; beats.splice(k + 1, 0, t); }
    beats.forEach((t, i) => { const until = beats[i + 1] ?? len, jump = i ? n3(Math.min(K.cam.time, (until - t) * 0.6)) : 0, s = 1 + (i % 2 ? near : 0), was = 1 + (i % 2 ? 0 : near) + drift; if (i) js.push(`tl.fromTo("#${id}-box",{scale:${n4(was)}},{scale:${n4(s)},duration:${jump},ease:"${K.cam.ease}",immediateRender:false},${n3(t)});`); js.push(`tl.fromTo("#${id}-box",{scale:${n4(s)}},{scale:${n4(s + drift)},duration:${n3(Math.max(0.05, until - t - jump))},ease:"none"${i ? ",immediateRender:false" : ""}},${n3(t + jump)});`); });
  };
  const jolt = (t: number, much = 18) => { const by = n3(much * K.shake); if (by && t < len - 0.3) js.push(`tl.fromTo("#${id}-box",{x:${-by}},{x:${by},duration:.04,repeat:5,yoyo:true,immediateRender:false},${n3(t)});`, `tl.set("#${id}-box",{x:0},${n3(t + 0.25)});`); };
  let more_ = ""; const done = (html: string, more = more_): Part => (camera(), { css: `${css}\n${more}`, html: `${topLogo(K, tall && x.kind !== "brand" ? extra.top ?? "" : "")}<div class="box" id="${id}-box">${html}</div>`, js, hits });
  const size = (t: string, w: number, most: number) => Math.round(Math.max(34, Math.min(most * up, w / (Math.max(3, [...t].length) * wide_))));
  const spoken = lines.flatMap((y) => y.text.split(/\s+/).filter(Boolean).map((w, i) => ({ w: bare(w), t: n3(Math.max(0, (y.words[i] ?? y.s) - start)) })));
  /** Words that come in one after the other, each when it is said. */
  let mark = 0;
  const speak = (gid: string, text: string, t0: number) => {
    let last = t0; return text.split(/\s+/).filter(Boolean).map((w, i) => {
      const k = spoken.findIndex((y, j) => j >= mark && y.w === bare(w) && y.t >= t0 - 0.05 && y.t < t0 + 3); if (k >= 0) mark = k + 1;
      const t = n3(Math.min(Math.max(0, len - 0.3), !i ? t0 : k >= 0 ? Math.max(last, spoken[k].t) : i ? last + 0.1 : t0)); last = t;
      js.push(...K.word(`#${gid}-${i}`, t, i)); return `<span id="${gid}-${i}">${big(w)}</span>`;
    }).join(" ");
  };
  /** "Example" is a small tag, the rest is the headline. It is there from the start, so no scene begins empty. */
  const example = /^example\b[:\s-]*/i.test(x.title), head = x.title.replace(/^example\b[:\s-]*/i, ""), titled = head ? even(head, tall ? 19 : 26) : [];
  const headline = (max: number = T.head) => {
    if (!x.title) return ""; let k = 0;
    const words = (t: string) => t.split(" ").map((w, j, all) => { const g = `${id}-t${k}`; js.push(...K.word(`#${g}`, n3(Math.min(k * 0.06, 0.4)), k++)); return `<span id="${g}"${K.slant && titled.length === 1 && all.length > 1 && j === all.length - 1 ? ` class="sl" style="color:${tagOf("key").bg}"` : ""}>${big(w)}</span>`; }).join(" ");
    const tag = example ? `<div id="${id}-ex" style="display:inline-block;font-size:${T.note}px;font-weight:500;padding:.24em .8em .3em;border-radius:60px;border:2px solid ${f.ink};opacity:.7;margin-bottom:${titled.length ? (tall ? 26 : 8) : 0}px">Example</div>` : "";
    return `<div style="margin-bottom:${tall ? 60 : 18}px${left ? ";width:100%;text-align:left" : ""}">${tag}${titled.length ? `<div class="say" style="font-size:${size(longest(titled), q.w - (K.tail && tall ? 120 : 0), max)}px">${titled.map((r, i) => `<div${K.slant && i && i === titled.length - 1 ? ` class="sl" style="color:${tagOf("key").bg}"` : ""}>${words(r)}${K.tail && tall && i === titled.length - 1 ? K.tail(id, js, len) : ""}</div>`).join("")}</div>` : ""}</div>`;
  };
  /** The ways to arrive belong to the world. Which one depends on the scene, so two scenes in a row never move alike. */
  const way = Number(/\d+/.exec(id)?.[0] ?? 0) % 4;
  const fly = (sel: string, t: number, tilt: number, from = 0) => { const k = tall && t >= 0.1 ? way % K.ways.length : 0; js.push(...K.ways[k](sel, t, tilt, from), ...K.idle(sel, t, len, tilt)); hits.push({ t, kind: K.thuds.includes(k) && tall && t >= 0.1 ? "thud" : "pop" }); }; // the first thing comes with the cut, so it is seen at once
  /** An icon that keeps doing something. */
  const live = (key: string, name: string | undefined, px: number, t: number) => { if (K.solid) { js.push(solid(`${key}-m`, name, K.solid(CARD, b), t, len)); return `<div id="${key}-m" style="position:relative;width:${Math.round(px * 1.15)}px;height:${Math.round(px * 1.15)}px;display:flex;align-items:center;justify-content:center">${pic(name, px)}</div>`; } alive(js, `#${key}-m`, ownOf(name)?.like ?? name ?? "", t + 0.5, len); return `<div id="${key}-m" style="display:flex">${pic(name, px)}</div>`; };
  const cross = (key: string, t: number, thick = 7) => { const w = K.under ? 1.8 : thick; js.push(...[1, 2].map((k) => `tl.fromTo("#${key}${k}",{strokeDashoffset:1,opacity:0},{strokeDashoffset:0,opacity:1,duration:.16,ease:"power2.in"},${n3(t + k * 0.12)});`)); hits.push({ t: n3(t + 0.2), kind: "thud" }); jolt(t + 0.2, 10); return `<svg class="x" viewBox="0 0 100 100" preserveAspectRatio="none">${["M6 8L94 92", "M94 8L6 92"].map((d, k) => `<path id="${key}${k + 1}" d="${d}" pathLength="1" stroke-dasharray="1" fill="none" stroke="${bad}" stroke-width="${w}" stroke-linecap="${K.id === "parts" ? "butt" : "round"}"/>`).join("")}</svg>`; };
  const tagOf = (m: string) => K.tag(m, f, b), inBox = (m: string) => { const c = tagOf(m); return K.under ? { bg: "transparent", fg: c.bg, line: c.bg } : { ...c, line: "" }; };

  type Row = Scene["rows"][number] & { i: number; t: number };
  /** Several cards at once, in the arrangement of this world. */
  const arranged = (form: Skin["cards"], all: Row[], h: number) => {
    const n = all.length, few = (t: string) => !!t && [...t].length <= 4, ink = (y: Row) => `var(--${y.mark === "good" || y.mark === "bad" ? y.mark : "ct"})`, wideText = (t: string, w: number, most: number, k = 0.6) => Math.round(Math.max(26, Math.min(most, w / (Math.max(1, [...t].length) * k))));
    const crossed = (y: Row, g: string) => (y.mark === "bad" && !WRONG.includes(y.icon!) ? cross(`${g}-x`, y.t + mild(0.5)) : "");
    if (form === "panel") {
      // Slim panes side by side, or wide ones below each other when the words are long.
      const slim = n < 4 && all.every((y) => [...y.text].length <= 12 && [...y.value].length <= 9), w = Math.round(slim ? (q.w - (n - 1) * 36) / n : Math.min(q.w, 800)), high = Math.round(slim ? Math.min(660, h - 30) : Math.min(260, (h - (n - 1) * 36) / n));
      return `<div style="display:flex;flex-direction:${slim ? "row" : "column"};gap:36px;justify-content:center">${all.map((y) => {
        const g = `${id}-c${y.i}`, room = slim ? w - 50 : w - high * 0.6 - 150; fly(`#${g}`, y.t, 0, y.i % 2 ? 90 : -90);
        const label = y.text ? `<p style="font-family:${K.type.css.replace(/"/g, "'")},'Hindi',serif;font-weight:${K.type.quiet};font-size:${wideText(y.text, room, T.label + 6, Math.max(0.52, wide_))}px">${esc(y.text)}</p>` : "", value = y.value ? `<p style="font-size:${wideText(y.value, room, slim ? 92 : 84, 0.64)}px;font-weight:${K.type.strong};line-height:1.05;color:${ink(y)}">${esc(y.value)}</p>` : "", line = slim && label ? `<i style="width:64px;height:2px;background:currentColor;opacity:.45"></i>` : "";
        return `<div class="card pan" id="${g}" style="width:${w}px;height:${high}px;${slim ? "gap:30px" : "flex-direction:row;justify-content:flex-start;gap:44px;padding:0 60px"}"><div style="position:relative;display:flex">${live(g, y.icon, Math.round(slim ? Math.min(180, w * 0.52) : high * 0.56), y.t)}${y.value && y.icon ? crossed(y, g) : ""}</div>${slim ? `${value}${line}${label}` : `<div style="display:flex;flex-direction:column;gap:10px;text-align:left">${label}${value}</div>`}${y.value && y.icon ? "" : crossed(y, g)}</div>`;
      }).join("")}</div>`;
    }
    if (form === "tiles") {
      // Tiles of different widths that fill one block, with the words inside them.
      const gap = 28, w = Math.min(q.w, 920), half = (w - gap) / 2, high = Math.min(n === 2 ? 340 : 400, (h - gap) / 2), top0 = n === 3 ? high * 0.86 : high, wide1 = (w - gap) * 0.58;
      const spots: number[][] = n === 2 ? [[0, 0, w, high], [0, high + gap, w, high]] : n === 3 ? (way % 2 ? [[0, 0, half, high], [half + gap, 0, half, high], [0, high + gap, w, top0]] : [[0, 0, w, top0], [0, top0 + gap, half, high], [half + gap, top0 + gap, half, high]]) : [[0, 0, wide1, high], [wide1 + gap, 0, w - gap - wide1, high], [0, high + gap, w - gap - wide1, high], [w - wide1, high + gap, wide1, high]];
      return `<div style="position:relative;width:${n3(w)}px;height:${n3(Math.max(...spots.map((x) => x[1] + x[3])))}px;align-self:center">${all.map((y, i) => {
        const g = `${id}-c${i}`, [x0, y0, ww, hh] = spots[i], flat = ww > hh * 1.7, d = Math.round(y.icon ? Math.min(hh * (flat ? 0.62 : 0.5), ww * 0.62) : 0), room = flat ? ww - d - 130 : ww - 56, c = tagOf(y.mark), strong = y.mark === "good" || y.mark === "bad" || y.mark === "key"; fly(`#${g}`, y.t, 0, x0 + ww / 2 > w / 2 ? 160 : -160);
        const words = `${y.value ? `<p style="font-size:${wideText(y.value, room, flat ? 124 : 96, 0.62)}px;font-weight:${K.type.strong};line-height:1;letter-spacing:-.03em;color:${ink(y)}">${esc(y.value)}</p>` : ""}${y.text ? `<p style="font-size:${wideText(y.text, room - (strong && !y.value ? 30 : 0), flat ? T.label + 32 : T.label + 10, 0.58)}px;font-weight:${K.type.quiet};line-height:1.15;${strong && !y.value ? `background:${c.bg};color:${c.fg};border-radius:18px;padding:.18em .5em .26em` : ""}">${esc(y.text)}</p>` : ""}`;
        return `<div style="position:absolute;left:${n3(x0)}px;top:${n3(y0)}px"><div class="card tile" id="${g}" style="width:${n3(ww)}px;height:${n3(hh)}px;display:flex;flex-direction:${flat ? "row" : "column"};align-items:center;justify-content:${flat && words ? "flex-start" : "center"};gap:${flat ? 46 : 20}px;padding:${flat ? "0 42px" : "0 28px"}">${y.icon ? `<div class="ic" style="position:relative;width:${d}px;height:${d}px">${live(g, y.icon, Math.round(d * 0.66), y.t)}${crossed(y, g)}</div>` : ""}${words ? `<div style="display:flex;flex-direction:column;align-items:${flat && y.icon ? "flex-start" : "center"};gap:12px;text-align:${flat && y.icon ? "left" : "center"}">${words}</div>` : ""}${y.icon ? "" : crossed(y, g)}</div></div>`;
      }).join("")}</div>`;
    }
    if (form === "sheet") {
      // One window, a line for each thing.
      const rh = Math.round(Math.min(230, (h - 120) / n)), first = Math.min(0.06, all[0].t); fly(`#${id}-sh`, first, 0);
      return `<div class="card big sht" id="${id}-sh" style="width:${q.w}px;padding-top:44px;align-items:stretch">${all.map((y) => {
        const g = `${id}-c${y.i}`, sign = y.value ? "" : y.mark === "bad" ? "no" : y.mark === "good" ? "yes" : "", vw = y.value ? Math.min(360, [...y.value].length * 62) : sign ? rh * 0.42 : 0; js.push(...K.row(`#${g}`, n3(Math.max(y.t, first + 0.12)), y.i)); hits.push({ t: y.t, kind: y.mark === "bad" ? "thud" : "tick" }); if (y.mark === "bad") jolt(y.t + 0.1, 10);
        return `<div id="${g}" style="display:flex;align-items:center;gap:34px;height:${rh}px;padding:0 46px;border-top:${y.i ? 3 : 0}px solid color-mix(in srgb,currentColor 18%,transparent);text-align:left">${live(g, y.icon, Math.round(rh * 0.54), y.t)}<p style="flex:1;font-size:${wideText(y.text, q.w - 170 - rh * 0.54 - vw, T.label + 10)}px">${esc(y.text)}</p>${y.value ? `<b style="font-size:${wideText(y.value, vw, Math.min(96, rh * 0.5), 0.62)}px;font-weight:800;color:${ink(y)}">${esc(y.value)}</b>` : sign ? pic(sign, Math.round(rh * 0.42)) : ""}</div>`;
      }).join("")}</div>`;
    }
    if (form === "pile" || form === "disc") {
      // Pile: one large piece, the others over its lower edge. Disc: round pieces, the first one alone at the top.
      const spots: [number, number, number][] = form === "pile" ? [[], [], [[60, 40, 600], [500, 450, 400]], [[170, 40, 560], [8, 470, 370], [534, 540, 370]], [[200, 40, 500], [0, 460, 300], [312, 520, 300], [620, 460, 300]]][n] as any : [[], [], [[20, 0, 440], [460, 250, 440]], [[255, 0, 410], [20, 420, 410], [490, 420, 410]], [[290, 0, 340], [10, 250, 340], [570, 250, 340], [290, 500, 340]]][n] as any;
      const H = Math.max(...spots.map(([, y, s]) => y + s)) + (form === "disc" ? 60 : 0), k = Math.min(1, h / H, q.w / 920);
      return `<div style="position:relative;width:${n3(920 * k)}px;height:${n3(H * k)}px;align-self:center">${all.map((y, i) => {
        const g = `${id}-c${i}`, c = tagOf(y.mark), [x0, y0, s0] = spots[i].map((v) => Math.round(v * k)), under = form === "pile" && !i, s = under ? s0 * 0.74 : form === "disc" ? s0 * 0.8 : s0 * 0.94, fs = Math.round(Math.min(T.label + (under ? 8 : 0), (s0 + 20) / (Math.max(4, [...y.text].length) * 0.64))); fly(`#${g}`, y.t, form === "pile" ? [-3, -5, 4, 6][i] : [0, -3, 3, 0][i], x0 + s0 / 2 > (920 * k) / 2 ? 220 : -220);
        if (y.text) js.push(...K.pop(`#${g}-g`, n3(y.t + mild(0.22)), true));
        const room = s - (y.text ? fs * 0.8 : 0), vs = !y.value ? 0 : few(y.value) ? Math.min(s * 0.42, room * 0.44, (s - 30) / ([...y.value].length * 0.68)) : wideText(y.value, s - 20, T.note + 12, 0.62), px = Math.min(room * 0.66, few(y.value) ? s * 0.38 : y.value ? s * 0.5 : s * 0.66, y.value ? room - vs - 34 : 999);
        return `<div style="position:absolute;left:${x0}px;top:${y0}px"><div class="card${form === "disc" ? " dsc" : ""}" id="${g}" style="width:${s0}px;height:${s0}px;padding:${under ? n3(fs * 0.5) : 0}px 0 ${under ? n3(s0 * 0.24) : n3(form === "disc" && y.text ? fs * 0.6 : 0)}px">${y.text ? `<div class="tag" id="${g}-g" style="${form === "disc" ? `bottom:${-Math.round(fs * 0.6)}px` : `top:${-Math.round(fs * 0.9)}px`};font-size:${fs}px;background:${c.bg};color:${c.fg}">${esc(y.text)}</div>` : ""}${y.value && y.icon ? `<div style="position:relative;display:flex">${live(g, y.icon, Math.round(px), y.t)}${crossed(y, g)}</div>` : live(g, y.icon, Math.round(px), y.t)}${y.value ? `<p style="font-size:${Math.round(vs)}px;font-weight:${K.type.strong};font-family:${K.type.css.replace(/"/g, "'")},'Hindi',sans-serif;line-height:1;color:${ink(y)};margin-top:${Math.round(s * 0.05)}px">${esc(y.value)}</p>` : ""}${y.value && y.icon ? "" : crossed(y, g)}</div></div>`;
      }).join("")}</div>`;
    }
    const pairs = form === "line" || form === "shelf", deep = pairs ? Math.ceil(n / 2) : 1, under = form === "line" ? 170 : 150;
    const s = Math.round(pairs ? Math.min(n > 2 ? 390 : 440, h / deep - under) : form === "stem" ? Math.min(n === 2 ? 440 : 400, (h - 60) / (1 + (n - 1) * 0.64)) : Math.min([0, 0, 460, 380, 310][n], (h - 60) / (1 + (n - 1) * 0.68))), sy = pairs ? s + under : Math.min(s * (form === "stem" ? 0.76 : 0.74), (h - 60 - s) / (n - 1)), H = pairs ? deep * sy : 60 + s + sy * (n - 1), sx = (q.w - s - 30) / (n - 1), turned = way % 2 === 1;
    const top = (i: number) => (pairs ? Math.floor(i / 2) * sy + (form === "line" ? 84 : 10) : 50 + i * sy), side = (i: number) => (pairs ? (i === n - 1 && n % 2 ? (q.w - s) / 2 : q.w / 2 + (i % 2 ? 36 : -36 - s)) : form === "fan" ? 15 + (turned ? n - 1 - i : i) * sx : i % 2 ? q.w - s - 4 : 4);
    const rows_ = pairs ? Array.from({ length: deep }, (_, i) => top(i * 2)) : all.map((_, i) => top(i)), hidden = form === "fan" ? Math.max(0, s - sx) : 0;
    const behind = K.rig ? K.rig({ id, w: q.w, s, H, rows: rows_, js, until: all.at(-1)!.t, b, f }) : "";
    return `<div style="position:relative;width:${q.w}px;height:${n3(H)}px">${behind}${all.map((y, i) => {
      const g = `${id}-c${i}`, k = tagOf(y.mark), fs = Math.round(Math.min(T.label, (s + (pairs ? 40 : 60)) / (Math.max(4, [...y.text].length) * 0.62))), covered = i < n - 1 ? hidden * 0.55 : 0, tight = y.icon && y.value && y.text ? fs * (form === "line" ? 0.95 : 0.7) : 0, head = pairs ? 0 : tight || 14, foot = Math.max(covered * 0.7, pairs ? tight : 0), room = s - head - foot; fly(`#${g}`, y.t, form === "fan" ? [-6, 4, -3, 5][i] : [-3, 3, 2, -2][i], side(i) + s / 2 > q.w / 2 ? 220 : -220);
      if (y.text) js.push(...K.pop(`#${g}-g`, n3(y.t + mild(0.2)), true));
      const vs = few(y.value) ? Math.min(s * 0.38, room * 0.42, (s - 70) / ([...y.value].length * 0.66)) : wideText(y.value, s - 60 - covered, T.note + 12, 0.6), px = Math.min(room * 0.62, few(y.value) ? s * 0.32 : y.value ? s * 0.46 : s * 0.6, y.value ? room - vs - s * 0.05 - 26 : 999);
      return `<div style="position:absolute;left:${n3(side(i))}px;top:${n3(top(i))}px"><div class="card" id="${g}" style="width:${s}px;height:${s}px;${form === "line" ? "transform-origin:50% -20px;" : ""}padding:${n3(head)}px ${turned ? 0 : n3(covered)}px ${n3(foot)}px ${turned ? n3(covered) : 0}px">${form === "line" ? `<i class="peg" style="left:16%"></i><i class="peg" style="right:16%"></i>` : ""}${y.text ? `<div class="tag" id="${g}-g" style="${form === "line" ? `bottom:${-Math.round(fs * 0.85)}px` : form === "shelf" ? `bottom:${-Math.round(fs * 0.7 + 30)}px` : `top:${-Math.round(fs * 0.9)}px`};font-size:${fs}px;background:${k.bg};color:${k.fg}">${esc(y.text)}</div>` : ""}${y.value && y.icon ? `<div style="position:relative;display:flex">${live(g, y.icon, Math.round(px), y.t)}${crossed(y, g)}</div>` : live(g, y.icon, Math.round(px), y.t)}${y.value ? `<p style="font-size:${Math.round(vs)}px;font-weight:800;line-height:1;color:${ink(y)};margin-top:${Math.round(s * 0.05)}px">${esc(y.value)}</p>` : ""}${y.value && y.icon ? "" : crossed(y, g)}</div></div>`;
    }).join("")}</div>`;
  };

  if (x.kind === "photo" && extra.photo && K.photo?.cut && extra.free) {
    if (K.photo.stand && tall) {
      const y = x.rows[0], mark = y?.text ? tagOf(y.mark) : null, down = 1920 - q.y - q.h + 30, top = (x.title ? titled.length * 110 * high1 + 60 : 20) + (extra.top ? 64 : 0);
      js.push(`tl.fromTo("#${id}-p",{y:1100},{y:0,duration:.62,ease:"power3.out"},.06);`, `tl.fromTo("#${id}-i",{scale:1,transformOrigin:"50% 100%"},{scale:1.05,duration:${n3(len)},ease:"none"},0);`); hits.push({ t: 0.06, kind: "whoosh" }); if (mark) js.push(...K.pop(`#${id}-g`, n3(at(y.line, 0) + 0.3), true));
      return done(`<div style="position:absolute;left:0;right:0;top:${extra.top ? 64 : 0}px;display:flex;flex-direction:column;align-items:center">${headline()}</div><div id="${id}-p" style="position:absolute;left:0;right:0;bottom:${-down}px;top:${n3(top)}px;display:flex;align-items:flex-end;justify-content:center"><img id="${id}-i" src="${extra.free}" alt="" style="display:block;width:100%;height:100%;object-fit:contain;object-position:50% 100%;${K.photo.css}">${mark ? `<div class="tag" id="${id}-g" style="top:auto;bottom:${1950 - 1380}px;font-size:${T.label + 12}px;background:${mark.bg};color:${mark.fg}">${esc(y.text)}</div>` : ""}</div>`);
    }
    // Cut out, the thing itself stands in the scene: the shape grows behind it, and it comes up in front.
    const y = x.rows[0], high = q.h - (x.title ? titled.length * (tall ? 110 : 50) * high1 + 70 : 0) - (y?.text ? 90 : 30), mark = y?.text ? tagOf(y.mark) : null;
    js.push(...K.ways[0](`#${id}-p`, 0.06, 0, way % 2 ? 220 : -220), `tl.fromTo("#${id}-i",{scale:1},{scale:1.07,duration:${n3(len)},ease:"none"},0);`); hits.push({ t: 0.06, kind: "whoosh" }); if (mark) js.push(...K.pop(`#${id}-g`, n3(at(y.line, 0) + 0.2), true));
    return done(`${headline()}<div style="position:relative;width:100%;height:${n3(high)}px">${K.photo.behind(id, f, b, js, len)}<div id="${id}-p" style="position:absolute;inset:0;display:flex;align-items:flex-end;justify-content:center"><img id="${id}-i" src="${extra.free}" alt="" style="display:block;max-width:${q.w}px;max-height:${n3(high)}px;${extra.free.endsWith("-low.png") ? "-webkit-mask-image:linear-gradient(#000 78%,transparent);mask-image:linear-gradient(#000 78%,transparent);" : ""}${K.photo.css}"></div>${mark ? `<div class="tag" id="${id}-g" style="bottom:-34px;font-size:${T.label + 8}px;background:${mark.bg};color:${mark.fg}">${esc(y.text)}</div>` : ""}</div>`);
  }
  if (x.kind === "photo" && extra.photo) {
    const y = x.rows[0], side = Math.min(q.h - (x.title ? 200 : 40), 900); fly(`#${id}-p`, 0.08, -2.5);
    js.push(`tl.fromTo("#${id}-i",{scale:1},{scale:1.08,duration:${n3(len)},ease:"none"},0);`); if (y?.text) js.push(...K.pop(`#${id}-g`, n3(at(y.line, 0) + 0.3), true));
    return done(`${headline()}<div class="card pic" id="${id}-p" style="padding:16px">${y?.text ? `<div class="tag" id="${id}-g" style="top:-44px;font-size:${T.label}px;background:${tagOf(y.mark).bg};color:${tagOf(y.mark).fg}">${esc(y.text)}</div>` : ""}<div style="overflow:hidden;border-radius:${K.rad * 0.7}px"><img id="${id}-i" src="${extra.photo}" alt="" style="display:block;max-width:${q.w - 60}px;max-height:${side}px;${K.photo?.css ?? ""}"></div></div>`);
  }
  if (x.kind === "brand" && K.solid && extra.logo && tall) {
    js.push(solid(`${id}-l`, "star", { ...K.solid(f, b), w: "#FFFFFF" }, 0.05, len, extra.logo)); hits.push({ t: 0.15, kind: "thud" });
    return done(`<div id="${id}-l" style="position:relative;width:${q.w}px;height:560px;display:flex;align-items:center;justify-content:center"><div class="card big" style="padding:74px 56px"><img src="${extra.logo}" alt="" style="display:block;max-width:${Math.min(680, q.w - 160)}px;max-height:200px"></div></div>${headline()}`);
  }
  if (x.kind === "brand") {
    js.push(...(K.id === "toy" ? [`tl.fromTo("#${id}-l",{scale:0,rotation:-14},{scale:1,rotation:0,duration:.5,ease:"back.out(1.7)"},.12);`] : K.ways[0](`#${id}-l`, 0.12, 0, 0))); hits.push({ t: 0.15, kind: "thud" });
    return done(`<div class="card big" id="${id}-l" style="${left ? "align-self:flex-start;" : ""}padding:${tall ? 74 : 40}px 56px;margin-bottom:${tall ? 60 : 20}px">${extra.logo ? `<img src="${extra.logo}" alt="" style="display:block;max-width:${Math.min(680, q.w - 160)}px;max-height:200px">` : `<p style="font-size:84px;font-weight:800">${esc(b.name)}</p>`}</div>${headline()}`);
  }
  if (x.kind === "people") {
    // One or two people, each in a frame. The face changes at the word, the one who speaks is larger, and the words stand in a bubble.
    const all = x.rows.flatMap((y, i) => { const w = whoIs(y.value); return w ? [{ ...y, ...w, i, t: i ? at(y.line, i) : 0 }] : []; }), names = [...new Set(all.map((y) => y.name))].slice(0, 2), rows = all.filter((y) => names.includes(y.name)), two = names.length > 1;
    const top = x.title ? titled.length * (tall ? 100 : 50) * high + (tall ? 80 : 20) + (example ? (tall ? 90 : 50) : 0) : 0, talks = rows.some((y) => y.text), say = talks && tall ? 250 : 0, where = PLACES.includes(x.place as Place) ? (x.place as Place) : null, w = Math.min(two ? (q.w - 50) / 2 : 660, (q.h - top - say - 30) / 1.16), h = w * 1.16, wide = where && !two && tall ? q.w : w, // alone in a place, the frame is wide enough to see where we are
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
      return `<div id="${g}-z" style="width:${n3(wide)}px;height:${n3(h)}px;flex:none"><div id="${g}" style="position:relative;width:100%;height:100%"><div style="position:absolute;inset:0;overflow:hidden;border-radius:${K.rad * 1.6}px;background:${back};box-shadow:0 34px 60px -22px rgba(3,8,30,.5);padding-top:${n3(h * 0.04)}px">${where ? placeArt(where, back) : ""}<div style="position:relative;margin:0 auto;width:${n3(w)}px;height:${n3(w * 1.2)}px">${person(b, extra.cast?.[name] ?? k, g, faces)}</div></div>${held}</div></div>`;
    }).join("");
    const bubbles = say ? rows.map((y, n) => { if (!y.text) return ""; const g = `${id}-b${n}`, next = rows[n + 1], side = names.indexOf(y.name), t = Math.min(y.t + 0.06, len - 0.4), lines = even(y.text, 21), fs = size(longest(lines), q.w - 110, lines.length > 2 ? 54 : 68), bg = y.mark === "bad" ? bad : y.mark === "good" ? good : W, tail = !two ? "50%" : side ? "76%" : "24%";
      js.push(`tl.fromTo("#${g}",{scale:0,opacity:0,transformOrigin:"${tail} 110%"},{scale:1,opacity:1,duration:.24,ease:"back.out(1.8)"},${n3(t)});`); if (next) js.push(`tl.set("#${g}",{opacity:0},${n3(Math.max(t + 0.3, next.t))});`);
      return `<div id="${g}" style="position:absolute;left:0;right:0;bottom:34px"><div class="say" style="position:relative;display:inline-block;background:${bg};color:${bg === W ? NIGHT : W};font-size:${fs}px;font-weight:700;padding:.34em .55em .42em;border-radius:${Math.max(18, K.rad)}px;box-shadow:0 22px 40px -18px rgba(3,8,30,.45)">${lines.map((r) => `<div>${big(r)}</div>`).join("")}</div><svg width="60" height="40" viewBox="0 0 60 40" style="position:absolute;left:calc(${tail} - 30px);bottom:-30px"><path d="M4 0h52L30 38z" fill="${bg}"/></svg></div>`; }).join("") : "";
    return done(`${headline()}${say ? `<div style="position:relative;width:100%;height:${say}px;z-index:4">${bubbles}</div>` : ""}<div style="display:flex;justify-content:center;gap:50px;width:100%">${tiles}</div>`);
  }
  if (x.kind === "phrase" || !x.rows.length) {
    // Without rows the spoken line itself is set: quiet words, then the strong ones in a box.
    const raw = x.rows.length ? x.rows : lines.flatMap((y) => { const z = bigPart(y.text, y.key), n = y.text.split(/\s+/).length, ref = (w: string) => `${y.id}:${w}`; return n > 14 ? [{ line: y.id, text: y.text, value: "", mark: "none" as const, icon: "" }] : [z.before, z.big, z.after].flatMap((w, k) => (w.length ? [{ line: ref(w[0]), text: w.join(" "), value: "", mark: k === 1 ? ("key" as const) : ("none" as const), icon: "" }] : [])); });
    const rows = raw.slice(0, 6).flatMap((y) => { const max = Math.round((y.mark === "none" ? 20 : 13) * (0.62 / wide_ > 1.3 ? 1.12 : 1)), parts = wrap(y.text.replace(/["“”]/g, ""), max); return parts.map((t, i) => ({ ...y, t, icon: i ? "" : y.icon, first: !i })); });
    // One icon in a 3D look is not a small tile: it is the large object under the words.
    const lone = K.solid && tall && rows.filter((y) => has(y.icon)).length === 1 ? rows.findIndex((y) => has(y.icon)) : -1, chosen = lone < 0 ? "" : rows[lone].icon!; if (lone >= 0) rows[lone] = { ...rows[lone], icon: "" };
    const icons = rows.filter((y) => has(y.icon)).length, room = q.h - icons * (tall ? 250 : 0), most = Math.min(T.strong, room / Math.max(1, rows.length) / 1.35 / up), fit = (strong: boolean) => Math.min(...rows.filter((y) => (y.mark !== "none") === strong).map((y) => size(y.t, q.w - (strong && !K.strip ? 90 : 10), strong ? most : K.slant ? most * 0.9 : Math.min(T.head, most * 0.62)))), strong = fit(true), quiet = Math.min(rows.some((y) => y.mark !== "none") ? strong * (K.slant ? 0.92 : 0.7) : 999, fit(false)); let last = 0;
    const html = rows.map((y, i) => {
      const boxed = y.mark !== "none", col = inBox(y.mark), s = Math.round(boxed ? strong : quiet), heardAt = at(y.line.includes(":") ? y.line : `${y.line}:${bare(y.t.split(/\s+/)[0] ?? "")}`, i), t = !i ? Math.min(0.06, heardAt) : y.first ? Math.max(n3(last + 0.06), heardAt) : n3(last + 0.12), g = `${id}-w${i}`; last = t;
      let art = ""; if (has(y.icon) && tall) { fly(`#${g}-i`, n3(Math.max(0, t)), i % 2 ? 6 : -6); art = `<div class="card" id="${g}-i" style="width:210px;height:210px;margin:10px 0 24px${left ? ";align-self:flex-start" : ""}">${live(`${g}-i`, y.icon, 140, t)}${y.mark === "bad" && !WRONG.includes(y.icon!) ? cross(`${g}-x`, t + 0.45, 9) : ""}</div>`; }
      const strike = boxed && y.mark === "bad" && K.strike?.(b);
      // Only what the line says no to gets the line. Another problem word stays strong and plain.
      // Words that say no themselves, such as "No access", stay whole: a line through them would say the opposite.
      const struck = !!strike && NO.test(heard) && !NO.test(y.text);
      if (struck) { js.push(`tl.fromTo("#${g}-b",{scaleX:0,transformOrigin:"0% 50%"},{scaleX:1,duration:.26,ease:"power3.inOut"},${n3(Math.min(t + 0.55, Math.max(t, len - 0.4)))});`); hits.push({ t: n3(t + 0.55), kind: "whoosh" }); }
      else if (boxed && !strike) { js.push(`tl.fromTo("#${g}-b",{scaleX:0,transformOrigin:"0% 50%"},{scaleX:1,duration:${K.box.d},ease:"${K.box.ease}"},${t});`); hits.push({ t, kind: y.mark === "bad" ? "thud" : "tick" }); if (y.mark === "bad") jolt(t + 0.1, 12); }
      const text = speak(g, y.t, t);
      return `${art}<div class="say${boxed ? " b" : ""}" style="position:relative;font-size:${s}px;font-weight:${boxed ? K.type.strong : K.type.quiet};margin:${boxed ? ".1em 0 .16em" : ".03em 0"};${left ? "align-self:flex-start;" : ""}${strike ? `color:${f.ink}` : boxed ? `color:${col.fg}` : ""}">${strike && !struck ? text : strike ? `<div style="position:relative">${text}</div><div id="${g}-b" style="position:absolute;left:-3%;right:-3%;top:52%;height:.09em;background:${contrast(strike, f.bg) > 1.6 ? strike : f.ink};z-index:1"></div>` : boxed ? `<div id="${g}-b" style="position:absolute;${K.under ? (K.strip?.(col.line, f, b) ?? `left:6%;right:6%;bottom:0;height:4px;background:${col.line}`) : `inset:0;background:${col.bg};border-radius:inherit`}"></div><div style="position:relative">${text}</div>` : text}</div>`;
    }).join("\n");
    const under = K.solid && tall && !icons ? chosen || meant(`${rows.map((y) => y.t).join(" ")}`) || meant(heard) : "", used = rows.reduce((h, y) => h + (y.mark === "none" ? quiet : strong) * 1.25, 0), hi = Math.round(Math.min(600, q.h - used - 70));
    if (!under || hi < 300) return done(html); const t = n3(Math.min(0.12, len / 3)); js.push(solid(`${id}-big`, under, K.solid!(f, b), t, len)); hits.push({ t, kind: "pop" });
    return done(`${html}<div id="${id}-big" style="position:relative;width:${q.w}px;height:${hi}px;margin-top:40px;display:flex;align-items:center;justify-content:center">${pic(under, Math.round(hi * 0.6))}</div>`);
  }
  const rows = x.rows.map((y, i) => ({ ...y, i, t: i || !(["chat", "cards", "flow", "compare", "list"].includes(x.kind) || x.act === "break") ? at(y.line, i) : Math.min(x.title ? 0.35 : 0.06, at(y.line, i)) })); // without a headline the first thing is there at once, so no scene begins empty
  // Labels that follow each other in one place each stay long enough to be read.
  if (x.kind === "act" && tall && (PROPS as readonly string[]).includes(x.act ?? "")) {
    const up_ = x.title ? titled.length * 105 * high1 + 60 + (example ? 90 : 0) : 0, body = prop(x.act!, { id, rows, len, w: Math.min(q.w, 900), h: q.h - up_ - 24, js, hits, live, say: "", art: x.art });
    return done(`${headline()}${body}`);
  }
  if (x.kind === "act" && ["crowd", "target", "ring"].includes(x.act ?? "") && rows.length > 1) {
    const gap = Math.min(0.8, Math.max(0, len - 0.6) / rows.length); rows[0].t = Math.min(rows[0].t, 0.06);
    rows.forEach((y, i) => { if (i) y.t = n3(Math.max(rows[i - 1].t + gap, Math.min(y.t, Math.max(0, len - 0.6 - (rows.length - 1 - i) * gap)))); });
  }
  if (x.kind === "act") {
    const room = q.h - (tall ? 70 : 0) - (x.title ? titled.length * (tall ? 100 : 50) * high + (example ? (tall ? 95 : 45) : 0) + (tall ? 65 : 18) : 0), k = Math.min(1, room / STAGE.h, q.w / STAGE.w);
    const stage = act((ACTS as readonly string[]).includes(x.act ?? "") ? x.act! : "stamp", { id, b, rows, len, js, hits, ink: f.ink, dark: f.dark, css, icon: pic, tag: tagOf, good, bad, label: K.id === "toy" ? undefined : (sel, t) => K.pop(sel, t) });
    return done(`${headline()}<div style="width:${STAGE.w}px;height:${n3(STAGE.h * k)}px;position:relative"><div style="position:absolute;left:0;top:0;width:${STAGE.w}px;height:${STAGE.h}px;transform:scale(${n3(k)});transform-origin:50% 0">${stage}</div></div>`);
  }
  if (x.kind === "cards") {
    const n = Math.min(4, rows.length), top = x.title ? titled.length * (tall ? 100 : 50) * high + (tall ? 80 : 20) + (example ? (tall ? 90 : 50) : 0) : 0, h = q.h - top - 30, grid = tall && (n > 3 || (n > 2 && h > 820)), cols = grid ? 2 : n, lay = grid ? 2 : 1;
    if (tall && n > 1 && K.cards !== "grid") return done(`${headline()}${arranged(K.cards, rows.slice(0, 4), h)}`);
    const s = Math.round(Math.min((q.w - (cols - 1) * 70) / cols, h / lay - 110, tall ? (n === 1 ? 560 : 410) : 250)), gap = 70;
    const shown = rows.slice(0, n), fs = Math.min(n === 1 && tall ? 60 : T.label, ...shown.map((y) => (s + (n === 1 ? 200 : 0)) / (Math.max(4, y.text.length) * 0.66))), short = (t: string) => !!t && [...t].length <= 4, ps = Math.min(T.note + 4, ...shown.filter((y) => !short(y.value)).map((y) => (s - 40) / (Math.max(1, y.value.length) * 0.58))); const one = shown.map((y) => {
      const g = `${id}-c${y.i}`, tilt = [-5, 5, 4, -4][y.i], col = tagOf(y.mark); fly(`#${g}`, y.t, tilt, y.i % 2 ? 220 : -220);
      if (y.text) js.push(...K.pop(`#${g}-g`, n3(y.t + mild(0.2)), true));
      return `<div class="card" id="${g}" style="width:${s}px;height:${s}px;${short(y.value) && y.text ? `padding-top:${Math.round(fs * 0.7)}px;` : ""}${grid && n === 3 ? ["", "margin-top:90px", ""][y.i] : !grid && tall && n === 2 && y.i ? "margin-top:130px" : ""}">${y.text ? `<div class="tag" id="${g}-g" style="top:${-Math.round(fs * 0.95)}px;font-size:${Math.round(fs)}px;background:${col.bg};color:${col.fg}">${esc(y.text)}</div>` : ""}${live(g, y.icon, Math.round(s * (short(y.value) ? 0.32 : y.value ? 0.56 : 0.68)), y.t)}${short(y.value) ? `<p style="font-size:${Math.round(Math.min(s * 0.42, (s - 60) / ([...y.value].length * 0.66)))}px;font-weight:800;line-height:1;color:var(--${y.mark === "good" || y.mark === "bad" ? y.mark : "ct"});margin-top:${Math.round(s * 0.04)}px">${esc(y.value)}</p>` : y.value ? `<p style="font-size:${Math.round(ps)}px;color:var(--cm);margin-top:${Math.round(s * 0.05)}px">${esc(y.value)}</p>` : ""}${y.mark === "bad" && !WRONG.includes(y.icon!) ? cross(`${g}-x`, y.t + 0.5) : ""}</div>`;
    }).join("");
    return done(`${headline()}<div style="display:flex;flex-wrap:wrap;justify-content:center;align-items:flex-start;gap:${grid ? 90 : 0}px ${gap}px;padding-top:50px;width:${q.w}px">${one}</div>`);
  }
  if (x.kind === "flow") {
    const n = Math.min(4, rows.length), down = tall && (n > 2 || (!!l.motion && n > 1)), s = down ? Math.min(n > 2 ? 230 : 330, (q.h - (x.title ? 240 : 0)) / n - 80) : Math.min(tall ? 390 : 210, (q.w - (n - 1) * 80) / n), ps = Math.min(T.label + (down ? (n > 2 ? 8 : 26) : 0), ...rows.slice(0, n).map((y) => (down ? 460 : (s - 30) * (/\s/.test(y.text) ? 1.7 : 1)) / (Math.max(4, y.text.length) * 0.58)));
    return done(`${headline()}<div style="display:flex;flex-direction:${down ? "column" : "row"};align-items:center;gap:0">${rows.slice(0, n).map((y) => {
      const g = `${id}-f${y.i}`; fly(`#${g}`, y.t, 0, down ? 0 : -60); let arrow = "";
      if (y.i) { js.push(`tl.fromTo("#${g}-a",{strokeDashoffset:1,opacity:0},{strokeDashoffset:0,opacity:1,duration:.22,ease:"power2.out"},${n3(Math.max(0, y.t - 0.12))});`); arrow = K.link(g, down, f, b); }
      const key = y.mark === "key" ? `${K.ring(f.box !== W ? f.box : K.id === "toy" ? AMBER : b.accent || mix(b.main, NIGHT, 0.55), 10)};` : "";
      const aside = (i: number) => (down && K.step ? K.step(i, n) : 0), dx = aside(y.i);
      if (dx && arrow) arrow = `<div style="position:relative;display:flex;left:${n3((dx + aside(y.i - 1)) / 2)}px">${arrow}</div>`;
      return `${arrow}<div class="card" id="${g}" style="${dx ? `left:${n3(dx)}px;` : ""}${down ? `flex-direction:row;gap:36px;width:${Math.min(q.w, 760)}px;height:${s}px;justify-content:flex-start;padding:0 48px` : `width:${s}px;height:${s}px;gap:14px;padding:0 12px`};${key}">${live(g, y.icon, Math.round(s * (down ? 0.66 : 0.48)), y.t)}<p style="font-size:${Math.round(ps)}px;text-align:${down ? "left" : "center"}">${esc(y.text)}</p></div>`;
    }).join("")}</div>`);
  }
  /** What happens on a screen stands on the screen of a phone or in a browser window. Only where the scene has the whole height. */
  const screen = (html: string, low = false) => {
    if (!K.screen || !tall) return html; const phone = K.screen === "phone", headH = titled.length ? titled.length * size(longest(titled), q.w, T.head) * 1.1 + 60 + (example ? 90 : 0) : 0, h = Math.round(Math.min(phone ? 880 : 760, q.h - headH - (K.caption === "pill" ? 140 : 100))), w = phone ? 640 : Math.min(q.w, 900), zoom = phone ? 0.86 : 0.84, dark = NIGHT, soft = mix(b.main, W, 0.93), who = b.name.trim() || "You", /* whose chat it is depends on the story, so the screen names nobody */ head_ = x.kind === "chat" ? "Messages" : who, site = b.website.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/.*$/, "") || who;
    js.push(...K.ways[0](`#${id}-dv`, 0.02, 0, way % 2 ? 1 : -1), `tl.set("#${id}-dt3",{transformPerspective:2200},0);`, `tl.fromTo("#${id}-dt3",{rotationY:${way % 2 ? 9 : -9},rotationX:3},{rotationY:${way % 2 ? -4 : 4},rotationX:0,duration:${n3(len)},ease:"power1.out"},0);`); hits.push({ t: 0.02, kind: "pop" });
    const bar = phone ? `<div style="display:flex;align-items:center;gap:18px;padding:64px 30px 20px;background:${b.main};color:${on(b.main)}"><i style="flex:none;width:58px;height:58px;border-radius:50%;background:${on(b.main)};color:${contrast(b.main, on(b.main)) > 3 ? b.main : dark};display:flex;align-items:center;justify-content:center;font-style:normal;font-weight:800;font-size:30px">${x.kind === "chat" ? `<svg width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"><path d="M4 6h24v16H14l-6 6v-6H4z"/></svg>` : esc([...who][0].toUpperCase())}</i><b style="font-size:${Math.min(34, 760 / Math.max(8, head_.length))}px;font-weight:700;white-space:nowrap">${esc(head_)}</b></div><div style="position:absolute;left:50%;top:16px;width:170px;height:34px;margin-left:-85px;border-radius:20px;background:${dark}"></div>` : `<div style="display:flex;align-items:center;gap:14px;padding:22px 28px;background:${mix(b.main, W, 0.88)}">${[0, 1, 2].map((k) => `<i style="width:20px;height:20px;border-radius:50%;background:${k ? mix(b.main, W, 0.62) : b.main}"></i>`).join("")}<span style="flex:1;margin-left:14px;padding:9px 24px 11px;border-radius:30px;background:#fff;color:#5A6275;font-size:28px;font-weight:500;text-align:left;white-space:nowrap;overflow:hidden">${esc(site)}</span></div>`;
    return `<div id="${id}-dv"><div id="${id}-dt3" class="scr" style="position:relative;width:${w}px;${phone ? `height:${h}px` : `min-height:${Math.min(h, 480)}px;max-height:${h}px`};box-sizing:border-box;border:${phone ? 14 : 0}px solid ${dark};border-radius:${phone ? 84 : Math.max(16, Math.min(K.rad, 34))}px;overflow:hidden;background:${soft};box-shadow:0 0 0 ${phone ? 3 : 2}px ${f.dark ? "rgba(255,255,255,.22)" : "rgba(8,12,30,.1)"},0 60px 110px -40px rgba(8,12,30,${f.dark ? 0.85 : 0.5});display:flex;flex-direction:column;text-align:left">${bar}<div style="flex:1;min-height:0;display:flex;flex-direction:column;justify-content:${low ? "flex-end" : "flex-start"};padding:${phone ? 40 : 44}px ${phone ? 34 : 48}px;zoom:${zoom}">${html}</div></div></div>`;
  };
  if (K.screen && tall) more_ = `.scr{color:${NIGHT}}.scr .row,.scr .bub{background:#fff;border:0;box-shadow:0 10px 26px -16px rgba(8,12,30,.45);--ct:${NIGHT};--cm:#5A6275;--bad:#4B5468;--good:${b.main};color:var(--ct)}.scr .bub.me{background:${b.main};--ct:${on(b.main)};color:${on(b.main)}}.scr .row{box-sizing:border-box}.scr .row,.scr .bub{flex:none}`;
  if (x.kind === "search") {
    const [first, ...rest] = rows, typed = Math.max(0.5, Math.min(1.2, first.text.length * 0.04)), fs = Math.min(50, 640 / (first.text.length * 0.54)); fly(`#${id}-s`, 0.05, 0);
    js.push(`tl.fromTo("#${id}-q",{clipPath:"inset(-10% 100% -10% 0%)"},{clipPath:"inset(-10% 0% -10% 0%)",duration:${n3(typed)},ease:"steps(${Math.min(40, first.text.length)})"},${n3(first.t + 0.2)});`); hits.push({ t: n3(first.t + 0.2), kind: "pen" });
    return done(`${headline()}${screen(`<div class="row find" id="${id}-s" style="padding:32px 42px;font-size:${n3(fs)}px;margin-bottom:34px">${pic("search", 62)}<span><span id="${id}-q" style="display:inline-block;white-space:nowrap">${esc(first.text)}</span></span></div>${rest.map((y) => {
      const g = `${id}-r${y.i}`, k = y.mark === "key" || y.mark === "good"; fly(`#${g}`, n3(Math.max(y.t, first.t + typed + 0.1 + y.i * 0.08)), 0);
      return `<div class="row" id="${g}" style="padding:30px 38px;font-size:${T.label}px;margin-bottom:22px;${k ? K.ring(y.mark === "good" ? good : K.id === "toy" ? b.main : tagOf("key").bg, 7) : ""}"><span>${esc(y.text)}</span>${y.value ? `<b style="font-size:${T.note + 4}px;color:var(--${y.mark === "bad" || y.mark === "good" ? y.mark : "cm"})">${esc(y.value)}</b>` : ""}</div>`;
    }).join("")}`)}`);
  }
  if (x.kind === "keep") {
    // The part worth saving: the whole note at once, so one screenshot has everything.
    const list = x.rows.slice(0, 5), fs = tall ? Math.min(64, (q.h - 330) / list.length / 2.75) : 34, turnFor = Math.max(0.5, (len - 0.9) / list.length); const save = K.id === "toy" ? { bg: AMBER, fg: NIGHT } : tagOf("key"), hi = K.id === "toy" ? b.main : save.bg; fly(`#${id}-n`, 0.02, -1.2); js.push(...(K.id === "toy" ? [`tl.fromTo("#${id}-tg",{scale:0,rotation:-20},{scale:1,rotation:4,duration:.3,ease:"back.out(2)"},.5);`] : K.pop(`#${id}-tg`, 0.5)));
    return done(`<div class="card note" id="${id}-n" style="width:${q.w}px;align-items:stretch;padding:${tall ? "70px 50px 46px" : "26px 30px"}"><div class="tag" id="${id}-tg" style="left:auto;right:36px;top:-34px;font-size:${T.note + 6}px;background:${save.bg};color:${save.fg}">Save this</div><div class="say" style="font-size:${size(longest(titled), q.w - 120, T.head * 0.86)}px;margin-bottom:${tall ? 36 : 12}px">${titled.map((r) => `<div>${big(r)}</div>`).join("")}</div>${list.map((y, i) => { const t = n3(0.18 + i * 0.12), g = `${id}-k${i}`; const on_ = n3(0.8 + i * turnFor), off = n3(Math.min(len, on_ + turnFor)); js.push(`tl.fromTo("#${g}",{x:-60,opacity:0},{x:0,opacity:1,duration:.2,ease:"power3.out"},${t});`, `tl.to("#${g}-h",{opacity:1,duration:.12},${on_});`, `tl.fromTo("#${g}-m",{scale:1},{scale:1.35,duration:.16,repeat:1,yoyo:true,immediateRender:false},${on_});`); if (i < list.length - 1) js.push(`tl.to("#${g}-h",{opacity:0,duration:.12},${off});`); if (on_ < len - 0.2) hits.push({ t: on_, kind: "tick" }); hits.push({ t, kind: "tick" });
      return `<div id="${g}" style="position:relative;display:flex;align-items:center;gap:30px;padding:${tall ? 26 : 8}px 10px;border-top:2px solid color-mix(in srgb,currentColor 14%,transparent);text-align:left;font-size:${n3(fs)}px;font-weight:600;line-height:1.18"><b id="${g}-h" style="position:absolute;inset:0 -22px;border-radius:${Math.min(18, K.rad)}px;background:color-mix(in srgb,${hi} 16%,transparent);opacity:0"></b><i id="${g}-m" style="position:relative;display:flex;flex:none">${pic(y.mark === "bad" ? "no" : has(y.icon) ? y.icon : "yes", Math.round(fs * 1.35))}</i><span style="position:relative">${esc(y.text)}${y.value ? `<span style="display:block;font-size:${n3(fs * 0.7)}px;font-weight:500;color:var(--cm)">${esc(y.value)}</span>` : ""}</span></div>`; }).join("")}</div>`);
  }
  if (x.kind === "list") {
    const fs = tall ? 52 : Math.min(38, (q.h / rows.length) * 0.4), pad = tall ? 30 : 12;
    return done(`${headline()}${screen(rows.map((y) => {
      const g = `${id}-r${y.i}`, m = y.mark === "good" ? "yes" : y.mark === "bad" ? "no" : has(y.icon) ? y.icon : ""; js.push(...K.row(`#${g}`, y.t, y.i)); hits.push({ t: y.t, kind: y.mark === "bad" ? "thud" : "tick" });
      if (m) js.push(...(K.id === "toy" ? [`tl.fromTo("#${g}-m",{scale:0,rotation:-40},{scale:1,rotation:0,duration:.26,ease:"back.out(2.4)"},${n3(y.t + 0.16)});`] : K.pop(`#${g}-m`, n3(y.t + mild(0.16)))));
      return `<div class="row" id="${g}" style="padding:${pad}px 36px;font-size:${n3(fs)}px;margin-bottom:${tall ? 24 : 10}px;${y.mark === "key" ? `background:${f.box};color:${f.onBox}` : ""}">${m ? `<i id="${g}-m" style="display:flex">${pic(m, Math.round(fs * 1.3))}</i>` : ""}<span>${esc(y.text)}</span>${y.value ? `<b>${esc(y.value)}</b>` : ""}</div>`;
    }).join(""))}`);
  }
  if (x.kind === "compare") {
    const side = tall ? Math.min(K.cards === "pile" ? 384 : 420, (q.w - 60) / 2) : Math.min(230, q.h - 70);
    const pair = rows.slice(0, 2), fs = Math.min(T.label, ...pair.map((y) => (side + 10) / (Math.max(4, y.text.length) * 0.66))), ps = Math.min(T.label, ...pair.map((y) => (side * 1.6) / (Math.max(4, y.value.length) * 0.58)));
    return done(`${headline()}<div style="display:flex;gap:60px;align-items:flex-start;padding-top:40px">${rows.slice(0, 2).map((y) => {
      const g = `${id}-c${y.i}`, m = y.mark === "none" ? (rows[1 - y.i]?.mark === "bad" ? "good" : "bad") : y.mark === "key" ? "good" : y.mark; fly(`#${g}`, y.t, y.i ? 4 : -4, y.i ? 220 : -220); if (y.text) js.push(...K.pop(`#${g}-g`, n3(y.t + mild(0.2)), true));
      return `<div class="card" id="${g}" style="width:${side}px;height:${Math.round(side * (y.value && tall ? 1.3 : 1))}px;gap:22px;${K.ring(tagOf(m).bg, 8)}"><div class="tag" id="${g}-g" style="top:${-Math.round(fs)}px;font-size:${Math.round(fs)}px;background:${tagOf(m).bg};color:${tagOf(m).fg}">${esc(y.text)}</div>${live(g, has(y.icon) ? y.icon : m === "good" ? "yes" : "no", Math.round(side * 0.52), y.t)}${y.value ? `<p style="font-size:${Math.round(ps)}px;padding:0 24px;color:var(--${m});font-weight:700">${esc(y.value)}</p>` : ""}</div>`;
    }).join("")}</div>`);
  }
  if (x.kind === "chat") return done(`${headline()}${screen(rows.map((y) => {
    const g = `${id}-r${y.i}`, me = y.value === "me"; js.push(...(K.id === "toy" ? [`tl.fromTo("#${g}",{y:70,scale:.6,opacity:0,transformOrigin:"${me ? "100%" : "0%"} 100%"},{y:0,scale:1,opacity:1,duration:.32,ease:"back.out(1.7)"},${y.t});`] : K.row(`#${g}`, y.t, me ? 1 : 0))); hits.push({ t: y.t, kind: "pop" });
    // Three dots type until the message is there.
    const from = n3(y.i ? rows[y.i - 1].t + 0.4 : 0), wait = y.t - from, dots = wait > 0.5 && y.i ? `<div id="${g}-d" class="bub${me ? " me" : ""}" style="position:absolute;${me ? "right" : "left"}:0;top:0;display:flex;gap:14px;padding:${tall ? 34 : 18}px 38px;opacity:0">${[0, 1, 2].map((k) => { js.push(`tl.fromTo("#${g}-d${k}",{y:0},{y:-14,duration:.2,repeat:${Math.max(1, Math.floor((wait - k * 0.09) / 0.2) - 1)},yoyo:true,ease:"sine.inOut"},${n3(from + k * 0.09)});`); return `<i id="${g}-d${k}" style="width:20px;height:20px;border-radius:${K.id === "parts" ? 0 : "50%"};background:var(--cm)"></i>`; }).join("")}</div>` : "";
    if (dots) js.push(`tl.fromTo("#${g}-d",{opacity:0,scale:.5},{opacity:1,scale:1,duration:.18,ease:"back.out(2)"},${from});`, `tl.set("#${g}-d",{opacity:0},${y.t});`);
    return `<div style="position:relative;align-self:${me ? "flex-end" : "flex-start"};max-width:84%">${dots}<div id="${g}" class="bub${me ? " me" : ""}" style="font-size:${tall ? (rows.length < 2 ? Math.min(96, size(y.text, 800, 96) < 60 ? 60 : size(y.text, 800, 96)) : l.motion && rows.length < 3 ? 64 : 50) : 32}px;padding:${tall ? (rows.length < 2 ? "46px 58px" : "30px 40px") : "16px 26px"};margin-bottom:${tall ? 26 : 12}px">${esc(y.text)}</div></div>`;
  }).join(""), true)}`);
  // count: one number that rolls up to its value
  // It stops rolling when it is said, and then stays for more than a second.
  const y = { ...rows[0], t: n3(Math.max(0, Math.min(rows[0].t - 0.3, len - 1.6))) }, s = size(y.value, q.w - 130, (tall ? 300 : 130) / Math.max(1, up * 0.85)), lb = inBox(y.mark), ink = y.mark === "bad" ? (K.id === "toy" ? (f.dark ? "#FF6B63" : RED) : [bad, mix(bad, W, 0.35), mix(bad, W, 0.6)].find((c) => contrast(c, f.bg) >= 3) ?? f.ink) : K.under ? tagOf("key").bg : f.ink; for (let t = 0.1; t < y.t - 0.2; t += 0.28) hits.push({ t: n3(t), kind: "tick" }); hits.push({ t: n3(y.t + 0.36), kind: "thud" });
  const flat = tall ? "" : "display:flex;align-items:center;gap:34px";
  const digits = [...y.value].map((ch, k) => { if (!/\d/.test(ch)) return `<span style="margin:0${ch === "₹" ? " .05em 0 0" : ""}">${esc(ch)}</span>`; const turns = Math.floor(y.t / 0.28); if (turns > 0) js.push(`tl.fromTo("#${id}-n${k}",{yPercent:${-(k * 17) % 60}},{yPercent:-90,duration:.28,repeat:${turns - 1},ease:"none"},0);`); js.push(`tl.fromTo("#${id}-n${k}",{yPercent:0},{yPercent:${-10 * Number(ch)},duration:${n3(0.34 + k * 0.05)},ease:"back.out(1.4)"${turns > 0 ? ",immediateRender:false" : ""}},${y.t});`); return `<span class="roll"><i id="${id}-n${k}">${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((v) => `<s>${v}</s>`).join("")}</i></span>`; }).join("");
  if (has(y.icon) && tall) fly(`#${id}-i`, 0.25, -5);
  js.push(`tl.fromTo("#${id}-u",{scale:.7,opacity:${y.t > 0.4 ? 0.45 : 0}},{scale:${tall ? 1.1 : 1},opacity:1,duration:${K.shake ? 0.26 : 0.6},ease:"${K.shake ? "back.out(2.4)" : "power2.out"}"},${n3(Math.min(y.t + 0.2, len - 0.3))});`, ...(K.id === "toy" ? [`tl.fromTo("#${id}-lb",{scale:0},{scale:1,duration:.22,ease:"back.out(2.2)"},${n3(Math.min(y.t + 0.4, len - 0.25))});`] : K.pop(`#${id}-lb`, n3(Math.min(y.t + 0.4, len - 0.25))))); jolt(y.t + 0.36, y.mark === "bad" ? 24 : 12);
  return done(`${headline()}${has(y.icon) && tall ? `<div class="card" id="${id}-i" style="width:240px;height:240px;margin-bottom:44px">${live(`${id}-i`, y.icon, 160, 0.25)}</div>` : ""}<div id="${id}-u" style="${flat}"><div class="say" style="display:flex;justify-content:center;font-size:${s}px;color:${ink}">${digits}</div><div class="say b" id="${id}-lb" style="display:inline-block;margin-top:14px;background:${lb.bg};color:${lb.fg};font-size:${size(y.text, tall ? q.w - 60 : q.w - 330, tall ? 56 : 44)}px;font-weight:${K.type.quiet}">${esc(y.text)}</div></div>`, `.roll{height:1.08em;overflow:hidden;margin:0!important}\n.roll i{display:block;font-style:normal}\n.roll s{display:block;height:1.08em;text-decoration:none}`);
}
const big = (t: string) => esc(t).replace(/₹(?=\d)/g, '<span style="margin:0 .05em 0 0">₹</span>'), WRONG = ["question", "leave", "miss", "missed", "no", "warning", "bin", "down", "flat"];
/** Words that say no. */
const NO = /(^|[^\p{L}])(not|no|never|don['’]?t|stop|without|instead|nahi|nahin|nahī|mat|bina)(?![\p{L}])|नहीं|मत |बिना/iu;
const n4 = (v: number) => Math.round(v * 1e4) / 1e4;
const bare = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}\p{M}₹%]/gu, ""), has = (n?: string) => !!n && (Object.hasOwn(ICONS, n) || !!ownOf(n)), longest = (a: string[]) => a.reduce((x, y) => (y.length > x.length ? y : x), "");
/** The same number of lines as wrap, but of even length, so no word is left alone on a line. */
export function even(t: string, max: number) { const n = wrap(t, max).length; let m = Math.max(...t.split(/\s+/).map((w) => w.length)); while (m < max && wrap(t, m).length > n) m++; return wrap(t, m); }
export function wrap(t: string, max: number) { const out: string[] = []; for (const w of t.split(/\s+/).filter(Boolean)) if (out.length && (out.at(-1) + " " + w).length <= max) out[out.length - 1] += " " + w; else out.push(w); return out; }

/** The first frame: a white line, then the strong words in a box. Complete from the start, because it is also the cover. */
export function studioHook(l: Look, b: Brand, f: Floor, text: string, icons: string[], length: number, full: boolean, face = "", top = ""): Part {
  const K = skinOf(l), wide = K.type.wide, more = 0.62 / wide > 1.3 ? 1.2 : 1, red = K.tag("bad", f, b), t = calm(text.trim()), js: string[] = [], cut = /^(.{4,40}?[,:.?!])\s+(.{3,})$/.exec(t), w = t.split(/\s+/), k = Math.max(1, Math.ceil(w.length / 2)), a = cut ? cut[1] : w.slice(0, w.length - k).join(" "), z = cut ? cut[2] : w.slice(w.length - k).join(" "), img = full && face.startsWith("<img");
  const up = even(a, Math.round((full ? 16 : 24) * more)), down = even(z, Math.round((full ? 13 : 18) * more)), broad = l.motion ? 1.2 : 1, fs = (r: string[], width: number, most: number) => Math.round(Math.max(40, Math.min(most, (width * broad) / (Math.max(4, longest(r).length) * wide * 1.06)))), big = K.type.big;
  // Paper, cloth and wood carry the words of an opening over a filmed person. Fine letters stand free.
  const plain = K.tag("none", K.floors(b).night, b), key = full ? { bg: f.box, fg: f.onBox } : K.id === "toy" ? { bg: b.main, fg: on(b.main) } : K.tag("key", K.floors(b).light, b), gold = K.under ? K.tag("key", full ? f : K.floors(b).night, b).bg : "";
  const s1 = fs(up, full ? 740 : 780, (full ? 80 : 50) * big), s2 = fs(down, full ? 760 : 800, Math.min((full ? 170 : 92) * big, img ? (K.id === "toy" ? 440 : 330) / down.length : 999)), rows = [...up.map((r) => ({ r, s: s1, strong: false, bg: full || gold ? "" : plain.bg, fg: full ? f.ink : gold ? W : plain.fg })), ...down.map((r) => ({ r, s: s2, strong: true, bg: gold ? "" : key.bg, fg: gold || key.fg }))].filter((x) => x.r);
  rows.forEach((_, i) => js.push(...K.first(`#hook-l${i}`, n3(i * 0.05))));
  if (face && full && !img) js.push(`tl.fromTo("#hook-fc",{rotation:-3,y:0},{rotation:2,y:-18,duration:.5,repeat:${Math.max(1, Math.floor(length / 0.5) - 1)},yoyo:true,ease:"sine.inOut"},0);`);
  const pics = full && !face ? icons.filter(has).slice(0, 2) : [], beat = n3(Math.min(length * 0.45, 1.1));
  // The first frame is whole, for the cover, and moves from the very first moment.
  pics.forEach((x, i) => { js.push(...(K.id === "toy" ? [`tl.fromTo("#hook-i${i}",{rotation:${i ? 9 : -9},y:0},{rotation:${i ? -4 : 4},y:-26,duration:.42,repeat:${Math.max(1, Math.floor(length / 0.42) - 1)},yoyo:true,ease:"sine.inOut"},0);`] : K.idle(`#hook-i${i}`, -0.6, length, i ? 7 : -7))); alive(js, `#hook-i${i}-m`, x, 0, length); });
  const rain = pics.length && K.id === "toy" ? Array.from({ length: 9 }, (_, i) => { const z = 70 + ((i * 37) % 80), x = (i * 397) % 1000, y = ((i * 613) % 1900) - 100; js.push(`tl.fromTo("#hook-r${i}",{y:0,rotation:${(i * 71) % 90}},{y:${n3(length * (240 + ((i * 53) % 260)))},rotation:${((i * 71) % 90) + (i % 2 ? 160 : -160)},duration:${n3(length)},ease:"none"},0);`); return `<div id="hook-r${i}" style="position:absolute;left:${x}px;top:${y}px;opacity:${z > 110 ? 0.95 : 0.55};filter:blur(${z > 110 ? 0 : 3}px)">${icon(pics[0], b, z, K)}</div>`; }).join("") : "";
  if (full && !K.shake) js.push(`tl.fromTo("#hook-in",{scale:1},{scale:1.07,duration:${n3(length)},ease:"none"},0);`);
  else if (full) js.push(`tl.fromTo("#hook-in",{scale:1},{scale:1.05,duration:${beat},ease:"none"},0);`, `tl.fromTo("#hook-in",{scale:1.05},{scale:1.13,duration:.12,ease:"power4.out",immediateRender:false},${beat});`, `tl.fromTo("#hook-in",{x:${n3(-16 * K.shake)}},{x:${n3(16 * K.shake)},duration:.04,repeat:5,yoyo:true,immediateRender:false},${beat});`, `tl.set("#hook-in",{x:0},${n3(beat + 0.25)});`, `tl.fromTo("#hook-in",{scale:1.13},{scale:1.17,duration:${n3(Math.max(0.1, length - beat - 0.12))},ease:"none",immediateRender:false},${n3(beat + 0.12)});`);
  // On the beat a line goes through what nobody needs, or the strong words turn red when the hook is about a loss.
  const strike = full && K.strike?.(b), struck = !!strike && /(do not|don['’]?t) (need|want)|\bstop\b|nahi(n)? chahiye|नहीं चाहिए/i.test(t);
  if (struck) rows.forEach((x, i) => { if (x.strong) js.push(`tl.fromTo("#hook-s${i}",{scaleX:0,transformOrigin:"0% 50%"},{scaleX:1,duration:.26,ease:"power3.inOut"},${beat});`); });
  else if (!strike && full && /\b(no|not|never|stop|wrong|waste|losing|lost|zero|nahi|nahin|band)\b|नहीं/i.test(z)) rows.forEach((x, i) => { if (x.strong) js.push(`tl.to("#hook-l${i}",{${x.bg ? `backgroundColor:"${red.bg}",color:"${red.fg}"` : `color:"${red.bg}"`},duration:${K.shake ? 0.08 : 0.5}},${beat});`); });
  if (!full) js.push(`tl.fromTo("#hook-in",{scale:1},{scale:1.06,duration:${n3(Math.max(0.1, length - 0.2))},ease:"none"},0);`, `tl.to("#hook-in",{y:-70,opacity:0,filter:"blur(12px)",duration:.18,ease:"power3.in"},${n3(length - 0.2)});`);
  // On light paper the brand colour rises behind the words on the beat, so the first seconds already have a change.
  const sheet = full && !img && !struck && l.motion?.tone === "light" && length - beat > 0.9 && contrast(b.main, f.bg) > 1.6;
  if (sheet) { js.push(`tl.fromTo("#hook-bg",{y:1590},{y:0,duration:.5,ease:"power4.inOut"},${beat});`); rows.forEach((x, i) => { if (!x.bg) js.push(`tl.fromTo("#hook-l${i}",{color:"${x.fg}"},{color:"${on(b.main)}",duration:.2,immediateRender:false},${n3(beat + 0.2)});`); }); pics.forEach((_, i) => js.push(`tl.fromTo("#hook-i${i}-m",{scale:1},{scale:1.22,duration:.3,ease:"back.out(2)",immediateRender:false},${n3(beat + 0.3 + i * 0.12)});`)); }
  const mean = full && K.solid && !face ? pics[0] ?? meant(t) : "", hookH = Math.round(Math.min(560, 1090 - rows.reduce((h, x) => h + x.s * 1.2, 0))), obj = mean && hookH >= 280 ? (js.push(solid("hook-big", mean, K.solid!(f, b), -1, length)), `<div id="hook-big" style="position:relative;width:900px;height:${hookH}px;margin-top:40px;display:flex;align-items:center;justify-content:center">${icon(mean, b, Math.round(hookH * 0.6), K)}</div>`) : "";
  const words = `<div>${rows.map((x, i) => `<div style="margin:${x.strong && i && !rows[i - 1].strong ? ".16em" : ".06em"} 0 .06em;font-size:${x.s}px;line-height:0"><div class="say${x.bg ? " b" : ""}" id="hook-l${i}" style="${struck ? "position:relative;" : ""}display:inline-block;font-weight:${x.strong ? (K.slant ? 400 : K.type.strong) : K.type.quiet};${x.strong && K.quote ? `font-family:'Quote','Hindi',serif;letter-spacing:-.045em;word-spacing:.06em;font-style:italic;` : x.strong && K.slant ? "font-style:italic;" : ""}color:${struck ? f.ink : x.fg};${x.bg && !struck ? `background:${x.bg}` : full ? "" : "text-shadow:0 3px 22px rgba(0,0,0,.75)"}">${esc(x.r)}${struck && x.strong ? `<div id="hook-s${i}" style="position:absolute;left:-3%;right:-3%;top:52%;height:.09em;background:${strike}"></div>` : ""}</div></div>`).join("")}${gold && !K.strip ? `<div style="width:220px;height:3px;margin:26px auto 0;background:${gold}"></div>` : ""}</div>`;
  const room = 1250 - 60 - rows.reduce((h, x) => h + x.s * (x.bg ? 1.42 : 1.14), 0) - (rows[0]?.strong ? 0 : s2 * 0.16), fit = K.id === "toy" ? 1 : Math.max(0.6, Math.min(1, room / 720)), held = (html: string) => (fit > 0.98 ? html : `<div style="width:${n3(760 * fit)}px;height:${n3(720 * fit)}px"><div style="width:760px;height:720px;display:flex;align-items:flex-start;justify-content:${K.left ? "flex-start" : "center"};transform:scale(${n3(fit)});transform-origin:0 0">${html}</div></div>`);
  const pictured = img ? `<div style="flex:none;margin-${K.low ? "top" : "bottom"}:${K.low ? 60 : 34}px">${held(K.face(face, b, f, js, length))}</div>` : face && full ? `<div id="hook-fc" style="width:480px;height:540px;flex:none;margin-bottom:56px;border-radius:${K.rad * 1.6}px;overflow:hidden;background:#FFE1DC;box-shadow:0 34px 60px -22px rgba(3,8,30,.5);padding-top:14px">${face}</div>` : pics.length && !obj ? `<div style="display:flex;gap:70px;margin-bottom:80px">${pics.map((x, i) => `<div class="card" id="hook-i${i}" style="width:320px;height:320px"><div id="hook-i${i}-m" style="display:flex">${icon(x, b, 215, K)}</div></div>`).join("")}</div>` : "";
  return { css: `${studioCss(l, f, b)}\n.hk{position:absolute;left:${full && K.frame === "side" ? 116 : 80}px;width:${full && K.frame === "side" ? 884 : 920}px;top:${full ? 280 : 230}px;${full ? `height:${K.stand === "bottom" ? 1070 : 1160}px;` : ""}display:flex;flex-direction:column;align-items:${K.left && full ? "flex-start" : "center"};justify-content:${full ? (K.stand === "bottom" ? "flex-end" : K.stand === "top" && !K.quote ? "flex-start" : "center") : "flex-start"};color:${f.ink};text-align:${K.left && full ? "left" : "center"}}`,
    html: `${rain}${sheet ? `<div id="hook-bg" style="position:absolute;left:0;right:0;top:330px;bottom:0;background:${b.main}"></div>` : ""}${topLogo(K, top)}<div class="hk" id="hook-in">${K.low && img ? words + pictured : pictured + words + obj}</div>`, js, hits: [{ t: 0.02, kind: "whoosh" }, ...(full && (K.shake || sheet) ? [{ t: beat, kind: "thud" as const }] : [])] };
}
/** The closing card: dark, the logo, and one button. */
export function studioEnd(l: Look, b: Brand, ask: string, logo: string, name: string, site: string): Part {
  const K = skinOf(l), e = K.end, f = K.floors(b)[e.floor], js: string[] = [], deco = K.id === "toy" ? "" : K.deco({ f, b, id: "end", n: 1, len: 2.2, js }), s = Math.round(Math.max(38, Math.min(62, 760 / (Math.max(8, ask.length) * 0.56)))), two = ask.length * 0.56 * s > 800, fit = l.motion ? Math.min(1.7, 0.76 / K.type.wide, two ? 1 : 860 / (ask.length * K.type.wide * 1.08 * s + 1.7 * s)) : 0;
  return { css: `${studioCss(l, f, b)}\n#end-all{position:absolute;inset:0;overflow:hidden}\n.in{position:absolute;inset:0 90px 260px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:58px;text-align:center}\n.in img{display:block;max-width:720px;max-height:190px}\n.in p{margin:0;font-size:40px;font-weight:600}\n.btn{font-size:${s}px;font-weight:800;line-height:1.2;padding:.5em .85em .58em;${two ? "" : "white-space:nowrap"}}\n${e.css(f, b)}${fit ? `\n.in{zoom:${fit.toFixed(2)}}` : ""}`,
    html: `<div id="end-all">${deco}<div class="in"><div id="end-ft">${logo || `<strong style="font-size:92px;font-family:${K.type.css.replace(/"/g, "'")},'Hindi',sans-serif">${esc(name)}</strong>`}</div><div class="btn" id="end-ask">${e.ask(esc(ask.replace(/[.\s]+$/, "")))}</div>${site ? `<p id="end-s">${esc(site)}</p>` : ""}</div></div>`,
    js: [...js, ...e.js.filter((x) => !x.includes("repeat:") || x.includes("#end-cu")), ...(site ? [`tl.fromTo("#end-s",{opacity:0,y:20},{opacity:1,y:0,duration:.25},.6);`] : [])], hits: [{ t: 0.05, kind: "whoosh" }, { t: 0.4, kind: "pop" }] };
}
/** What lies on a filmed scene with 3D characters: its title as a small box at the top, and words that nobody says. */
export function studioFilmed(l: Look, b: Brand, id: string, x: Scene, lines: Said[], start: number, len: number): Part {
  const K = skinOf(l), toy = K.id === "toy", day = K.floors(b).light, heard = lines.map((y) => y.text).join(" "), js: string[] = [], hits: Hit[] = [], frame = K.edge(b, id, js, len), said = new Set(heard.toLowerCase().match(/[\p{L}\p{N}\p{M}']+/gu) ?? []), ex = /^example\b[:\s-]*/i.test(x.title), head = calm(x.title.replace(/^example\b[:\s-]*/i, ""), heard), rows = head ? even(head, 22) : [];
  if (rows[0]) rows[0] = rows[0][0].toUpperCase() + rows[0].slice(1);
  const fs = rows.length ? Math.round(Math.min(74 * (toy ? 1 : K.type.big), 800 / (Math.max(6, longest(rows).length) * K.type.wide))) : 0, small = K.tag("none", day, b), note = (y: { bad: boolean }) => (toy ? { bg: y.bad ? RED : b.main, fg: on(y.bad ? RED : b.main) } : K.tag(y.bad ? "bad" : "key", day, b));
  if (rows.length) { js.push(...(toy ? [`tl.fromTo("#${id}-tt",{y:-60,opacity:0,scale:.9},{y:0,opacity:1,scale:1,duration:.24,ease:"back.out(1.6)"},.06);`] : K.pop(`#${id}-tt`, 0.06))); hits.push({ t: 0.06, kind: "pop" }); }
  // Words that are heard are in the captions already, so only what the voice does not say stands here.
  const more = x.rows.flatMap((y, i) => { const w: string[] = y.text.toLowerCase().match(/[\p{L}\p{N}\p{M}']+/gu) ?? []; return w.length && w.filter((k) => said.has(k)).length / w.length < 0.5 ? [{ t: i ? Math.min(len - 0.7, moment(lines, y.line, start) ?? 0) : 0.3, text: calm(y.text, heard), bad: y.mark === "bad" }] : []; }).filter((y) => y.t >= 0);
  more.forEach((y, i) => { js.push(...(toy ? [`tl.fromTo("#${id}-n${i}",{scale:.5,opacity:0},{scale:1,opacity:1,duration:.24,ease:"back.out(1.7)"},${n3(y.t)});`] : K.pop(`#${id}-n${i}`, n3(y.t)))); if (more[i + 1]) js.push(`tl.set("#${id}-n${i}",{opacity:0},${n3(Math.max(y.t + 0.3, more[i + 1].t))});`); hits.push({ t: n3(y.t), kind: "tick" }); });
  return { css: `${studioCss(l, day, b)}\n.tt{position:absolute;left:60px;right:60px;top:200px;text-align:center}\n.nn{position:absolute;left:60px;right:60px;bottom:560px;text-align:center}${toy ? "" : `\n.tt .hd{font-family:${K.type.css},"Hindi",sans-serif;font-weight:${K.type.strong};letter-spacing:${K.type.space}}`}`,
    html: `${frame}${rows.length ? `<div class="tt" id="${id}-tt">${ex ? `<div><span class="tb" style="font-size:34px;font-weight:600;margin-bottom:12px;background:${small.bg};color:${small.fg}">Example</span></div>` : ""}<div class="tb hd" style="font-size:${fs}px">${rows.map((r) => `<div>${big(r)}</div>`).join("")}</div></div>` : ""}${more.map((y, i) => `<div class="nn" id="${id}-n${i}"><span class="tb" style="font-size:54px;background:${note(y).bg};color:${note(y).fg}">${big(y.text)}</span></div>`).join("")}`, js, hits };
}
/** Captions on the material of the world. How they come in is capIn. */
/** Room at both sides of the words, in parts of the letter size, where captions stand on a strip. */
const PAD: Record<string, number> = { toy: 1.2, motion: 1.2, fold: 1.6, stitch: 1.6, parts: 1.6, wood: 1.32, grown: 1.72, clay: 1.9, studio: 1.56 };
/** Captions never have feet on their letters. Titles and cards may. */
const capFont = (k: Skin, b: Brand) => (k.id === "parts" ? k.text! : b.font ? "Brand" : k.id === "vinyl" ? "Archivo Black" : k.text === "EB Garamond" ? "Montserrat" : k.text ?? "Brand");
const capPx = (l: Look, b: Brand) => capSize(l, capFont(skinOf(l), b) === "Brand" ? capOf(b.font) : 0.7);
/** Does this caption fit on one line? */
export const capFits = (l: Look, b: Brand) => { const k = skinOf(l), px = capPx(l, b), room = SAFE - ((PAD[k.id] ?? 0.4) + (k.caption ? 1.3 : 0)) * px, font = capFont(k, b); return (t: string) => wideOf(l.upper ? t.toUpperCase() : t, px, font) <= room; };
export const studioCaptions = (l: Look, b: Brand) => { const k = skinOf(l), f = capFont(k, b); return `#root{font-family:${f === "Brand" ? "" : `"${f}",`}"Brand","Hindi",sans-serif}\n${k.caps(l, b)}\n.g{font-size:${capPx(l, b)}px}`; };
