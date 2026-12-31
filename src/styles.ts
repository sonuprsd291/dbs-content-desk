// The fourteen editing styles for videos that people film themselves: what they are, which one fits, and the plan of one video in its style.
// Everything here is plain rules, without Claude. The pictures are drawn from the plan by src/styles/film.js.
import { moved, snap } from "./beat.ts";
import { ICONS } from "./icons.ts";
import { contrast, darkOf, mix, readable, type Brand } from "./design.ts";
import type { Hit, Said, Scene } from "./scenes.ts";
import type { Clip, Video, layout } from "./video.ts";

export const STYLES = {
  fast: { t: "Fast cut", line: "A new picture almost every second. Big words that jump.", talk: true },
  straight: { t: "Straight talk", line: "Only you on black. One idea, few words.", talk: true, you: true },
  build: { t: "Build the idea", line: "You stay small. A drawing grows as you explain.", talk: true },
  show: { t: "Show and tell", line: "You say it, then people see it up close.", talk: true, extra: true },
  split: { t: "Split screen", line: "Pictures on top, you below.", talk: true, you: true },
  proof: { t: "Proof story", line: "Papers, pictures and numbers back up every line.", talk: true },
  cinema: { t: "Cinematic", line: "Warm dark colour, slow moves, quiet words.", talk: true },
  diary: { t: "Day diary", line: "Handwritten notes, moving camera, close and friendly.", talk: true },
  beat: { t: "Beat cut", line: "Clips change on the music, slow for the best part.", talk: false },
  before: { t: "Before and after", line: "The change hides inside one quick turn.", talk: false },
  hands: { t: "Hands at work", line: "Only close shots and real sound. No music.", talk: false },
  eyes: { t: "Through your eyes", line: "People see what you see.", talk: false },
  story: { t: "Text story", line: "One calm clip. The words tell the story.", talk: false },
  retro: { t: "Retro film", line: "Old film colour, dust and light.", talk: false },
} as const satisfies Record<string, { t: string; line: string; talk: boolean; you?: true; extra?: true }>;
export type StyleKey = keyof typeof STYLES;
export const isStyle = (k: unknown): k is StyleKey => typeof k === "string" && Object.hasOwn(STYLES, k);
/** Which words of the person each quiet style shows. The others show none, so nothing is asked. */
export const SAYS: Partial<Record<StyleKey, string>> = { beat: "The first line opens the video, the last one closes it.", before: "The words for before, after, and the way there.", eyes: "One thought on each line.", story: "One sentence on each line. This is the whole story.", retro: "One short thought on each line." };

type L = ReturnType<typeof layout>;
const own = (v: Pick<Video, "clips">) => v.clips.find((c) => c.voice), silent = (v: Pick<Video, "clips">) => v.clips.filter((c) => !c.voice && c.ready !== false && (own(v) || !c.lines.length));
export const talks = (v: Pick<Video, "clips">) => v.clips.some((c) => c.voice || c.lines.length);
/** The style that fits, and why, in words for the person. */
export function choose(v: Pick<Video, "clips">, words: string): { key: StyleKey; why: string } {
  const extra = silent(v).length, voice = own(v), said = (voice ? [voice] : v.clips).flatMap((c) => c.lines).map((x) => x.text).join(" "), secs = (voice ? [voice] : v.clips).flatMap((c) => c.lines).reduce((a, x) => a + x.e - x.s, 0);
  if (!talks(v)) {
    if (extra > 1 && /\b(before|after|pehle|baad|makeover|transform\w*|result)\b|पहले|बाद/i.test(words)) return { key: "before", why: "your script shows a change" };
    if (extra === 1) return { key: "story", why: "you added one clip" };
    if (extra < 4 && words.trim().split(/\s+/).length > 12) return { key: "story", why: "you have few clips and a story to tell" };
    return { key: "beat", why: `you added ${extra} clips without speech` };
  }
  const numbers = new Set(said.match(/\d[\d,.]*/g) ?? []).size;
  if (extra >= 4 && secs / extra < 7) return { key: "fast", why: `you added ${extra} extra shots` };
  if (extra) return { key: "show", why: extra === 1 ? "you added an extra shot" : `you added ${extra} extra shots` };
  if (numbers >= 3) return { key: "proof", why: "you say many numbers" };
  if (/\b(how|step|steps|first|second|kaise|tarika|because|why)\b|कैसे|क्यों/i.test(said) || secs > 30 || voice) return { key: "build", why: "you explain something" };
  return { key: "straight", why: "you say one short thing and there are no extra shots" };
}
/** A style that cannot work with these clips, and what to do. */
export function unfit(k: StyleKey, v: Pick<Video, "clips">): string {
  const x = STYLES[k];
  if (x.talk !== talks(v)) return x.talk ? "Nobody talks in your clips. Choose a style for videos without talking." : "Somebody talks in your clips. Choose a style for videos with talking.";
  if (own(v) && "you" in x) return `${x.t} needs you talking to the camera. Your voice was recorded alone.`;
  return "";
}

// ---------- what is worth showing ----------
const STOP = new Set("a an the and or but so if of to in on at by for from with is are was were be been it its this that these those they them their there we you your our my me i he she his her as not no do does did have has had can will would should could just very more most than then when what which who how why also into out up down about all any some one ka ke ki ko se me mein hai hain ho tha the thi aur ya par pe bhi hi to toh kya kyun yeh ye woh wo jo ek nahi nahin mat koi kuch aap hum main tum apna apne apni iska uska kar karo karna raha rahe rahi gaya gaye gayi  youre theyre theyve youve dont doesnt didnt im ive thats lets cant wont isnt arent wasnt should always yourself myself himself herself themselves ourselves often might may must try tries trying some simple good great best nice way ways keep keeps keeping follow follows get gets getting got go goes going gone come comes coming look looks looking know knows noticed take takes taking give gives make makes making made put want wants need needs like likes even still really actually every each other another much many lot lots little big thing things something anything nothing everything here there where while after before again because today now first next last own same back off over under between through around away being having doing using used use called means mean feel start starts started let lets see seen say says said talk talking hai है हैं का के की को से में और या पर भी ही तो क्या यह ये वह जो एक नहीं आप हम मैं".split(" "));
const SIGNS: [RegExp, string][] = [[/^(call|calls|phone|number|mobile|ring)/, "phone"], [/^(whatsapp|message|messages|chat|dm|reply)/, "chat"], [/^(e?mail|letter)/, "mail"], [/^(rupee|rupaye|rupya|paisa|paise|price|cost|fee|budget)|₹/, "rupee"], [/^(money|cash|profit|earn|income|salary)/, "money"], [/^(minute|hour|second|time|late|wait|fast|quick|ghante|samay)/, "clock"], [/^(day|days|week|month|year|date|din|mahin|saal|monday|sunday)/, "calendar"], [/^(shop|store|dukaan|dukan|bakery|market)/, "shop"], [/^(home|house|ghar|room)/, "home"], [/^(factory|plant)/, "factory"], [/^(machine|tool|engine)/, "machine"], [/^(laptop|computer|software|app)/, "laptop"], [/^(website|site|web|page|online)/, "web"], [/^(google|search|find)/, "search"], [/^(ad|ads|advert|instagram|facebook|reel|video)/, "ad"], [/^(customer|client|grahak|buyer)/, "customer"], [/^(people|team|family|friends|log|staff|everyone)/, "people"], [/^(grow|growth|increase|more|sales|badh)/, "up"], [/^(loss|less|drop|fall|kam|lose|lost)/, "down"], [/^(target|goal|aim)/, "target"], [/^(love|heart|like|care|pyaar|health)/, "heart"], [/^(mistake|wrong|never|stop|avoid|galat|danger)/, "no"], [/^(right|correct|yes|sahi|good|done|works?)$/, "yes"], [/^(careful|risk|warning|problem|issue|close$)/, "warning"], [/^(safe|safety|trust|protect|guarantee|quality)/, "shield"], [/^(idea|tip|think|learn|secret|soch)/, "bulb"], [/^(question|why|kyun|ask)/, "question"], [/^(camera|photo|film|shoot)/, "camera"], [/^(gift|free|offer|discount)/, "gift"], [/^(deliver|truck|ship|send)/, "truck"], [/^(box|product|order|pack|parcel)/, "box"], [/^(cart|buy|bought|kharid)/, "cart"], [/^(review|rating|star)/, "review"], [/^(list|check|step|steps|plan)/, "checklist"], [/^(paper|bill|document|report|form)/, "doc"], [/^(place|city|location|address|map|distance|delhi|mumbai)/, "pin"], [/^(key|lock|password)/, "lock"], [/^(fire|hot|spicy|heat|oven|bake)/, "fire"], [/^(see|watch|eye|notice)/, "eye"], [/^(lead|leads|enquir)/, "magnet"], [/^(tell|say|announce|marketing|brand)/, "megaphone"], [/^(waste|bin|throw|garbage)/, "bin"]];
const bare = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}\p{M}₹%]/gu, ""), ends = (t: string) => /[.!?।,;:]["'”’]?$/.test(t), clean = (t: string) => t.replace(/^["'“‘(]+|["'”’).,!?;:।]+$/g, "");
export type Row = { at: number; text: string; value: string; icon: string; mark: string };
const signOf = (words: string[]) => { for (const w of words) { const s = SIGNS.find(([re]) => re.test(bare(w))); if (s) return s[1]; } return ""; };
const upper = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const weak = (t: string) => STOP.has(bare(t));
const keyed = (t: string, key: string) => /\d/.test(t) || (!weak(t) && key.split(/\s+/).some((k) => bare(k) && bare(k) === bare(t)));
/** The one thing of a line that can be shown: its number, or a word that has a sign, or else its longest word. Only words that are said. */
export function noteOf(x: Said, after?: Said): Row | null {
  const w = x.text.split(/\s+/).filter(Boolean); if (!w.length) return null; const own = w.length, at = (i: number) => x.words[Math.min(i, own - 1)] ?? x.s;
  // A number at the end of a line belongs to the word that follows it.
  if (after && !ends(w.at(-1)!)) w.push(...after.text.split(/\s+/).filter(Boolean).slice(0, 2)); const n = w.findIndex((t, i) => i < own && (/^\W*₹?\d/.test(t) || /^₹$/.test(t)));
  if (n >= 0) { let e = n, value = clean(w[n]); if (!ends(w[n]) && w[n + 1] && (/^₹$/.test(w[n]) || /^(lakh|crore|percent|k|%|thousand|hazaar|million)\b/i.test(w[n + 1]))) value += ` ${clean(w[++e])}`; const rest: string[] = []; while (!ends(w[e]) && w[e + 1] && rest.length < 2 && !weak(w[e + 1])) rest.push(clean(w[++e])); if (value.length < 14) return { at: at(n), value, text: upper(rest.join(" ")), icon: signOf([...rest, ...w]), mark: "none" }; }
  const i = w.findIndex((t, k) => k < own && !weak(t) && signOf([t])); if (i >= 0) { const pair = !ends(w[i]) && i + 1 < own && !weak(w[i + 1]) && w[i + 1].length < 12 ? [i, i + 1] : i && !ends(w[i - 1]) && !weak(w[i - 1]) && w[i - 1].length < 12 ? [i - 1, i] : [i]; return { at: at(pair[0]), text: upper(pair.map((k) => clean(w[k])).join(" ")), value: "", icon: signOf([w[i]]), mark: "none" }; }
  const long = [...w.keys()].filter((k) => k < own && !weak(w[k]) && bare(w[k]).length > 4 && !/['’]/.test(w[k])).sort((a, b) => w[b].length - w[a].length)[0]; return long === undefined ? null : { at: at(long), text: "", value: upper(clean(w[long])), icon: "", mark: "none" };
}
/** Lines that are one sentence, in one piece, so that captions never end where only the clip was cut into lines. */
function sentences(said: Said[]): Said[] {
  const out: Said[] = []; for (const x of said) { const y = out.at(-1); if (y && !ends(y.text) && x.s - y.e < 0.35 && y.words.length === y.text.split(/\s+/).filter(Boolean).length) out[out.length - 1] = { ...y, text: `${y.text.trim()} ${x.text.trim()}`, key: `${y.key} ${x.key}`, e: x.e, words: [...y.words, ...x.words] }; else out.push({ ...x, words: [...x.words] }); } return out;
}
export type Word = { t: string; s: number; key: boolean };
export type Group = { s: number; e: number; w: Word[] };
/** The words in small groups: a new one at the end of a sentence, at a cut, and when it gets too long to read at once. */
export function groups(said: Said[], length: number, most: number, wide: number): Group[] {
  const all: Group[] = [];
  for (const x of sentences(said)) {
    const w = x.text.split(/\s+/).filter(Boolean).map((t, i): Word => ({ t, s: x.words[i] ?? x.s, key: keyed(t, x.key) })), first = all.length; let now: Word[] = [];
    const put = () => { if (now.length) all.push({ s: now[0].s, e: x.e, w: now }); now = []; };
    for (const q of w) { if (now.length && (now.length >= most || [...now, q].map((y) => y.t).join(" ").length > wide)) put(); now.push(q); if (/[.!?।]["'”’]?$/.test(q.t) || (now.length > 2 && ends(q.t))) put(); } put();
    const z = all.at(-1), y = all.at(-2); if (z && y && all.length - first > 1 && z.w.length === 1 && [...y.w, ...z.w].map((q) => q.t).join(" ").length <= wide + 6) { y.w.push(...z.w); all.pop(); }
  }
  all.forEach((q, i) => { const n = all[i + 1]; if (n) q.e = n.s - q.w.at(-1)!.s < 1.6 ? n.s : Math.min(n.s, q.w.at(-1)!.s + 1.2); else q.e = length; }); return all.filter((q) => q.e - q.s > 0.03);
}

// ---------- the plan ----------
export type Shot = { n: number; s: number; e: number; frames: number; clip: number; from: number; speed: number; label?: Row | null; still?: string; fast?: boolean; hear?: boolean };
type Board = { s: number; e: number; title: string; kind: string; rows: Row[] };
export type Plan = { style: StyleKey; fps: number; length: number; end: number; hook: string; hookEnd: number; ask: string; short: Group[]; long: Group[]; shots: Shot[]; boards: Board[]; labels: { s: number; e: number; row: Row }[]; flash: { s: number; e: number; row: Row }[]; panels: { s: number; e: number; row: Row }[]; papers: { s: number; e: number; shot?: number; board?: number; words: Word[] }[]; texts: { s: number; e: number; text: string }[]; say: string[]; turn: [number, number]; /** Only for an ad: the offer, and when it stands on screen. */ ad?: { offer: string; s: number; e: number }; /** The beats that this video follows. */ grid?: number[]; main: { n: number; cuts: number[]; usual?: number[] }; hits: Hit[] };
/** The beats of the music under a video of this length. Empty when nothing is to follow. */
export type Beats = (length: number) => number[];
const FPS = 30, f30 = (x: number) => Math.round(x * FPS) / FPS;
/** How many of the lines get an extra picture, and how long it stays. */
const COVER: Partial<Record<StyleKey, [number, number]>> = { fast: [0.6, 1.3], show: [0.5, 3.2], split: [1, 3], proof: [0.5, 3.4], cinema: [0.4, 3.6], diary: [0.5, 1.9] };
/** The next unused part of a clip. When it is used up, it starts over at another place. */
const taker = (clips: Pick<Clip, "id" | "length">[]) => { const used = new Map<number, number>(); return (id: number, d: number) => { const len = clips.find((c) => c.id === id)?.length ?? 0, was = used.get(id) ?? Math.min(0.3, Math.max(0, len - d)); let from = was; if (from + d > len) from = Math.max(0, was > d ? (len - d) * 0.37 : 0); used.set(id, from + d + 0.3); return Math.round(from * 1000) / 1000; }; };
const shot = (n: number, s: number, e: number, clip: number, from: number, speed = 1): Shot => ({ n, s: f30(s), e: f30(e), frames: Math.max(1, Math.round((f30(e) - f30(s)) * FPS)), clip, from, speed });

export function planTalk(k: StyleKey, v: Video, said: Said[], lay: L, stills: Record<string, string> = {}, beats?: Beats): Plan {
  const length = f30(lay.length), voice = own(v), alone = new Set(v.items.filter((x) => !x.off).map((x) => Number(x.id.split("-")[0]))), extra = silent(v).filter((c) => !alone.has(c.id)), take = taker(v.clips), notes = said.map((x, i) => noteOf(x, said[i + 1])), next = (i: number) => said[i + 1]?.s ?? length, shots: Shot[] = [];
  const cuts: number[] = []; { let at = 0; for (const p of lay.pieces) { cuts.push(f30(at)); at += p.e - p.s; } for (const x of said) if (cuts.every((c) => c > x.s || x.s - c > 3) && cuts.every((c) => c < x.s || c - x.s > 1)) { cuts.push(f30(x.s)); cuts.sort((a, b) => a - b); } }
  // Which lines get an extra picture: the ones that were chosen, and then more, spread out, until the style has enough.
  const cover = new Map<number, number>(), [share, longest] = voice ? [1, k === "fast" ? 1.4 : 3.2] : COVER[k] ?? [0, 0]; said.forEach((x, i) => { const c = lay.placed[i]?.item.cover; if (c && share && extra.some((y) => y.id === c)) cover.set(i, c); });
  if (share && extra.length) { const count = (id: number) => [...cover.values()].filter((y) => y === id).length, want = Math.ceil(said.length * share), first = share === 1 ? 0 : 1; for (const near of [false, true]) for (let i = first; i < said.length && cover.size < want; i++) { if (cover.has(i) || (!near && share < 1 && (cover.has(i - 1) || cover.has(i + 1)))) continue; cover.set(i, [...extra].sort((a, b) => count(a.id) - count(b.id) || extra.indexOf(a) - extra.indexOf(b))[0].id); if (near && share < 1) break; } }
  const live = v.scenes.filter((x) => !x.off), photo = live.filter((x) => x.pic && stills[x.pic]);
  said.forEach((x, i) => {
    const pic = share || k === "build" ? photo.find((y) => said.findIndex((q) => q.id === y.from) === i) : undefined, id = cover.get(i), s = share === 1 && !i ? 0 : x.s, e = next(i); if (k === "build" || (!pic && id === undefined)) return;
    if (pic) { const z = Math.min(e, s + 3.2); shots.push({ ...shot(shots.length, s, z, 0, 0), still: stills[pic.pic!], label: notes[i] }); return; }
    // With pictures all the time, a long line gets several of them.
    let a = s, c = id!; const before = shots.at(-1), short = share === 1 && e - s <= 0.4;
    // A line as short as "Yes." gets no picture of its own. The one before it stays.
    if (short && before) { before.e = f30(e); before.frames = Math.max(1, Math.round((before.e - before.s) * FPS)); return; }
    // Beside a talking person a picture is never longer than its clip, or it would stand still.
    while (a < e - (short ? 0.02 : 0.4)) { let z = Math.min(e, a + longest, share < 1 ? a + Math.max(0.5, v.clips.find((q) => q.id === c)?.length || longest) : e); if (share === 1 && e - z < 0.8) z = e; shots.push({ ...shot(shots.length, a, z, c, take(c, z - a)), label: a === s ? notes[i] : null }); a = z; if (share < 1) break; c = extra[(extra.findIndex((q) => q.id === c) + 1) % extra.length].id; }
  });
  const inShot = (t: number) => shots.some((q) => t > q.s - 0.2 && t < q.e + 0.1);

  // What is drawn: the scenes that Claude planned, or else what each line is about, three at a time.
  const time = (ref: string, from: string) => { const [id, ...r] = ref.split(":"), x = said.find((q) => q.id === id.trim()) ?? said.find((q) => q.id === from)!, w = bare(r.join(":")), i = w ? x.text.split(/\s+/).findIndex((q) => bare(q) === w) : -1; return i >= 0 ? x.words[i] : x.s; };
  let boards: Board[] = live.filter((x: Scene) => ["list", "compare", "count", "flow", "cards", "dots"].includes(x.kind) && said.some((q) => q.id === x.from) && x.rows.length).map((x) => ({ s: said.find((q) => q.id === x.from)!.s, e: next(said.findIndex((q) => q.id === x.to)), title: x.title, kind: x.kind, rows: x.rows.slice(0, 5).map((r) => ({ at: time(r.line, x.from), text: r.text, value: r.value, icon: r.icon && r.icon !== "none" ? r.icon : signOf(r.text.split(/\s+/)), mark: r.mark })).sort((a, b) => a.at - b.at) }));
  const planned = boards.length > 0;
  if (k === "build") {
    const free = notes.flatMap((r, i) => (r && !boards.some((b) => said[i].s >= b.s - 0.01 && said[i].s < b.e - 0.01) ? [r] : [])); let now: Row[] = []; const put = () => { if (now.length) boards.push({ s: now[0].at, e: length, title: "", kind: "notes", rows: now }); now = []; };
    for (const r of free) { if (now.length === 3 || (now.length && boards.some((b) => b.kind !== "notes" && b.s > now[0].at && b.s < r.at))) put(); now.push(r); } put(); boards.sort((a, b) => a.s - b.s);
    boards.forEach((b, i) => { b.s = i ? Math.max(0, b.s - 0.15) : 0; if (!i) b.rows[0].at = Math.min(b.rows[0].at, 0.5); }); boards.forEach((b, i) => { b.e = boards[i + 1]?.s ?? length; });
  }
  boards = boards.filter((b) => b.e - b.s > 0.3);
  const rows = notes.filter((r) => !!r), flash: Plan["flash"] = [], labels: Plan["labels"] = [];
  if (k === "fast") for (const r of planned ? boards.flatMap((b) => b.rows) : rows) if ((r.icon || /\d/.test(r.value)) && r.at > 1.2 && r.at < length - 1 && !inShot(r.at) && !inShot(r.at + 0.9) && r.at - (flash.at(-1)?.s ?? -9) > 2.6) flash.push({ s: f30(r.at - 0.05), e: f30(r.at + 0.9), row: r });
  if (k === "show" || k === "diary") for (const r of rows) if (r.at > 2.4 && !inShot(r.at) && r.at - (labels.at(-1)?.s ?? -9) > 4) labels.push({ s: f30(r.at), e: f30(Math.min(length, r.at + 1.8, ...shots.filter((q) => q.s > r.at).map((q) => q.s))), row: r });
  const panels = k === "split" ? said.flatMap((x, i) => { const r = notes[i]; return r && !cover.has(i) ? [{ s: i ? x.s : 0, e: next(i), row: r }] : []; }) : [];
  const papers: Plan["papers"] = []; if (k === "proof") said.forEach((x, i) => {
    const s = i ? x.s : 0, e = next(i), words = x.text.split(/\s+/).filter(Boolean).map((t, n) => ({ t, s: x.words[n] ?? x.s, key: keyed(t, x.key) })), pic = shots.find((q) => Math.abs(q.s - f30(s)) < 0.05), b = boards.findIndex((q) => x.s >= q.s - 0.01 && x.s < q.e - 0.01), last = papers.at(-1);
    if (pic) { pic.e = f30(e); pic.frames = Math.max(1, Math.round((pic.e - pic.s) * FPS)); papers.push({ s, e, shot: pic.n, words: [] }); } else if (b >= 0) { if (last?.board === b) last.e = e; else papers.push({ s, e, board: b, words: [] }); } else if (last && last.words.length && last.words.length + words.length <= 14 && (last.e - last.s < 1.7 || !ends(last.words.at(-1)!.t))) { last.words.push(...words); last.e = e; } else papers.push({ s, e, words }); });
  const until = lay.placed.find((q) => q.item.id === v.hookUntil)?.e, keep = k === "straight" || k === "build", hookEnd = keep ? length : Math.min(length, k === "proof" ? length : Math.max(1.8, Math.min(until ?? 2.4, 3)));
  const short = groups(said, length, k === "fast" ? 3 : 4, k === "split" ? 22 : 18), long = groups(said, length, 7, 34), grid = beats?.(length) ?? [];
  if (grid.length) {
    const words = said.flatMap((x) => x.words), pieces: number[] = []; { let at = 0; for (const p of lay.pieces) { if (at) pieces.push(f30(at)); at += p.e - p.s; } }
    const seen = snap([...shots, ...panels, ...papers].flatMap((q) => [q.s, q.e]).concat(cuts.filter((c) => !pieces.includes(c))), grid, length, { words, fixed: pieces }), edges = (q: { s: number; e: number }) => { q.s = moved(seen, q.s); q.e = moved(seen, q.e); };
    for (const q of shots) { edges(q); q.frames = Math.max(1, Math.round((q.e - q.s) * FPS)); } panels.forEach(edges); papers.forEach(edges); cuts.forEach((c, i) => { if (!pieces.includes(c)) cuts[i] = moved(seen, c); }); cuts.sort((a, b) => a - b);
    // A card pops up with its sound, so what belongs to it moves along.
    const pops = new Set([...rows, ...boards.flatMap((b) => b.rows)]), cards = snap([...pops].map((r) => r.at), grid, length); for (const q of labels) { q.s = moved(cards, q.s); q.e = Math.min(q.e, ...shots.filter((x) => x.s > q.s).map((x) => x.s)); }
    for (const q of flash) { const d = moved(cards, q.row.at) - q.row.at; q.s += d; q.e += d; } for (const r of pops) r.at = moved(cards, r.at);
    for (const list of [short, long]) onBeat(list, grid, length);
  }
  const H = (kind: Hit["kind"], ...t: number[]) => t.map((q): Hit => ({ t: q, kind })), hits = ({ fast: () => [...H("whoosh", ...shots.map((q) => q.s), ...flash.map((q) => q.s)), ...H("pop", ...rows.map((r) => r.at))], build: () => boards.flatMap((b) => b.rows.flatMap((r) => [...H("pop", r.at), ...H("pen", r.at + 0.2, r.at + 0.36)])), show: () => [...H("whoosh", ...shots.flatMap((q) => [q.s, q.e])), ...H("tick", ...labels.map((q) => q.s))], split: () => [...H("whoosh", ...shots.map((q) => q.s)), ...H("pop", ...panels.map((q) => q.s))], proof: () => [...H("whoosh", ...papers.map((q) => q.s)), ...H("pen", ...papers.flatMap((q) => q.words.filter((w) => w.key).map((w) => w.s))), ...H("thud", ...boards.flatMap((b) => (b.rows.length === 1 ? [b.rows[0].at] : [])))], diary: () => H("pen", ...[...shots, ...labels].map((q) => q.s + 0.1)) } as Partial<Record<StyleKey, () => Hit[]>>)[k]?.() ?? [];
  return { style: k, fps: FPS, length, end: 0, hook: v.hook, hookEnd, ask: v.ask, short, long, ...(grid.length ? { grid } : {}), shots, boards, labels, flash, panels, papers, texts: [], say: [], turn: [0, 0], main: { n: Math.round(length * FPS), cuts }, hits: tidyHits(hits, length) };
}
/** Words on screen that follow each other: a new one comes with the beat. */
function onBeat(list: { s: number; e: number }[], grid: number[], length: number) { const m = snap(list.map((q) => q.s), grid, length), was = list.map((q) => q.s); list.forEach((q, i) => { q.s = moved(m, q.s); if (i && Math.abs(list[i - 1].e - was[i]) < 0.02) list[i - 1].e = q.s; else if (i) list[i - 1].e = Math.min(list[i - 1].e, q.s); }); }
/** Never two sounds at once, and none for the very first picture. */
const tidyHits = (h: Hit[], length: number) => { const out: Hit[] = []; for (const x of h.filter((q) => q.t > 0.15 && q.t < length - 0.1).sort((a, b) => a.t - b.t)) if (!out.length || x.t - out.at(-1)!.t >= 0.12) out.push(x); return out.slice(0, 120); };

const LABELS: Record<string, string[]> = { hi: ["पहले", "अब", "ऐसे हुआ"], en: ["Before", "After", "How it got there"] };
/** The words that a quiet style starts with: sentences of the script, short enough to read. */
export function wordsFor(k: StyleKey, script: string, hook: string, ask: string, language = "en"): string[] {
  if (!SAYS[k]) return []; if (k === "before") return LABELS[/[\u0900-\u097F]/.test(script) || language === "hi" || language === "hindi" ? "hi" : "en"];
  const all = script.split(/\n+|(?<=[.!?।])\s+/).map((x) => x.trim()).filter((x) => /\p{L}/u.test(x) && !/^\[.*\]$/.test(x)), most = k === "story" ? 7 : k === "retro" ? 3 : 4, wide = k === "retro" ? 48 : k === "story" ? 90 : 60;
  if (k === "beat") return [hook, all.at(-1) && all.at(-1)!.length <= 40 ? all.at(-1)! : ask].filter(Boolean).map((x) => x.slice(0, 60));
  const ok = all.filter((x) => x.length <= wide); return (ok.length ? ok : [hook]).slice(0, most).filter(Boolean);
}
/** The best guess for one good moment of a clip: not the start, where the camera still moves, and not the end. */
const inside = (len: number, d: number, i: number, n: number) => (len <= d ? 0 : Math.round(Math.min(len - d, Math.max(Math.min(0.4, len - d), (len - d) * ((i + 0.5) / n))) * 1000) / 1000);
export function planQuiet(k: StyleKey, v: Video, say: string[], beat = 0.5, beats?: Beats): Plan {
  const row = v.items.filter((x) => !x.off).map((x) => Number(x.id.split("-")[0])), left = silent(v), clips = row.length ? [...new Set(row)].flatMap((id) => left.find((c) => c.id === id) ?? []) : left, shots: Shot[] = [], uses = new Map<number, number>(), texts: Plan["texts"] = []; if (!clips.length) throw new Error("Add your clips first."); let at = 0, turn: [number, number] = [0, 0], hits: Hit[] = [];
  const add = (c: Clip, d: number, from: number, speed = 1, more: Partial<Shot> = {}) => { const x = { ...shot(shots.length, at, at + d, c.id, from, speed), ...more }; shots.push(x); at = x.e; return x; };
  /** Clips in turn, each time at another moment. */
  const round = (list: number[], speed = 1, more: Partial<Shot> = {}) => { const n = new Map(clips.map((c, i) => [c.id, list.filter((_, q) => q % clips.length === i).length])); list.forEach((d, q) => { const c = clips[q % clips.length], u = uses.get(c.id) ?? 0; uses.set(c.id, u + 1); add(c, d, inside(c.length, d * speed, u, n.get(c.id)!), speed, more); }); };
  const spread = (list: string[]) => list.forEach((text, i) => texts.push({ s: f30((at * i) / list.length), e: f30((at * (i + 1)) / list.length), text }));
  if (k === "beat") {
    const step = beat < 0.42 ? beat * 2 : beat, list = [2, 2, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 1].slice(0, Math.max(7, Math.min(13, clips.length * 3))); round(list.map((x) => x * step)); const best = clips.at(-1)!, d = 6 * step, s = at; add(best, d, inside(best.length, d * 0.6, 1, 2), 0.6);
    if (say[0]) texts.push({ s: 0, e: f30(Math.min(s, 4 * step)), text: say[0] }); if (say[1]) texts.push({ s: f30(s + step), e: f30(at), text: say[1] });
  } else if (k === "before") {
    const A = clips[0], Z = clips.at(-1)!, one = A === Z; add(A, 2.2, one ? 0 : inside(A.length, 2.2, 0, 1)); turn = [at, f30(at + 0.5)]; const z1 = add(Z, 2.8, Math.max(0, Z.length - (one ? 3 : Math.min(Z.length, 5))));
    // The way there: everything between, as fast as it has to be for three seconds.
    const way = clips.length > 2 ? clips.slice(1, -1) : clips, all = way.reduce((a, c) => a + c.length, 0); if (all > 4) for (const c of way) { const d = Math.max(0.4, (3.2 * c.length) / all); add(c, d, 0, Math.max(1, c.length / d), { fast: true }); }
    add(Z, 1.8, Math.max(0, Z.length - 1.9)); hits = [{ t: turn[0], kind: "whoosh" }, { t: turn[1], kind: "thud" }, { t: z1.s + 0.6, kind: "pop" }]; for (let t = shots.find((x) => x.fast)?.s ?? 99; t < (shots.findLast((x) => x.fast)?.e ?? 0); t += 0.17) hits.push({ t, kind: "tick" });
  } else if (k === "hands" || k === "eyes") {
    const base = k === "hands" ? 2.6 : 3, all = clips.reduce((a, c) => a + Math.max(1, Math.floor(c.length / (base * 1.6))), 0), n = Math.max(1, Math.min(6, Math.max(all, Math.min(clips.length, 6)))), d = Math.max(base, 6 / n); for (let i = 0; i < n; i++) { const c = clips[Math.floor((i * clips.length) / n)], same = Array.from({ length: n }, (_, q) => clips[Math.floor((q * clips.length) / n)]).filter((q) => q === c).length, u = uses.get(c.id) ?? 0; uses.set(c.id, u + 1); add(c, Math.min(d, Math.max(1, c.length)), inside(c.length, d, u, same), 1, { hear: true }); } if (k === "eyes") spread(say);
  } else if (k === "story") {
    const time = (t: string) => Math.max(2.3, Math.min(5.5, 1.3 + t.length * 0.062)); let s = 0; for (const text of say) { const d = time(text); texts.push({ s: f30(s), e: f30(s + d), text }); s += d; } const need = Math.max(5, s), long = [...clips].sort((a, b) => b.length - a.length)[0];
    if (long.length >= need * 0.8) add(long, need, inside(long.length, need * 0.9, 0, 1), Math.min(0.9, long.length / need)); else { const some = clips.slice(0, Math.max(1, Math.min(clips.length, texts.length || 1))); for (const c of some) add(c, need / some.length, 0, Math.min(1, c.length / (need / some.length))); }
  } else { round(Array.from({ length: Math.max(3, Math.min(6, clips.length)) }, () => 2.2)); spread(say); }
  // The beat style is built from beats, so there is nothing left to move.
  const grid = k === "beat" ? [] : beats?.(at) ?? [];
  if (grid.length) {
    const was = shots.map((x) => x.s), m = snap(was, grid, at); shots.forEach((x, i) => { x.s = moved(m, x.s); if (i) shots[i - 1].e = x.s; });
    for (const x of shots) { x.frames = Math.max(1, Math.round((x.e - x.s) * FPS)); const len = clips.find((c) => c.id === x.clip)!.length; x.from = Math.max(0, Math.min(x.from, Math.round((len - (x.e - x.s) * x.speed) * 1000) / 1000)); }
    const late = (t: number) => { const i = was.findLastIndex((s) => s <= t + 1e-3); return i < 0 ? 0 : shots[i].s - was[i]; }; hits = hits.map((h) => ({ ...h, t: h.t + late(h.t) })); if (turn[1]) { const d = late(turn[0]); turn = [turn[0] + d, turn[1] + d]; } onBeat(texts, grid, at);
  }
  return { ...(grid.length ? { grid } : {}), style: k, fps: FPS, length: at, end: 0, hook: k === "before" ? v.hook : "", hookEnd: 2.2, ask: v.ask, short: [], long: [], shots, boards: [], labels: [], flash: [], panels: [], papers: [], texts, say, turn, main: { n: 0, cuts: [0] }, hits: tidyHits(hits, at) };
}

// ---------- the same style as an ad ----------
/** The offer as it can be read in a video: its first sentence. Empty when that is too long, or still has a blank. */
export function offerFor(offer: string) { const x = offer.split(/\n|(?<=[.!?।])\s+/)[0].trim().replace(/[.,;:।]$/, ""); return /\[ADD/i.test(offer) || x.length > 60 ? "" : x; }
/** Turns the plan of any style into the plan of an ad: the opening stays longer, the offer comes when it is said, and nothing else stands in its place. */
export function asAd(p: Plan, hook: string, offer: string, said: Said[] = []): Plan {
  const talk = STYLES[p.style].talk, always = p.hookEnd >= p.length; if (p.style === "hands") { p.hook = hook; p.hookEnd = 3; } if (talk && !always && p.hook) p.hookEnd = Math.min(p.length, Math.max(p.hookEnd, 3));
  const text = offerFor(offer), from = always || !p.hook ? 0 : p.hookEnd, mine = new Set(text.split(/\s+/).filter((t) => !weak(t)).map(bare).filter(Boolean)), score = (x: Said) => new Set(x.text.split(/\s+/).map(bare).filter((t) => mine.has(t))).size;
  const best = said.filter((x) => x.s >= from).map((x) => ({ x, n: score(x) })).sort((a, b) => b.n - a.n || b.x.s - a.x.s)[0], near = f30(best && best.n >= Math.min(2, mine.size) && mine.size ? best.x.s : Math.max(from, p.length * 0.55, talk ? 0 : p.length - 3.4)), s = p.grid ? moved(snap([near], p.grid, p.length), near) : near, e = f30(Math.min(p.length, s + 3.4)), shows = !!text && e - s >= 1.2;
  p.ad = { offer: text, s: shows ? s : 0, e: shows ? e : 0 }; if (!shows) return p;
  const free = (q: { s: number; e: number }) => q.e <= s || q.s >= e; p.labels = p.labels.filter(free); p.flash = p.flash.filter(free); p.panels = p.panels.filter(free); for (const x of p.shots) if (!free(x)) x.label = null;
  if (p.style === "beat") p.texts = p.texts.filter(free); p.hits = tidyHits([...p.hits, { t: s, kind: "pop" }], p.length); return p;
}

// ---------- the colours and signs of the brand ----------
/** The brand's own colour, made lighter or darker until it can be read there. */
const until = (c: string, on: string, to: string, need: number) => { let x = c; for (let i = 0; i < 20 && contrast(x, on) < need; i++) x = mix(x, to, 0.12); return x; };
export function coloursOf(b: Brand) {
  const accent = b.accent || b.main, onMain = contrast(b.main, "#FFFFFF") >= 3 ? "#FFFFFF" : "#0E131A", hitD = b.accent && contrast(b.accent, b.main) > 1.3 ? b.accent : b.main;
  return { main: b.main, on: onMain, deep: onMain === "#FFFFFF" ? mix(b.main, "#000000", 0.35) : mix(b.main, "#FFFFFF", 0.3), dark: contrast(darkOf(b), "#FFFFFF") >= 7 ? darkOf(b) : "#15171C", hit: until(accent, "#0B0B0B", "#FFFFFF", 8.5), hitL: until(accent, "#FBF9F4", "#000000", 4.2), hitD, onHit: readable(hitD, "#FFFFFF", "#0E131A"), pen: until(accent, "#1C1B1A", "#FFFFFF", 9) };
}
/** The signs that are used, in the colours of the brand. With h: in front, as if somebody had drawn them by hand. */
export function signs(p: Plan, b: Brand): Record<string, string> {
  const C: Record<string, string> = { M: b.main, D: darkOf(b), T: mix(b.main, "#FFFFFF", 0.82), W: "#FFFFFF", R: "#E5322D", G: "#0FA873", A: "#F59E0B", S: "#9AA3B2", B: "#A8713C", C: "#D9A566", Y: "#FFD25E" }, out: Record<string, string> = {}, used = new Set([...p.boards.flatMap((x) => x.rows), ...p.flash.map((x) => x.row), ...p.panels.map((x) => x.row)].map((r) => r.icon).concat("bulb", "doc", "chat"));
  for (const n of used) { const s = ICONS[n]?.replace(/\{(\w)\}/g, (_, c) => C[c] ?? "#9AA3B2"); if (!s) continue; const svg = (inner: string, box = "0 0 100 100") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="420" height="420">${inner}</svg>`; out[n] = svg(s); if (p.style === "build") out[`h:${n}`] = svg(`<filter id="h" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="4.5"/></filter><g filter="url(#h)" stroke="#1D2B4F" stroke-width="2.6" stroke-linejoin="round">${s}</g>`, "-6 -6 112 112"); }
  return out;
}
export const forScreen = () => Object.entries(STYLES).map(([k, x]) => ({ k, t: x.t, line: x.line, talk: x.talk, says: SAYS[k as StyleKey] ?? "" }));
/** The opening words and the ask, as the script has them. Empty when they are too long to read at a glance, or still have a blank. */
export function fromScript(script: string, part: "HOOK" | "CTA", most: number) {
  const all = script.split("\n"), i = all.findIndex((x) => new RegExp(`^\\W*${part}\\b`).test(x)); if (i < 0) return ""; const z = all.findIndex((x, n) => n > i && /^\W*[A-Z][A-Z ]{2,}(\W*$|\W*[:(])/.test(x)), body = all.slice(i, z < 0 ? i + 4 : z).join("\n").replace(new RegExp(`^\\W*${part}\\b[^:\\n]*:?`), "");
  if (/\[ADD/i.test(body)) return ""; const flat = (t: string) => t.replace(/\s+/g, " ").trim(), plain = body.replace(/\[[^\]]*\]|\([^)]*\)/g, ""), quoted = /["“]([^"”]+)["”]/.exec(body)?.[1];
  // Words that stand beside the heading are the whole thing: what comes on the next line may already be the story.
  const text = flat(quoted ?? (/:\s*\S/.test(all[i]) ? plain.trim().split("\n")[0] : plain)), one = text.length <= most ? text : text.split(/(?<=[.!?।])\s+/)[0]; return one.length <= most ? one.replace(/[.,;:]$/, "") : "";
}
