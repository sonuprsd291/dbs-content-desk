// Pictures, carousels and stories in several styles. The topic decides the style, the brand decides the colours, letters, paper and corners, and a person is only drawn when the words are about that person.
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { z } from "zod";
import { castOfBrand, type Cast, type Member } from "./cast.ts";
import { all } from "./db.ts";
import { bigNumber, contrast, darkOf, mix, type Brand } from "./design.ts";
import { ICON_NAMES } from "./icons.ts";
import { ff, inkOn, kit } from "./media.ts";
import { FACES } from "./people.ts";
import { esc } from "./scenes.ts";
import { icon } from "./studio.ts";
import { BROWSER, ROOT_FONT, findBrowser } from "./toolpath.ts";

/** rows: it cannot be drawn without its own short texts. The others need only the words of the slide, so changing to them is free. */
export const POSTERS: Record<string, { name: string; rows: number; when: string; own?: true; texts?: true }> = {
  cut: { name: "Paper cut-out", rows: 0, when: "one object cut from paper that stands for the point. art names it. For a problem or an idea that one thing can show" },
  people: { name: "Character", rows: 0, when: "one person. who \"brand\" is the owner of this business and says the words in a bubble: for an opinion, advice or the ask. who \"customer\" is a customer and the words tell what happens to this customer. Never for anybody else, and never as decoration" },
  words: { name: "Big words", rows: 0, when: "only words, very large. For one short, sharp line of at most 7 words" },
  compare: { name: "Side by side", rows: 2, when: "two things next to each other. rows: exactly 2, first the weak one with mark bad, then the better one with mark good. text: its name in at most 4 words. value: 2 or 3 parts of it, each at most 3 words, with ; between them" },
  chat: { name: "Chat", rows: 0, texts: true, when: "a short chat between a customer and the business. rows: 1 to 3 messages of at most 8 words, mark key for the business, none for the customer" },
  bill: { name: "Bill", rows: 2, when: "a paper bill. rows: 3 to 5 lines, text: what it is, value: one or two words. For what something really costs. Amounts only when they were given" },
  steps: { name: "Steps", rows: 2, when: "steps from top to bottom. rows: 3 to 5, text at most 4 words, each with an icon. mark key for the one step the slide is about" },
  // These two show a real photo of the business. A clip always fills the slide.
  photo: { name: "Full photo", rows: 0, when: "", own: true }, print: { name: "Photo on paper", rows: 0, when: "", own: true },
  icons: { name: "Icons", rows: 0, when: "1 to 3 large icons on cards, without small texts. art is the first, arts the others" },
  note: { name: "Note", rows: 0, when: "the headline stands on a sheet of paper, with one small drawing (art)" },
  slips: { name: "Paper strips", rows: 2, when: "a list on strips of cut paper. rows: 3 to 5, text at most 6 words, each with an icon" },
  says: { name: "Character with a list", rows: 2, when: "a character next to a short list. rows: 3 or 4, text at most 5 words" },
  lines: { name: "Big lines", rows: 2, when: "a list in large letters. rows: 3 to 5, text at most 5 words" },
  check: { name: "Checklist", rows: 2, when: "a list to save. rows: 3 to 5, text at most 6 words, each with an icon" },
};
/** What the whole post is made of. One post keeps to one of these on every slide; the slides differ in their elements. */
export const LOOKS: Record<string, { name: string; line: string; of: string[]; when: string; how: string; full?: number }> = {
  cut: { name: "Paper cut-out", line: "Objects cut from paper", of: ["cut", "slips"], when: "a problem, an idea or a story that objects can show", how: "Every slide is a small scene of paper objects. art is the main object and arts holds 1 or 2 more that belong to the same scene, for example a phone with a clock and money. The scene changes from slide to slide: something is added, lost or turned. Never the same objects twice in a row." },
  people: { name: "3D character", line: "Your characters act it out", of: ["people", "says"], when: "the words tell what happens to one person, or somebody gives advice", how: "Your characters are on every slide. who: customer when the words are about the customer, brand when the owner says them, both when the two meet. The face changes with the story." },
  words: { name: "Big words", line: "Only strong, large letters", of: ["words", "lines"], when: "short, sharp lines or an opinion", how: "Every slide is only its words, so each must be strong and at most 7 words long." },
  chat: { name: "Chat", line: "A talk, message by message", of: ["chat"], when: "what customers ask or what to answer them", how: "The whole post is one chat that goes on from slide to slide. The headline is short, the messages carry the story." },
  cards: { name: "Cards and icons", line: "Icons, steps, side by side", of: ["icons", "steps", "compare", "check"], when: "steps, a comparison or an explanation", how: "Every slide uses cards. Most slides are icons with 1 to 3 icons that belong together. At most 3 slides are steps, compare or check.", full: 3 },
  note: { name: "Paper notes", line: "Notes, bills and lists", of: ["note", "bill", "check"], when: "costs, a list to save, a reminder or a confession", how: "Every slide is a sheet of paper. Most are a note with a small drawing. At most 3 are a bill or a check.", full: 3 },
  photo: { name: "Your photos", line: "From your own folder", of: ["photo", "print", "lines"], when: "", how: "Every slide shows a real photo of this business. see is filled for every slide, and each asks for another picture. style is words everywhere." },
};
/** Slides whose small texts are the point. They come along into every look. */
const LIST = ["check", "steps", "bill", "compare", "slips", "says", "lines"], LIST_IN: Record<string, string> = { cut: "slips", people: "says", words: "lines", photo: "lines", cards: "check", note: "check", chat: "chat" };
export const isList = (p: Piece) => LIST.includes(p.style) && p.rows.length >= 2;
/** Drawings that say more than one icon. */
const SCENES = ["leak"] as const, ART = [...ICON_NAMES, ...SCENES] as [string, ...string[]];
export type PRow = { text: string; value: string; mark: "none" | "good" | "bad" | "key"; icon: string };
/** gap: room for a sticker of Instagram. see: what a real photo here would show, to find one in the folder of the business. */
export type Piece = { style: string; sub: string; art: string; arts: string[]; who: string; face: string; gap: boolean; see: string; rows: PRow[] };
const e = <T extends string>(...v: T[]) => z.enum(v as unknown as [T, ...T[]]);
export const PieceOut = z.object({ style: z.enum(Object.keys(POSTERS).filter((k) => !POSTERS[k].own) as [string, ...string[]]), sub: z.string(), art: z.enum(ART), arts: z.array(z.enum(ICON_NAMES)), who: e("none", "brand", "customer", "both"), face: z.enum(FACES), gap: z.boolean(), see: z.string(), rows: z.array(z.object({ text: z.string(), value: z.string(), mark: e("none", "good", "bad", "key"), icon: z.enum(ICON_NAMES) })) });
/** For Claude: how to choose. One look for the whole post; the last ones are named, so posts next to each other differ. */
export const posterText = (type: string, before: string[], people: boolean, folk = "", look = "", own = false) => { const can = Object.entries(LOOKS).filter(([k]) => (k !== "photo" || k === look) && (people || k !== "people")), on = can.filter(([k]) => !look || k === look); return `look: what the whole post is made of. ${look ? `The person chose ${look}.` : "Choose one."} Every slide keeps to it. Two looks are never mixed in one post.
${on.map(([k, x]) => `- ${k}: ${look ? "" : `for ${x.when}. `}${x.how}`).join("\n")}${look ? "" : before.length ? `\nThe last posts were made of ${before.join(", ")}. Take another one when it fits as well.` : ""}
design: one entry for each slide, in the same order. The words in slides are the headline and are not repeated in design.
style: only one that belongs to the look.
${on.map(([k, x]) => x.of.filter((y) => !POSTERS[y].own).map((y) => `- ${y} (${k}): ${POSTERS[y].when}.`).join("\n")).filter(Boolean).join("\n")}
sub: one supporting line, at most 14 words, or empty. art and arts: the objects of the slide, for cut, icons and note; else "bulb" and empty. "leak" is a bucket with coins that loses them through holes, and on each next slide with it one more hole is closed; it stands alone. who and face: only for people, otherwise "none" and "calm".${people && (!look || look === "people") ? folk : ""} gap: true only on a story frame that gets a sticker. see: ${own ? "this business has its own photos and clips. For every slide, what a real photo that shows the point would have in it (its product, its place, its hands at work)" : "when a real photo or clip of this business would show the point (its product, its place, its hands at work), what is in it"} in 2 to 6 plain English words; else empty. rows: empty where the style does not name them. Unused text stays empty and an unused icon is "bulb".
${type === "carousel" ? "A carousel is one piece: one idea runs through it. The last slide is the ask." : type === "story" ? "The frames belong together." : "The point is clear without the caption."}`; };

const s = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
export const NO: Piece = { style: "words", sub: "", art: "bulb", who: "none", face: "calm", gap: false, see: "", rows: [], arts: [] };
const TWO = new Set(["bad", "good"]);
/** Whatever comes in, only what can be drawn comes out: one piece for each slide. */
export function fixPieces(x: unknown, slides: string[], people = true): Piece[] {
  const list = Array.isArray(x) ? x : [];
  return slides.map((_, i) => {
    const o = list[i] ?? {}, rows: PRow[] = (Array.isArray(o.rows) ? o.rows : []).map((r: any) => ({ text: s(r?.text, 160), value: s(r?.value, 90), mark: ["good", "bad", "key"].includes(r?.mark) ? r.mark : "none", icon: ICON_NAMES.includes(r?.icon) ? r.icon : "bulb" })).filter((r: PRow) => r.text).slice(0, 5);
    const k = Object.hasOwn(POSTERS, String(o.style)) ? String(o.style) : "words", who = ["brand", "customer", "both"].includes(o.who) ? o.who : "none", art = ART.includes(o.art) ? o.art : "bulb";
    const p: Piece = { style: k, sub: s(o.sub, 200), art, arts: [...new Set((Array.isArray(o.arts) ? o.arts : []).map(String))].filter((a) => a !== art && (ICON_NAMES as string[]).includes(a as string)).slice(0, 2) as string[], who, face: (FACES as readonly string[]).includes(o.face) ? o.face : "calm", gap: !!o.gap, see: s(o.see, 120), rows };
    if (rows.length < POSTERS[k].rows) p.style = "cut"; // its own texts are missing
    if (p.style === "compare" && rows.length > 2) p.style = "check"; // two sides only; a longer list keeps all its lines
    if (p.style === "compare") p.rows = rows.slice(0, 2).map((r, j) => ({ ...r, mark: TWO.has(r.mark) ? r.mark : j ? "good" : "bad" }));
    if (p.style === "says" && !people) p.style = "lines"; if (p.style === "says" && who === "none") p.who = "brand"; if (p.style === "people") { if (!people) p.style = "words"; else if (who === "none") p.who = "brand"; }
    return p;
  });
}
export const piecesOf = (post: any): Piece[] => { let x: any = []; try { x = JSON.parse(post.design || "[]"); } catch {} return x.map((p: any) => ({ ...NO, ...p })); }; // a design from an older version lacks what came later
/** Every word that stands on a slide besides its headline. */
export const pieceWords = (x: Piece[]) => x.flatMap((p) => [p.sub, ...(POSTERS[p.style]?.rows || POSTERS[p.style]?.texts ? p.rows.flatMap((r) => [r.text, r.value]) : [])]).filter(Boolean);

/** The object for a line, when Claude did not choose one. */
const THINGS: [RegExp, string][] = [[/\b(call|calls|calling|phone|ring)\b|कॉल|फ़ोन/i, "ring"], [/\b(message|whatsapp|reply|chat|dm)\b|मैसेज/i, "chat"], [/\b(form|details)\b/i, "form"], [/₹|\b(price|cost|costs|money|rupees|budget|cheap|expensive|paisa|daam)\b|कीमत|पैसा/i, "money"], [/\b(day|date|week|month|when|kab)\b/i, "calendar"], [/\b(time|hour|minute|late|fast|wait)\b|समय/i, "clock"], [/\b(ad|ads|advert)\b/i, "megaphone"], [/\b(shop|store|dukaan)\b|दुकान/i, "shop"], [/\b(home|house|ghar)\b|घर/i, "home"], [/\b(customer|customers|people|client|clients)\b|ग्राहक/i, "customer"], [/\b(google|search|find)\b/i, "search"], [/\b(website|site|online)\b/i, "web"], [/\b(review|reviews|rating)\b/i, "review"], [/\b(laptop|computer)\b/i, "laptop"], [/\b(safe|trust|warranty|guarantee)\b|भरोसा/i, "shield"], [/\b(gift|offer|diwali|rakhi)\b/i, "gift"], [/\b(photo|camera)\b/i, "camera"], [/\b(deliver|delivery|truck)\b/i, "truck"], [/\b(buy|cart|order)\b/i, "cart"], [/\b(love|care)\b/i, "heart"], [/\?/, "question"]];
export const thingFor = (t: string) => THINGS.find(([r]) => r.test(t))?.[1] ?? "";
/** Without Claude: from the words alone. n is the number of the post, so posts next to each other differ. */
export function plainPieces(slides: string[], n: number, _people: boolean): Piece[] {
  const arts = slides.map(thingFor), look = arts.filter(Boolean).length * 2 >= slides.length ? ["cut", "cards", "note"][n % 3] : "words";
  return inLook(slides.map((_, i) => ({ ...NO, art: arts[i] || "bulb" })), slides, look, false);
}
/** Puts every slide into one look with the words it has. Small texts that this look cannot show are kept for later. */
export function inLook(list: Piece[], slides: string[], look: string, people = true): Piece[] {
  const L = LOOKS[look]; if (!L || (look === "people" && !people)) throw new Error("Choose another style for this post.");
  return fixPieces(slides.map((t, i) => {
    const p = list[i] ?? NO, last = slides.length > 1 && i === slides.length - 1, art = p.art === "bulb" || (p.art === "leak" && look !== "cut") ? thingFor(t) || "bulb" : p.art;
    let style = L.of.includes(p.style) ? p.style : isList(p) ? LIST_IN[look] : look === "photo" ? "print" : L.of[0]; if (POSTERS[style].rows && p.rows.length < POSTERS[style].rows) style = L.of[0];
    return { ...p, style, art, who: look !== "people" ? "none" : p.who === "none" ? (last || i % 2 ? "brand" : "customer") : p.who };
  }), slides, people);
}
/** After a change of the words: a slide that no longer fits, such as a bill with one line left, gets another form of the same look. */
export function keepLook(list: Piece[], slides: string[], look: string, people = true): Piece[] {
  const L = LOOKS[look]; if (!L || (look === "people" && !people) || list.every((p) => L.of.includes(p.style) || POSTERS[p.style].own)) return list;
  const all = inLook(list, slides, look, people); return list.map((p, i) => (L.of.includes(p.style) || POSTERS[p.style].own ? p : all[i]));
}
/** The look a design has, or nothing when an older post mixes several. */
export const lookOf = (x: Piece[]) => { const fit = Object.entries(LOOKS).filter(([, l]) => x.length && x.every((p) => l.of.includes(p.style))); return fit[0]?.[0] ?? ""; };
export const lastLooks = (pid: number, not: number) => [...new Set(all("SELECT look FROM posts WHERE profile_id=? AND id!=? AND look!='' ORDER BY id DESC LIMIT 2", pid, not).map((x: any) => LOOKS[x.look]?.name).filter(Boolean))] as string[];

// ---------- the dress of a brand ----------
const pickOf = <T>(l: readonly T[], n: number): T => l[((n % l.length) + l.length) % l.length];
/** What every picture of one brand shares, and the next brand does not. */
export const dressOf = (n: number) => { const k = n - 1; return { ground: pickOf(["grid", "dots", "plain", "stripes", "frame"], k), round: pickOf([28, 6, 52, 16], k), mark: pickOf(["box", "line", "pen"], k), tilt: pickOf([2, 0, -2, 3], k), edge: pickOf(["rough", "clean", "wavy"], k), tape: pickOf([true, false], k), side: pickOf(["left", "center", "left"], k), foot: pickOf([false, false, true, false], k) }; };
type Ground = "main" | "dark" | "pale" | "paper";
/** The ground of each slide. A light and a strong one take turns, and it starts somewhere else for every post. */
export function groundFor(b: Brand, i: number, n: number, seed: number): Ground {
  if (n === 1) return b.look === "clean" ? pickOf(["paper", "pale"] as const, seed) : pickOf(["pale", "main", "paper", "dark"] as const, seed);
  if (i === 0) return b.look === "clean" ? "pale" : seed % 2 ? "main" : "pale"; if (i === n - 1) return b.look === "clean" ? "paper" : seed % 2 ? "paper" : "main";
  return i === n - 2 && n > 3 ? "dark" : i % 2 ? "paper" : "pale";
}
const sat = (b: Brand) => b.main || "#1F2937";
function inks(b: Brand, g: Ground) {
  const m = sat(b), dark = darkOf(b), bg = g === "main" ? m : g === "dark" ? dark : mix(m, "#FFFFFF", g === "pale" ? 0.85 : 0.945), night = contrast(dark, "#FFFFFF") >= 9 ? dark : mix(dark, "#05070F", 0.6), fg = g === "main" ? inkOn(m) : g === "dark" ? inkOn(dark) : night;
  // The strong paper on this ground: the brand colour, or white and night where that would not be seen.
  const strong = g === "main" ? (fg === "#FFFFFF" ? "#FFFFFF" : night) : contrast(m, bg) >= 1.9 ? m : night;
  return { bg, fg, dark: fg === "#FFFFFF", night, strong, on: strong === "#FFFFFF" ? (contrast(m, "#FFFFFF") >= 3 ? m : night) : inkOn(strong), main: m, onMain: inkOn(m), soft: mix(m, "#FFFFFF", 0.78), grey: mix(night, "#FFFFFF", 0.38) };
}
type Inks = ReturnType<typeof inks>;

// ---------- drawing ----------
const file = (f: string) => pathToFileURL(f).href;
const g = (x: string) => `<g filter="url(#cut)">${x}</g>`;
const coin = (x: number, y: number, r = 44, a = 0) => g(`<circle cx="${x}" cy="${y}" r="${r}" fill="#FFB52E"/>`) + g(`<circle cx="${x}" cy="${y}" r="${r * 0.74}" fill="#FFC95E"/>`) + `<text x="${x}" y="${y + r * 0.36}" text-anchor="middle" font-weight="800" font-size="${r}" fill="#8A4B00" transform="rotate(${a} ${x} ${y})">₹</text>`;
/** A bucket that loses its coins. shut: how many of its holes are taped. */
function leak(k: Inks, shut: number) {
  const holes = [[300, 430], [505, 520], [340, 620]], body = k.bg === k.main ? "#FFFFFF" : k.main, rim = mix(k.main, "#FFFFFF", 0.4), deep = k.dark ? mix(k.night, "#FFFFFF", 0.12) : k.night, tape = contrast(body, "#FFFFFF") > 1.6 ? ["#FFFFFF", "#F1F4FE"] : [k.soft, rim];
  return `<svg class="art" viewBox="60 -10 680 960">${g(`<path d="M150 215C160 -30 640 -30 650 215" fill="none" stroke="${k.dark ? "#FFFFFF" : k.night}" stroke-width="26"/>`)}${g(`<ellipse cx="400" cy="225" rx="290" ry="66" fill="${deep}"/>`)}${coin(290, 190, 52, -12)}${coin(400, 168, 56, 8)}${coin(515, 192, 52, 16)}${g(`<path d="M110 225C200 312 600 312 690 225L620 760C540 800 260 800 180 760Z" fill="${body}"/>`)}${g(`<path d="M104 222C200 316 600 316 696 222L692 268C600 362 200 362 108 268Z" fill="${rim}"/>`)}${holes.map(([x, y], i) => i < shut
    ? [38, -38].map((r, j) => g(`<g transform="rotate(${r} ${x} ${y})"><rect x="${x - 82}" y="${y - 28}" width="164" height="56" fill="${tape[j]}"/></g>`)).join("")
    : g(`<path d="M${x - 46} ${y - 8}l22-34 26 8 34-10 14 34-8 38-38 12-34-12z" fill="${deep}"/>`) + coin(x + [-34, 46, -10][i], y + [120, 130, 190][i], 40, i * 20 - 20) + coin(x + [-60, 70, 20][i], y + [250, 245, 290][i], 36, 14)).join("")}</svg>`;
}
/** Any object, cut from paper: it lies on a cut sheet, with small scraps around it. */
function object(b: Brand, k: Inks, name: string, n: number, more: string[] = []) {
  const sheet = k.dark ? "#FFFFFF" : k.bg === k.main ? "#FFFFFF" : mix(k.main, "#FFFFFF", 0.62), scrap = k.dark ? mix(k.main, "#FFFFFF", 0.7) : k.strong;
  const shape = [`<circle cx="400" cy="400" r="330"/>`, `<path d="M96 160l604-52 26 566-572 56z"/>`, `<path d="M400 50C640 40 760 220 730 420S600 760 390 745 40 600 66 380 190 60 400 50z"/>`, `<path d="M400 40l330 190v340L400 760 70 570V230z"/>`][n % 4];
  const bits = [[70, 90, -24], [730, 120, 28], [52, 690, 18], [752, 668, -20]].map(([x, y, r]) => g(`<g transform="rotate(${r} ${x} ${y})"><rect x="${x - 48}" y="${y - 14}" width="96" height="28" fill="${scrap}"/></g>`)).join("");
  const put = (a: string, x: number, y: number, w: number, r = 0) => `<g filter="url(#cut)"><g transform="rotate(${r} ${x + w / 2} ${y + w / 2})"><svg x="${x}" y="${y}" width="${w}" height="${w}" viewBox="0 0 100 100" style="overflow:visible">${icon(a, { ...b, main: sat(b) }, 100).replace(/^[\s\S]*?<svg[^>]*>|<\/svg>[\s\S]*$/g, "")}</svg></g></g>`;
  if (!more.length) return `<svg class="art" viewBox="0 0 800 800"><g fill="${sheet}">${g(shape)}</g>${bits}${put(name, 185, 185, 430)}</svg>`;
  // Several objects make a scene. Each lies on its own cut sheet, and the scene is laid out differently from slide to slide.
  const card = (x: number, y: number, w: number, r: number, f: string) => g(`<path d="M${x} ${y + 14}l${w - 10} -14 l10 ${w - 8} -${w - 14} 12z" fill="${f}" transform="rotate(${r} ${x + w / 2} ${y + w / 2})"/>`), pale = k.dark || k.bg === k.main ? mix(k.main, "#FFFFFF", 0.82) : "#FFFFFF";
  const lay = more.length === 1 ? [[[20, 60, 520, -4], [590, 330, 360, 6]], [[430, 40, 520, 4], [30, 320, 360, -7]], [[30, 230, 440, -5], [520, 40, 440, 5]]][n % 3] : [[[225, 20, 510, -3], [0, 420, 330, -9], [650, 400, 330, 8]], [[10, 120, 520, -4], [600, 10, 340, 7], [590, 400, 340, -5]], [[430, 130, 520, 4], [30, 10, 340, -7], [40, 400, 340, 5]]][n % 3];
  return `<svg class="art" viewBox="-20 -20 1000 800">${[name, ...more].map((a, i) => { const [x, y, w, r] = lay[i]; return card(x, y, w, r, i ? pale : sheet) + put(a, x + w * 0.13, y + w * 0.13, w * 0.74, r); }).join("")}${g(`<g transform="rotate(${n % 2 ? 24 : -20} ${n % 2 ? 60 : 900} 700)"><rect x="${n % 2 ? 12 : 852}" y="690" width="96" height="28" fill="${scrap}"/></g>`)}</svg>`;
}
const torn = (t: string, bg: string, fg: string, r: number) => `<div class="torn" style="transform:rotate(${r}deg);color:${fg}"><i style="background:${bg}"></i><span>${t}</span></div>`;
/** Two short sentences: the second one is the turn, so it stands out. */
export function twoParts(t: string): [string, string] { const m = /^(.{6,}?[.?!।:])\s+(\S.*)$/su.exec(t.trim()); return m && m[2].length <= 34 && !/[.?!।]\s/u.test(m[2]) && !/[“"(]/.test(t) ? [m[1], m[2]] : [t, ""]; }
function logoOf(b: Brand, k: Inks) {
  const pic = k.dark ? b.logoDark ?? b.logo : b.logo; if (!pic) return `<b class="name">${esc(b.name)}</b>`;
  const h = pic.w / pic.h < 2 ? 92 : pic.w / pic.h < 4 ? 66 : 44; return `<img class="logo${pic.solid || (k.dark && !b.logoDark) ? " plate" : ""}" style="max-height:${h}px" src="${file(pic.f)}">`;
}
export type Page = { b: Brand; pid: number; slides: string[]; pieces: Piece[]; label: string; photos: Record<number, string>; clips: Record<number, string>; people: Record<number, string>; /** The second person on a slide. */ pals?: Record<number, string>; tall: boolean; seed: number };
/** One long page with all slides next to each other. Words that do not fit become smaller, slide by slide. */
export function pageOf(x: Page) {
  const { b, pid } = x, d = dressOf(pid), n = x.slides.length, H = x.tall ? 1920 : 1350, shut = x.pieces.map((p, i) => x.pieces.slice(0, i).filter((q) => q.style === "cut" && q.art === "leak").length);
  const one = (t: string, i: number) => {
    const p = x.pieces[i], clip = !!x.clips[i], print = !clip && !!x.photos[i] && (p.style === "print" || (p.style !== "photo" && n > 1)), photo = !print && (clip || !!x.photos[i]), gr: Ground = photo ? "dark" : print ? groundFor(b, i, n, x.seed) : ["bill", "note"].includes(p.style) && i ? "pale" : groundFor(b, i, n, x.seed), k = inks(b, gr), last = n > 1 && i === n - 1, [a, z] = twoParts(t), tilt = d.tilt * (i % 2 ? -0.6 : 1);
    const mark = (w: string) => (d.mark === "box" ? `<span class="box" style="background:${k.strong};color:${k.on}">${w}</span>` : `<span class="${d.mark}" style="--m:${k.strong === k.fg ? k.soft : k.strong}">${w}</span>`);
    const whole = (w: string) => w.split(/(\s+)/).map((y) => (/\p{L}-\p{L}/u.test(y) && y.length <= 14 ? `<span style="white-space:nowrap">${esc(y)}</span>` : esc(y))).join(""); // "follow-up" stays on one line
    const head = (c: string, one_ = false) => `<div class="${c} w">${z && !one_ ? `${whole(a)} ${mark(whole(z))}` : whole(t)}</div>`, sub = p.sub ? `<div class="t w sub">${esc(p.sub)}</div>` : "", cls = t.length <= 46 ? "h" : "m";
    const ic = (name: string, px: number) => `<span class="ic">${icon(name, { ...b, main: sat(b) }, px)}</span>`, tape = d.tape ? `<i class="tape" style="background:${mix(k.main, "#FFFFFF", 0.5)}"></i>` : "";
    const worth = (r: { value?: string }) => (r.value ? ` <em>${esc(r.value.split(";").join(", "))}</em>` : ""); // a price goes along into every style
    let body = "";
    if (photo) body = `<div class="grow"></div>${head(cls)}${sub}`;
    else if (print) body = `${head(cls)}<div class="grow mid"><div class="print" style="transform:rotate(${tilt || -1.5}deg);border-radius:${Math.min(12, d.round)}px"><img src="${file(x.photos[i])}">${tape}</div></div>${sub}`;
    else if (p.style === "words" || POSTERS[p.style].own) { const big = bigNumber(t); body = big ? `<div class="grow mid"><div class="huge w">${esc(big)}</div>${head("m", true)}</div>${sub}` : `<div class="grow mid">${head(t.length <= 40 ? "x" : cls)}</div>${sub}`; }
    else if (p.style === "cut") { const strip = p.sub && p.sub.length <= 30 && !z; body = `${z ? `<div class="${cls} w">${esc(a)}</div>${torn(esc(z), k.strong, k.on, -1.6)}` : `${head(cls)}${strip ? torn(esc(p.sub), k.strong, k.on, -1.6) : ""}`}<div class="grow art-box">${p.art === "leak" ? leak(k, Math.min(3, shut[i])) : object(b, k, p.art, pid + x.seed + i, p.arts)}</div>${strip ? "" : sub}`; }
    else if (p.style === "people") { const says = p.who === "brand", pic = x.people[i], pal = x.pals?.[i], man = pic ? `<img class="man${pal ? " duo" : ""}" src="${file(pic)}">${pal ? `<img class="man duo b" src="${file(pal)}">` : ""}` : ""; body = `${says ? `<div class="bubble ${cls === "h" ? "m" : "m2"}" style="border-radius:${d.round + 14}px"><div class="w">${esc(t)}</div><i></i></div>` : head(cls)}${sub}<div class="grow man-box">${man}</div>`; }
    else if (p.style === "compare") body = `${head("m")}<div class="grow two">${p.rows.map((r, j) => { const up = r.mark === "good", K = up && gr !== "main" ? { bg: k.main, fg: k.onMain } : { bg: "#FFFFFF", fg: k.night }; return `<div class="side" style="background:${K.bg};color:${K.fg};border-radius:${d.round}px">${ic(up ? "yes" : "no", 72)}<div class="m3 w">${esc(r.text)}</div>${r.value.split(";").map((v) => v.trim()).filter(Boolean).slice(0, 4).map((v) => `<div class="f w" style="border-radius:${Math.min(18, d.round)}px;border-color:${up && gr !== "main" ? "transparent" : k.soft};background:#fff;color:${k.night}">${esc(v)}</div>`).join("")}</div>`; }).join("")}</div>${sub}`;
    else if (p.style === "icons") { const all = [p.art === "leak" ? "coin" : p.art, ...p.arts], m = all.length; body = `${head(cls)}<div class="grow mid"><div class="tiles n${m}">${all.map((a, j) => `<div style="border-radius:${d.round + 8}px;${j === 0 && m > 1 ? `background:${mix(k.main, "#FFFFFF", 0.8)}` : ""}">${ic(a, m === 1 ? 420 : m === 2 ? 270 : j ? 210 : 330)}</div>`).join("")}</div></div>${sub}`; }
    else if (p.style === "note") body = `<div class="grow mid"><div class="sheetnote" style="transform:rotate(${tilt || -1.2}deg);color:${k.night};--r:${k.soft}">${tape}<div class="${cls === "h" ? "h2" : "m"} w">${z ? `${whole(a)} <span class="pen" style="--m:${k.soft}">${whole(z)}</span>` : whole(t)}</div><div class="draw">${[p.art === "leak" ? "coin" : p.art, ...p.arts].map((a, j) => ic(a, j ? 170 : 240)).join("")}</div></div></div>${sub}`;
    else if (p.style === "chat") {
      // One chat on a phone that goes on from slide to slide. Without messages the headline is the message.
      const own = !p.rows.length, rows: { text: string; mark: string; value?: string }[] = own ? [{ text: t, mark: i % 2 === 1 || last ? "key" : "none" }] : p.rows, me = `background:${k.main};color:${k.onMain}`;
      body = `${own ? "" : head("m")}<div class="grow phone" style="background:${mix(k.main, "#FFFFFF", 0.92)};border-color:${k.dark ? "#fff" : k.night}"><div class="bar" style="background:${k.night}"><i style="${me}">${esc(b.name.trim().slice(0, 1).toUpperCase())}</i><b>${esc(b.name)}</b></div><div class="talk${rows.length > 2 ? " many" : ""}">${rows.map((r) => `<div class="say w${own ? " big" : ""} ${r.mark === "key" ? "me" : "they"}" style="border-radius:${Math.max(24, d.round + 14)}px;${r.mark === "key" ? me : `background:#fff;color:${k.night}`}">${esc(r.text)}${worth(r)}</div>`).join("")}</div><div class="type"><i></i>${ic("mail", 54)}</div></div>${sub}`;
    }
    else if (p.style === "bill") body = `${head("m")}<div class="grow mid"><div class="bill" style="transform:rotate(${tilt || -1}deg);color:${k.night}">${p.rows.map((r) => `<div class="line" style="border-color:${k.soft}"><span>${esc(r.text)}</span><b style="${r.mark === "bad" ? "color:#C8281E" : ""}">${esc(r.value)}</b></div>`).join("")}</div></div>${sub}`;
    else if (p.style === "slips") body = `${head("m")}<div class="grow slips">${p.rows.map((r, j) => `<div class="slip" style="transform:rotate(${[-1.6, 1.1, -0.7, 1.5, -1][j]}deg) translateX(${j % 2 ? 26 : 0}px);color:${j % 2 && !k.dark ? k.on : k.night}"><i style="background:${j % 2 ? (k.dark ? mix(k.main, "#FFFFFF", 0.78) : k.strong) : "#FFFFFF"}"></i><span>${ic(r.icon === "bulb" ? "checklist" : r.icon, 78)}</span><b class="w">${esc(r.text)}</b>${r.value ? `<em>${esc(r.value.split(";").join(", "))}</em>` : ""}</div>`).join("")}</div>${sub}`;
    else if (p.style === "lines") body = `${head("m")}<div class="grow lines">${p.rows.map((r) => `<div style="border-color:${k.dark ? "#ffffff40" : k.soft}"><b class="w">${esc(r.text)}</b>${r.value ? `<em>${esc(r.value.split(";").join(", "))}</em>` : ""}</div>`).join("")}</div>${sub}`;
    else if (p.style === "says") body = `${head("m")}<div class="grow withman"><ul>${p.rows.map((r) => `<li style="border-radius:${Math.max(20, d.round + 6)}px;color:${k.night}"><b class="w">${esc(r.text)}</b>${r.value ? `<em>${esc(r.value.split(";").join(", "))}</em>` : ""}</li>`).join("")}</ul><div class="man-box">${x.people[i] ? `<img class="man" src="${file(x.people[i])}">` : ""}</div></div>${sub}`;
    else if (p.style === "steps") { const m = p.rows.length, key = p.rows.some((r) => r.mark === "key"); body = `${head("m")}<div class="grow steps">${p.rows.map((r, j) => { const on = r.mark === "key" || !key; return `<div class="step" style="width:${m > 2 ? 100 - j * (d.tilt ? 10 : 0) : 100}%;border-radius:${d.round}px;${on && key ? `background:${k.strong};color:${k.on}` : `background:${k.dark ? "rgba(255,255,255,.13)" : "#fff"};color:${k.dark ? "#fff" : k.night}`}"><span class="tile" style="border-radius:${Math.min(20, d.round)}px">${ic(r.icon, 66)}</span><b class="w">${esc(r.text)}</b>${worth(r)}</div>`; }).join("")}</div>${sub}`; }
    else body = `${head("m")}<div class="grow mid"><div class="card" style="border-radius:${d.round}px;transform:rotate(${tilt / 2}deg);color:${k.night}">${tape}${p.rows.map((r) => `<div class="tick" style="border-color:${k.soft}">${r.icon === "bulb" ? `<i class="bx" style="border-color:${k.main}"></i>` : ic(r.icon, 84)}<b class="w">${esc(r.text)}</b>${worth(r)}</div>`).join("")}</div></div>${sub}`;
    const right = last ? b.website || (b.handle ? `@${b.handle}` : "") : x.label, paper = !photo && (print || ["cut", "slips"].includes(p.style));
    return `<section class="s ${d.ground} ${d.edge} ${d.side}${d.foot && (x.tall || (p.style !== "people" && !photo)) ? " foot" : ""}" style="left:${i * 1080}px;height:${H}px;background-color:${clip ? "transparent" : k.bg};color:${k.fg}">${photo ? `${clip ? "" : `<img class="full" src="${file(x.photos[i])}">`}<i class="shade" style="--d:${k.bg}"></i>` : paper ? `<svg class="sheet"><rect width="100%" height="100%" filter="url(#sheet)"/></svg>` : `<i class="tex"></i>`}<div class="in${x.tall ? " tall" : ""}"><header>${logoOf(b, k)}<span class="n">${esc(right)}</span></header>${body}${p.gap && x.tall ? `<div class="gap"></div>` : ""}</div></section>`;
  };
  const rough = d.edge === "rough" ? [0.022, 13] : d.edge === "wavy" ? [0.009, 20] : [0.03, 4];
  return `<!doctype html><html><meta charset="utf-8"><style>@font-face{font-family:"Brand";src:url("${file(b.font || ROOT_FONT)}");font-weight:200 900}
*{box-sizing:border-box;margin:0}html,body{overflow:hidden}body{width:${n * 1080}px;height:${H}px;position:relative;font:600 40px/1.3 "Brand",sans-serif}svg text{font-family:"Brand",sans-serif}
.s{position:absolute;top:0;width:1080px;overflow:hidden;--k:1}.in{position:absolute;inset:0;padding:60px 72px 64px;display:flex;flex-direction:column}.in.tall{padding:262px 72px 350px}
header{display:flex;justify-content:space-between;align-items:center;gap:40px;height:52px;flex:none;margin-bottom:46px}.logo{max-width:360px;object-fit:contain}.plate{background:#fff;padding:12px 18px;border-radius:14px;max-height:none!important;height:72px}.name{font-size:36px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.n{font-size:30px;white-space:nowrap}
.x,.h,.m,.m2,.m3,.huge{font-weight:800;letter-spacing:-.025em;text-wrap:balance;flex:none}.x{font-size:calc(var(--k)*176px);line-height:.98;letter-spacing:-.04em;text-wrap:pretty}.h{font-size:calc(var(--k)*108px);line-height:1.06}.m{font-size:calc(var(--k)*76px);line-height:1.1}.m2{font-size:calc(var(--k)*60px);line-height:1.15}.m3{font-size:calc(var(--k)*50px);line-height:1.12;margin:18px 0 10px}.huge{font-size:calc(var(--k)*300px);line-height:1;letter-spacing:-.05em;margin-bottom:24px}
.t{font-size:calc(var(--k)*44px);line-height:1.3;text-wrap:balance;flex:none}.sub{margin-top:34px}.bubble+.sub{order:0;margin-top:62px}.w{overflow-wrap:normal}
.center :is(.x,.h,.m,.huge,.t){text-align:center;width:100%}.center .torn{margin-left:auto;margin-right:auto}.foot header{order:9;margin:44px 0 0}
.grow{flex:1 1 0;min-height:0;margin-top:40px}.mid{display:flex;flex-direction:column;justify-content:center;min-height:min-content}.art-box{min-height:${x.tall ? 520 : 470}px;display:flex;justify-content:center}.art{height:100%;width:100%;overflow:visible}
.box{padding:.02em .16em .15em;border-radius:.14em;display:inline-block;margin-top:.18em}span.line{border-bottom:.1em solid var(--m)}span.pen{background:linear-gradient(transparent 62%,var(--m) 62%,var(--m) 92%,transparent 92%)}
.torn{position:relative;width:fit-content;max-width:100%;margin:22px 0 0 -8px;font-size:calc(var(--k)*64px);font-weight:800;line-height:1.12;letter-spacing:-.02em;flex:none}.torn i{position:absolute;inset:0;filter:url(#cut)}.torn span{position:relative;display:block;padding:14px 32px 20px}
.man-box{min-height:${x.tall ? 560 : 520}px;position:relative}.man{position:absolute;top:0;left:50%;transform:translateX(-50%);height:${x.tall ? "100%" : "calc(100% + 260px)"};min-height:${x.tall ? 0 : 860}px;filter:drop-shadow(6px 0 0 #fff) drop-shadow(-6px 0 0 #fff) drop-shadow(0 -6px 0 #fff) drop-shadow(0 6px 0 #fff) drop-shadow(0 20px 22px #0003)}
.duo{left:28%;height:${x.tall ? "88%" : "calc(100% + 170px)"};min-height:${x.tall ? 0 : 720}px}.duo.b{left:73%}
.tiles{display:grid;gap:30px;justify-content:center}.tiles>div{background:#fff;display:grid;place-items:center;padding:56px;box-shadow:0 18px 44px #0002}.tiles.n1>div{padding:90px 150px}.tiles.n2,.tiles.n3{grid-template-columns:1fr 1fr}.tiles.n3>div:first-child{grid-row:span 2}
.sheetnote{background:#fff repeating-linear-gradient(transparent 0 76px,var(--r) 76px 78px);padding:96px 72px 60px;margin:0 20px;position:relative;box-shadow:0 26px 50px #0003}.h2{font-size:calc(var(--k)*96px);font-weight:800;line-height:1.08;letter-spacing:-.025em;text-wrap:balance}.draw{display:flex;align-items:flex-end;justify-content:flex-end;gap:36px;margin-top:70px}.draw .ic{background:#fff;padding:14px}.many{gap:18px;padding-block:20px}.many .say{font-size:calc(var(--k)*44px);padding:22px 34px;max-width:94%}.slip b,.lines b,.withman li b,.say{text-wrap:balance}.say.big{font-size:calc(var(--k)*86px);font-weight:800;line-height:1.08;letter-spacing:-.025em;padding:56px 64px;max-width:92%}
.bubble{background:#fff;color:${inks(b, "paper").night};padding:40px 48px;position:relative;box-shadow:0 18px 44px #0002}.bubble i{position:absolute;bottom:-32px;left:47%;border:34px solid transparent;border-top-color:#fff;border-bottom:0;transform:skewX(-18deg)}
.two{display:grid;grid-template-columns:1fr 1fr;gap:28px;min-height:min-content;align-content:center;align-items:stretch}.side{padding:44px 34px 48px;min-height:560px;box-shadow:0 18px 44px #0002;min-width:0}.f{border:4px solid;padding:26px 24px;margin-top:20px;font-size:calc(var(--k)*40px);line-height:1.2}
.slips,.lines{display:flex;flex-direction:column;justify-content:center;gap:30px;min-height:min-content}.slip{position:relative;display:flex;align-items:center;gap:30px;padding:30px 40px;margin-right:30px;font-size:calc(var(--k)*54px);line-height:1.12}.slip>i{position:absolute;inset:0;filter:url(#cut)}.slip>:not(i){position:relative}.slip>span{background:#fff;border-radius:50%;padding:12px;flex:none}.slip b,.lines b{flex:1;font-weight:800;letter-spacing:-.02em}em{font-style:normal;font-weight:600;opacity:.8}.lines{gap:0}.lines>div{display:flex;gap:30px;align-items:baseline;padding:34px 0;border-top:5px solid;font-size:calc(var(--k)*72px);line-height:1.1}.lines>div:first-child{border:0}
.withman{display:grid;grid-template-columns:1.25fr 1fr;gap:20px;min-height:${x.tall ? 700 : 620}px}.withman ul{list-style:none;padding:0;display:flex;flex-direction:column;justify-content:center;gap:26px;z-index:1}.withman li{background:#fff;padding:30px 36px;font-size:calc(var(--k)*50px);line-height:1.15;box-shadow:0 18px 44px #0002}.withman em{display:block;font-size:.8em}.withman .man{height:auto;min-height:0;width:150%;top:auto;bottom:-140px}
.phone{border:16px solid;border-radius:64px;overflow:hidden;display:flex;flex-direction:column;min-height:640px;margin-inline:30px;box-shadow:0 26px 50px #0003}.bar{display:flex;align-items:center;gap:24px;color:#fff;padding:26px 36px;font-size:38px;font-weight:800;white-space:nowrap}.bar i{width:68px;height:68px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-size:34px}.type{display:flex;align-items:center;gap:24px;padding:22px 30px}.type i{flex:1;height:70px;border-radius:35px;background:#fff}
.talk{flex:1;padding:30px 36px;display:flex;flex-direction:column;justify-content:center;gap:30px;min-height:min-content}.say{max-width:86%;padding:34px 44px;font-size:calc(var(--k)*58px);font-weight:700;line-height:1.3;box-shadow:0 12px 30px #0001}.me{align-self:flex-end;border-bottom-right-radius:6px!important}.they{align-self:flex-start;border-bottom-left-radius:6px!important}
.bill{background:#fff;padding:44px 56px 84px;margin:0 60px;filter:drop-shadow(0 24px 30px #0003);clip-path:polygon(0 0,100% 0,100% calc(100% - 22px),${Array.from({ length: 19 }, (_, j) => `${95 - j * 5}% ${j % 2 ? "calc(100% - 22px)" : "100%"}`).join(",")},0 calc(100% - 22px))}.bill .line{display:flex;justify-content:space-between;gap:30px;padding:34px 0;border-top:4px dashed;font-size:calc(var(--k)*56px);line-height:1.2}.bill .line:first-child{border:0}.bill b{white-space:nowrap}
.steps{display:flex;flex-direction:column;justify-content:center;align-items:center;gap:22px;min-height:min-content}.step em,.tick em{margin-left:auto;white-space:nowrap}.step{display:flex;align-items:center;gap:28px;padding:24px 34px;font-size:calc(var(--k)*46px);line-height:1.15;min-width:0}.tile{background:#fff;padding:10px;flex:none}.ic{display:block;line-height:0;flex:none}
.card{background:#fff;padding:26px 48px;position:relative;box-shadow:0 18px 44px #0002}.tick{display:flex;align-items:center;gap:30px;padding:30px 0;border-top:3px solid;font-size:calc(var(--k)*46px);line-height:1.18}.tape+.tick,.tick:first-child{border:0}.bx{width:60px;height:60px;border:6px solid;border-radius:14px;flex:none}.tape{position:absolute;width:190px;height:50px;top:-26px;left:50%;margin-left:-95px;opacity:.85;transform:rotate(-3deg)}
.full{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.shade{position:absolute;inset:0;background:linear-gradient(color-mix(in srgb,var(--d) 62%,transparent),transparent 26%,transparent 42%,color-mix(in srgb,var(--d) 90%,transparent) 74%,var(--d))}
.print{background:#fff;padding:26px 26px 74px;position:relative;box-shadow:0 26px 50px #0003;height:100%;max-height:820px;width:92%;margin:0 auto}.print img{width:100%;height:100%;object-fit:cover;object-position:50% 35%;display:block}.print .tape{z-index:1}.mid:has(.print){min-height:560px}
.gap{height:300px;flex:none}.tex,.sheet{position:absolute;inset:0;width:100%;height:100%}.sheet{mix-blend-mode:multiply;opacity:.5}.tex{opacity:.055}.grid .tex{background:linear-gradient(currentColor 2px,transparent 2px),linear-gradient(90deg,currentColor 2px,transparent 2px);background-size:90px 90px}.dots .tex{opacity:.13;background:radial-gradient(currentColor 4px,transparent 5px);background-size:54px 54px}.stripes .tex{background:repeating-linear-gradient(-45deg,currentColor 0 14px,transparent 14px 64px)}.frame .tex{opacity:.9;inset:26px;width:auto;height:auto;border:4px solid}.plain .tex{display:none}</style>
<svg width="0" height="0" style="position:absolute"><filter id="cut" x="-45%" y="-45%" width="190%" height="190%"><feTurbulence type="fractalNoise" baseFrequency="${rough[0]}" numOctaves="3" seed="${pid % 90}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${rough[1]}" result="d"/><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="3" seed="8" result="g"/><feDiffuseLighting in="g" surfaceScale="1.1" lighting-color="#fff" result="l"><feDistantLight azimuth="50" elevation="62"/></feDiffuseLighting><feComposite in="l" in2="d" operator="in" result="lt"/><feBlend in="d" in2="lt" mode="multiply" result="p"/><feDropShadow in="p" dx="5" dy="12" stdDeviation="9" flood-color="#0A1020" flood-opacity=".32"/></filter><filter id="sheet"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="4" seed="2"/><feDiffuseLighting surfaceScale="1.3" lighting-color="#fff"><feDistantLight azimuth="45" elevation="60"/></feDiffuseLighting></filter></svg>
${x.slides.map(one).join("")}
<script>document.fonts.ready.then(()=>{for(const s of document.querySelectorAll(".s")){const box=s.querySelector(".in"),w=[...s.querySelectorAll(".w,.torn")],low=()=>{const e={bottom:Math.max(...[...box.children].map(q=>q.getBoundingClientRect().bottom)),width:1},p=box.getBoundingClientRect(),b=parseFloat(getComputedStyle(box).paddingBottom);return e.bottom>p.bottom-b+2&&!e.width==0||w.some(q=>q.scrollWidth>q.clientWidth+2&&getComputedStyle(q).display!="inline")||w.some(q=>q.getBoundingClientRect().right>p.right-40)||[...s.querySelectorAll('.phone')].some(q=>q.scrollHeight>q.clientHeight+2)||[...s.querySelectorAll('.withman ul')].some(q=>{const r=q.parentNode.getBoundingClientRect(),l=[...q.children].map(y=>y.getBoundingClientRect());return Math.max(...l.map(y=>y.bottom))>r.bottom+2||Math.min(...l.map(y=>y.top))<r.top-2})};let k=1;while(k>.3&&low()){k-=.03;s.style.setProperty("--k",k)}for(const q of s.querySelectorAll(".box")){const r=document.createRange();r.selectNodeContents(q);const l=[...r.getClientRects()];if(new Set(l.map(y=>Math.round(y.top))).size>1){q.style.display="block";if(getComputedStyle(q).textAlign=="center")q.style.marginInline="auto";q.style.boxSizing="content-box";q.style.width=Math.ceil(Math.max(...l.map(y=>y.right))-Math.min(...l.map(y=>y.left)))+2+"px"}}s.dataset.k=k.toFixed(2);s.dataset.low=low()}document.title=[...document.querySelectorAll(".s")].map(s=>s.dataset.k+(s.dataset.low=="true"?"!":"")).join(" ")})</script></html>`;
}

const run = promisify(execFile), SECONDS = 10;
/** Draws all slides of a post in one go, with the app's own browser. A slide with a clip becomes a short film with the words over it, without its sound, and gets a still for lists. */
export async function drawPosters(x: Page, outs: string[]) {
  const bin = BROWSER ?? findBrowser(); if (!bin) throw new Error("The browser that draws the pictures is missing. Install Content Desk again.");
  const dir = await mkdtemp(path.join(os.tmpdir(), "poster-")), H = x.tall ? 1920 : 1350;
  try {
    // Photos of a phone can be of a kind or a size the browser does not take, so each one is made ready first.
    const photos: Record<number, string> = {}; for (const [i, f] of Object.entries(x.photos)) if (!x.clips[+i]) { photos[+i] = path.join(dir, `${i}.jpg`); await kit("photo", f, photos[+i]); }
    const html = path.join(dir, "p.html"), png = path.join(dir, "p.png"); await writeFile(html, pageOf({ ...x, photos }));
    await run(bin, ["--headless", "--no-first-run", "--hide-scrollbars", "--disable-gpu", "--use-mock-keychain", "--password-store=basic", "--disable-background-networking", "--allow-file-access-from-files", "--default-background-color=00000000", `--user-data-dir=${path.join(dir, "u")}`, "--virtual-time-budget=4000", "--force-device-scale-factor=1", `--window-size=${x.slides.length * 1080},${H}`, `--screenshot=${png}`, file(html)], { timeout: 120_000 });
    const part = (i: number) => `crop=1080:${H}:${i * 1080}:0`, still = outs.map((o, i) => [o, i] as const).filter(([, i]) => !x.clips[i]);
    if (still.length) await ff("-i", png, ...still.flatMap(([o, i]) => ["-map", "0:v", "-vf", `${part(i)},format=rgb24`, "-frames:v", "1", o]));
    for (const [i, clip] of Object.entries(x.clips)) {
      const o = outs[+i];
      await ff("-t", String(SECONDS), "-i", clip, "-i", png, "-filter_complex", `[0:v]scale=1080:${H}:force_original_aspect_ratio=increase,crop=1080:${H},setsar=1,fps=30[a];[1:v]${part(+i)}[b];[a][b]overlay=format=auto,format=yuv420p[v]`, "-map", "[v]", "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-movflags", "+faststart", o);
      await ff("-i", o, "-frames:v", "1", "-q:v", "3", o.replace(/\.mp4$/, ".jpg"));
    }
  } finally { await rm(dir, { recursive: true, force: true }).catch(() => {}); }
}
/** Who can stand on the slides of this brand: the one who speaks for it, and a customer. */
export const playerFor = (c: Cast | null, who: string): Member | null => (!c || c.off ? null : c.people.find((m) => m.part === (who === "customer" ? "customer" : "brand")) ?? null);
/** Who stands on the slides, so that the words say "she" when a woman is drawn. */
export const folkText = (c: Cast | null) => (["customer", "brand"] as const).map((k) => [k, playerFor(c, k)] as const).filter(([, m]) => m).map(([k, m]) => ` The ${k} drawn there is a ${m!.woman ? "woman: write she and her" : "man: write he and his"} about that person in the whole post.`).join("");
export const hasPeople = (p: any, can: boolean) => can && !!playerFor(castOfBrand({ id: p.id }), "brand");
