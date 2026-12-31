// Films the people scenes of a video with the brand's own 3D characters. Blender does the drawing on this computer, for free.
import { Stopped, goOn, signalNow } from "./stop.ts";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { copyFile, mkdir, readdir, rename, rm, stat, statfs, utimes, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { FULL, castOfBrand, changeOne, fullCast, JOBS, lookFor, picName, PICS, saveCast, styleOf, suggestCast, whoPlays, type Cast, type Member } from "./cast.ts";
import { builderOf, saveWorld } from "./world.ts";
import { DATA, ROOT } from "./db.ts";
import { darkOf, mix, type Brand } from "./design.ts";
import { ff, kit } from "./media.ts";
import { whoIs, type Face } from "./people.ts";
import { moment, n3, type Said, type Scene } from "./scenes.ts";

export const BLENDER = [process.env.BLENDER ?? "", "/Applications/Blender.app/Contents/MacOS/Blender", path.join(homedir(), "Applications/Blender.app/Contents/MacOS/Blender")].find((x) => x && existsSync(x)) ?? "";
/** Pictures drawn for each second. The Mac fills in one more between each two, so a film runs at 30. */
export const PER_SECOND = 15, RATE = PER_SECOND;
export const canFilm = () => !!BLENDER;
const CLIPS = path.join(DATA, "cast", "clips"), CODE = path.join(ROOT, "characters"), PARTS = 2;
let artCode = ""; const artVersion = () => (artCode ||= createHash("sha1").update(readFileSync(path.join(CODE, "art.py"), "utf8")).digest("hex").slice(0, 8));
export const lookVersion = (c: Cast | null) => (c ? `${version(c.world, c.kind)}${artVersion()}` : "");
/** Changes when the code behind a world changes, so only the clips of that world are filmed again. */
const versions: Record<string, string> = {}, version = (world: string, kind = 0) => (versions[`${world}${kind}`] ??= createHash("sha1").update(["kit", "stage", "film", ...(world === "toy" ? ["people"] : world === "parts" ? ["worlds/glass"] : world === "studio" ? ["people", "worlds/toy"] : []), `worlds/${builderOf({ id: world, kind })}`].map((x) => readFileSync(path.join(CODE, `${x}.py`), "utf8")).join("")).digest("hex").slice(0, 8));

export type Key = { t: number; face: Face; prop?: string; call?: boolean };
type Actor = { look: ReturnType<typeof lookFor>; keys: Key[]; talk: number[] };
export type Shot = { art?: Cast["art"]; world: string; kind: number; pal: string[]; mood: string; style: ReturnType<typeof styleOf>; seed: number; n: number; place: string; wall: string; accent: string; wood: [string, string]; goods: string; people: Actor[]; cuts: { t: number; who: number; near: boolean }[] };
/** How loud the voice is at a moment of the video, 0 to 1. */
export type Loud = (t: number) => number;

const PROP: Record<string, string> = { phone: "phone", missed: "phone", chat: "chat", ring: "ring", mail: "mail", form: "form", doc: "paper", report: "report", lock: "lock", key: "key", home: "house", shop: "shop", laptop: "laptop", web: "laptop", ad: "laptop", target: "laptop", up: "chart", bars: "chart", down: "chart", rupee: "money", money: "money", wallet: "money", coin: "money", clock: "clock", calendar: "clock", star: "star", review: "star", megaphone: "mega", magnet: "laptop", box: "gift", cart: "gift", bag: "gift", gift: "gift", tea: "cup", cup: "cup", camera: "camera" };
/** Things that only the toy studio can draw so far. The other worlds would leave the hand empty. */
const TOYS = ["camera", "pan", "spanner", "scissors"];
const letters = (t: string): string[] => t.toLowerCase().match(/[\p{L}\p{N}\p{M}']+/gu) ?? [];
/** From where to where these words are said. Only what a person says about itself is speech; the rest is told about it. */
export function spokenPart(text: string, lines: Said[]): [number, number] | null {
  const want: string[] = letters(text); if (!want.length) return null; let best: [number, number, number] | null = null;
  for (const y of lines) {
    if (!/\b(i|i'm|i'll|i've|i'd|me|my|mine|we|we'll|we're|our|us|sir|madam)\b/i.test(y.text)) continue; const w = y.text.split(/\s+/).filter(Boolean).map((x): string => letters(x)[0] ?? ""); let k = 0; const hit: number[] = [];
    for (const [i, x] of w.entries()) { const j = want.indexOf(x, k); if (j >= 0 && j - k <= 2) { hit.push(i); k = j + 1; } }
    if (hit.length / want.length >= 0.6 && (!best || hit.length > best[2])) best = [y.words[hit[0]] ?? y.s, y.words[hit.at(-1)! + 1] ?? y.e, hit.length];
  }
  return best && [best[0], best[1]];
}
/** When somebody in this scene speaks, in seconds of the video. */
export const speechIn = (x: Scene, lines: Said[]) => x.rows.flatMap((y) => { const p = y.text ? spokenPart(y.text, lines) : null; return p ? [p] : []; });
/** The world of a brand: who builds the characters, the set and the light, in which cut, and with which colours. */
const setOf = (c: Cast, b: Brand) => ({ world: c.world, kind: c.kind, pal: [b.main, b.accent || mix(b.main, "#FFFFFF", 0.5), darkOf(b)], style: styleOf(c), ...(c.art ? { art: c.art } : {}) });
/** Someone cut out over the brand colour keeps how the look draws people. The light, the place and the camera belong to a room. */
const cutOf = (c: Cast): Cast => { const s = c.art?.surface; return { ...c, art: s && s !== "own" ? { surface: s, light: "day", set: "room", camera: "talk" } : undefined }; };
/** What each person of the cast holds, where they stand and how they feel in their picture, so the business is seen and not only a face. The job comes first, then the words of the role. */
const ROLES: [RegExp, string, string][] = [
  [/photo|video/, "camera", "studio"], [/pack|supplier|courier|deliver/, "gift", "shop"], [/sell|shop|retail|store|dealer|trader/, "gift", "shop"], [/plant|factory|manufactur|workshop|repair|technician|mechanic/, "report", "workshop"],
  [/web|develop|software|design|editor/, "laptop", "office"], [/ads?\b|marketing|agency|seo|brand|founder|manager/, "laptop", "office"], [/account|finance|tax|bank|insur/, "report", "office"], [/writer|content|creator|influenc/, "phone", "studio"], [/student|teach|coach/, "book", "office"], [/freelanc/, "laptop", "home"], [/friend|family|mother|father|aunt|neighbour|buyer|customer/, "phone", ""],
];
export function atWork(c: Cast): { prop: string; place: string; face: Face }[] {
  const used = new Map<string, number>(), spare = ["report", "phone", "cup", "laptop", "chart", "mail"];
  return c.people.map((m: Member) => {
    const text = `${m.role} ${m.plays.slice(0, 3).join(" ")}`.toLowerCase(), job = JOBS[m.job ?? ""] ?? Object.values(JOBS).find((j) => new RegExp(`(^|[^\\p{L}])(?:${j.is.source})(?![\\p{L}])`, "u").test(m.role.toLowerCase())), r = ROLES.find(([re]) => re.test(m.role.toLowerCase())) ?? ROLES.find(([re]) => re.test(text));
    let prop = job?.tool || r?.[1] || "phone"; if (TOYS.includes(prop) && !REAL(c)) prop = "phone"; if ((used.get(prop) ?? 0) > 1) prop = spare.find((x) => !used.has(x)) ?? prop; used.set(prop, (used.get(prop) ?? 0) + 1);
    let place = job?.set || r?.[2] || m.place; if (place === "studio" && !REAL(c)) place = "office";
    return { prop, place, face: m.part === "trouble" ? "calm" : m.part === "owner" || m.part === "brand" ? "proud" : "happy" };
  });
}
/** What someone with a job has in the hand in the portrait. */
/** Worlds with real cameras, spanners and scissors. The others are made of something else and cannot hold them. */
const REAL = (c: Cast) => ["toy", "studio"].includes(builderOf({ id: c.world, kind: c.kind }));
export const propOf = (m: Member, c: Cast) => { const t = JOBS[m.job ?? ""]?.tool ?? ""; return REAL(c) || !TOYS.includes(t) ? t : ""; };
/** Turns one planned scene into one or more shots. Two people on the phone are filmed apart, each in the own place. */
export function shotsOf(x: Scene, lines: Said[], s: number, e: number, plays: Record<string, Member>, c: Cast, b: Brand, seed: number, loud: Loud): Shot[] {
  const len = e - s, at = (ref: string, i: number) => n3(Math.min(Math.max(0, len - 0.6), (moment(lines, ref, s) ?? 0) + (ref.includes(":") ? 0 : i * 0.12))), heard = lines.map((y) => y.text).join(" ");
  const all = x.rows.flatMap((y, i) => { const w = whoIs(y.value); return w && plays[w.name] ? [{ ...w, text: y.text, icon: y.icon ?? "", t: i ? at(y.line, i) : 0 }] : []; }).sort((p, q) => p.t - q.t), names = [...new Set(all.map((y) => y.name))].slice(0, 2), rows = all.filter((y) => names.includes(y.name)); if (!rows.length) return [];
  const studio = REAL(c), toolOf = (n: string) => { const t = JOBS[plays[n].job ?? ""]?.tool ?? ""; return studio || !TOYS.includes(t) ? t : ""; };
  /** Someone with a job works where that job is done. At home and on the street nothing changes. */
  const spot = (n: string, want: string) => { const at = JOBS[plays[n].job ?? ""]?.set; return at && ["office", "shop", "workshop"].includes(want) && (studio || at !== "studio") ? at : want; };
  const calls = (i: string) => ["phone", "ring", "missed", "form"].includes(i), apart = names.length > 1 && rows.some((y) => calls(y.icon)) && new Set(names.map((n) => plays[n].place)).size > 1;
  const speech = rows.map((y) => spokenPart(y.text, lines));
  const keysOf = (name: string, from: number, until: number): Key[] => {
    let prop = toolOf(name), keys: Key[] = [];
    rows.forEach((y, i) => { if (y.name !== name || y.t >= until) return; let p = PROP[y.icon] ?? ""; if (!studio && TOYS.includes(p)) p = ""; if (p === "house" && /kitchen/i.test(heard)) p = "kitchen"; if (p === "paper" && /notebook|diary|\bbook\b/i.test(heard)) p = "book"; if (p === "lock" && ["phone", "ring", "chat"].includes(prop)) p = "lockphone"; if (p) prop = p; else p = prop === "ring" ? "phone" : prop;
      const call = calls(y.icon) && y.icon !== "ring" && (apart || !!speech[i] || (/\bcall(s|ed|ing)?\b/i.test(heard) && y.icon === "phone")); keys.push({ t: n3(Math.max(0, y.t - from)), face: y.face, ...(p ? { prop: call ? "phone" : p } : {}), ...(call ? { call: true } : {}) }); });
    return keys.filter((k, i) => i === keys.length - 1 || keys[i + 1].t > k.t); };
  const talkOf = (name: string, from: number, n: number) => { const parts = rows.flatMap((y, i) => (y.name === name && speech[i] ? [speech[i]!] : [])); if (!parts.length) return []; return Array.from({ length: n }, (_, f) => { const t = s + from + f / RATE; return parts.some(([p, q]) => t >= p - 0.04 && t <= q + 0.02) ? Math.round(Math.min(1, Math.max(0, loud(t))) * 50) / 50 : 0; }); };
  const wall = (m: Member) => (x.mood === "problem" ? mix(m.wall, "#26356B", 0.2) : x.mood === "answer" ? mix(m.wall, "#FFF3D0", 0.22) : m.wall);
  const shot = (who: string[], from: number, until: number, place: string, cuts: Shot["cuts"], k: number): Shot => { const n = Math.max(6, Math.round((until - from) * RATE) + 1); return { ...setOf(c, b), mood: x.mood ?? "neutral", seed: seed + k, n, place, wall: wall(plays[who[0]]), accent: b.main, wood: [c.wood, c.wood2], goods: JOBS[plays[who[0]].job ?? ""]?.goods ?? c.goods, cuts, people: who.map((w) => ({ look: lookFor(plays[w]), keys: keysOf(w, from, until), talk: talkOf(w, from, n) })) }; };
  /** A look closer when something changes, and never the same picture for much more than two seconds. */
  const cutsFor = (moments: { t: number; who: number }[], n: number, wide: number): Shot["cuts"] => { const out: Shot["cuts"] = [{ t: 0, who: wide, near: false }]; for (const m of moments) { const l = out.at(-1)!; if (m.t - l.t < 0.7 || n - m.t < 0.5) continue; out.push({ ...m, near: m.who !== l.who || !l.near }); } const l = out.at(-1)!; if (n - l.t > 2.8) out.push({ t: n3(l.t + (n - l.t) * 0.52), who: wide < 0 && l.who >= 0 ? -1 : Math.max(0, l.who), near: wide < 0 ? l.who < 0 : !l.near }); return out; };
  if (apart) {
    const parts: { name: string; from: number; until: number }[] = []; for (const y of rows) { const l = parts.at(-1); if (l?.name === y.name) continue; if (l && y.t - l.from < 0.5) { l.name = y.name; continue; } if (l) l.until = y.t; parts.push({ name: y.name, from: y.t, until: len }); }
    return parts.map((q, k) => shot([q.name], q.from, q.until, spot(q.name, plays[q.name].place), cutsFor(rows.filter((y) => y.name === q.name && y.t > q.from).map((y) => ({ t: n3(y.t - q.from), who: 0 })), q.until - q.from, 0).map((z, i) => (k && !i ? { ...z, near: true } : z)), k));
  }
  const place = spot(names[0], x.place && x.place !== "none" ? x.place : plays[names[0]].place);
  return [shot(names, 0, len, place, cutsFor(rows.slice(1).map((y) => ({ t: y.t, who: names.indexOf(y.name) })), len, names.length > 1 ? -1 : 0), 0)];
}

// ---------- Blender ----------
/** Blender ends with "script failed", which helps nobody. The reason stands before it. */
export function whyFailed(text: string): string {
  if (/no space left|disk full|ENOSPC/i.test(text)) return "Your Mac has no free space left. Delete some big files and try again. What was filmed already is kept.";
  const l = text.split("\n").map((x) => x.trim()).filter((x) => /Error|Exception/.test(x) && !/script failed/.test(x)); return `The 3D characters could not be filmed. ${(l.findLast((x) => /^\w*(Error|Exception)\b/.test(x)) ?? l.at(-1) ?? "Try again.").slice(0, 200)}`;
}
/** Free space on the disk of the app, in megabytes. */
const freeMb = async () => { const x = await statfs(DATA); return (x.bavail * x.bsize) / 1e6; };
/** Stops before the work starts when the pictures would not fit, and says how much is missing. */
export const roomFor = (need: number, free: number) => { if (free < need) throw new Error(`Your Mac is almost full: ${(free / 1000).toFixed(1)} GB free, and filming needs about ${(need / 1000).toFixed(1)} GB for a while. Delete some big files, then press the button again.`); };
let line: Promise<unknown> = Promise.resolve();
/** One job at a time in Blender, with a few helpers side by side, behind everything else the computer does. */
function blender(jobs: any[], onDone: (n: number, i: number) => void, size?: [number, number]): Promise<void> {
  const go = async () => {
    goOn(); const list = path.join(PICS, `list-${Date.now()}.json`); await mkdir(PICS, { recursive: true });
    // The longest first, always to the helper with the least to do.
    const load = Array(Math.min(PARTS, jobs.length)).fill(0); for (const j of [...jobs].sort((a, q) => (q.n ?? 60) - (a.n ?? 60))) { const k = load.indexOf(Math.min(...load)); j.part = k; load[k] += (j.n ?? 60) + 8; }
    await writeFile(list, JSON.stringify({ jobs, ...(size ? { w: size[0], h: size[1] } : {}) })); let done = 0;
    try { await Promise.all(load.map((_, k) => new Promise<void>((ok, bad) => {
      const c = spawn("nice", ["-n", "8", BLENDER, "-b", "--factory-startup", "--python-exit-code", "1", "-P", path.join(CODE, "film.py"), "--", list, `${k}/${load.length}`], { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } }); let tail = "", broken = false, rest = ""; // Blender only prints an error inside a picture and goes on, so it is caught here
      const read = (d: Buffer) => { const t = String(d); broken ||= t.includes("Traceback"); const whole = (rest + t).split("\n"); rest = whole.pop()!; for (const x of whole) { const m = /^DONE (\d+)/.exec(x); if (m) onDone(++done, Number(m[1])); } tail = (tail + t).slice(-6000); }; c.stdout.on("data", read); c.stderr.on("data", read);
      const stop = setTimeout(() => c.kill(), 90 * 60_000), off = signalNow(), end = () => { c.kill(); bad(new Stopped()); }; off?.addEventListener("abort", end, { once: true }); c.on("error", bad); c.on("close", (code) => { clearTimeout(stop); off?.removeEventListener("abort", end); code === 0 && !broken ? ok() : bad(new Error(whyFailed(tail))); });
    }))); } catch (e) { for (const j of jobs) if (j.still) await rm(j.out, { force: true }); throw e; } // a broken picture is not kept for next time
    finally { await rm(list, { force: true }); }
  };
  const next = line.then(go, go); line = next.catch(() => {}); return next;
}
/** About how many seconds filming still takes: first a guess from the number of pictures, then from how fast this Mac really is. */
export function filmLeft(pictures: number[], done: number[] = [], spent = 0): number {
  const cost = pictures.map((n) => n * 0.8 + 4), all = cost.reduce((a, x) => a + x, 0); if (!done.length) return all;
  // The other helper is about half way through a shot of its own.
  const did = Math.min(all, done.reduce((a, i) => a + cost[i], 0) + (done.length < cost.length ? (all / cost.length) * 0.5 : 0)); return (all - did) * Math.min(4, Math.max(0.3, spent / did));
}
/** The first picture of every new camera view. */
export const viewsOf = (times: number[]) => times.filter((t) => t > 0).map((t) => Math.ceil(t * RATE - 1e-6));
/** Drawn pictures become an even film of 30 a second: the Mac's own AI part draws the ones in between, which takes seconds and no heat. A Mac that cannot do it gets the pictures as they are. */
export async function toFilm(dir: string, times: number[], out: string) {
  try { await kit("smooth", dir, String(RATE), out, viewsOf(times).join(",") || "-"); }
  catch { await ff("-framerate", String(RATE), "-i", path.join(dir, "%04d.png"), "-vf", "fps=30,scale=1080:1920:flags=lanczos:out_color_matrix=bt709:out_range=tv", "-c:v", "libx264", "-crf", "14", "-g", "12", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", out); }
}
/** Every shot is kept under what is in it, so a change in one scene films only that scene again. */
export async function filmShots(scenes: { from: string; shots: Shot[] }[], say: (t: string) => void): Promise<Record<string, string>> {
  await mkdir(CLIPS, { recursive: true }); const nameOf = (s: Shot) => createHash("sha1").update(version(s.world, s.kind) + (s.art ? artVersion() : "") + JSON.stringify(s)).digest("hex").slice(0, 20), todo = new Map<string, Shot>(); for (const s of scenes.flatMap((x) => x.shots)) { const n = nameOf(s); if (!existsSync(path.join(CLIPS, `${n}.mp4`))) todo.set(n, s); }
  const list = [...todo]; if (list.length) {
    const began = Date.now(), done: number[] = [], tell = () => { const m = Math.max(1, Math.round(filmLeft(list.map(([, s]) => s.n), done, (Date.now() - began) / 1000) / 60)); say(`Filming the 3D characters, ${done.length} of ${list.length}${done.length < list.length ? `. About ${m} ${m === 1 ? "minute" : "minutes"} left` : ""}`); }; tell();
    // Two helpers film at once, and each shot becomes a small film as soon as its pictures are there. So little space is needed, and a stop later on loses nothing.
    const big = list.map(([, s]) => s.n).sort((a, b) => b - a); roomFor(big.slice(0, PARTS + 1).reduce((a, n) => a + n * 4, 0) + 600, await freeMb());
    const pack = async ([n, s]: [string, Shot]) => { const d = path.join(CLIPS, n); if ((await readdir(d)).length < s.n) throw new Error("Some pictures of the 3D characters are missing. Try again."); await toFilm(d, s.cuts.map((c) => c.t), `${d}-new.mp4`); await rename(`${d}-new.mp4`, `${d}.mp4`); await rm(d, { recursive: true, force: true }); };
    let packing: Promise<void> = Promise.resolve(), bad: unknown;
    try {
      await blender(list.map(([n, s]) => ({ ...s, out: path.join(CLIPS, n) })), (_, i) => { done.push(i); tell(); packing = packing.then(() => pack(list[i])).catch((e) => { bad ??= e; }); }).finally(() => packing);
      if (bad) throw bad;
      for (const x of list) if (!existsSync(path.join(CLIPS, `${x[0]}.mp4`))) await pack(x);
    } finally { for (const [n] of list) await rm(path.join(CLIPS, n), { recursive: true, force: true }); }
  }
  const out: Record<string, string> = {};
  for (const x of scenes) {
    const files = x.shots.map((s) => path.join(CLIPS, `${nameOf(s)}.mp4`)); if (!files.length) continue; if (files.length === 1) { out[x.from] = files[0]; continue; }
    const f = path.join(CLIPS, `${createHash("sha1").update(files.join()).digest("hex").slice(0, 20)}.mp4`);
    if (!existsSync(f)) { const g = x.shots.map((s, i) => `[${i}:v]trim=duration=${n3((s.n - 1) / RATE)},setpts=PTS-STARTPTS[v${i}]`).join(";"); await ff(...files.flatMap((y) => ["-i", y]), "-filter_complex", `${g};${files.map((_, i) => `[v${i}]`).join("")}concat=n=${files.length}:v=1[o]`, "-map", "[o]", "-c:v", "libx264", "-crf", "14", "-g", "12", "-pix_fmt", "yuv420p", `${f}-new.mp4`); await rename(`${f}-new.mp4`, f); }
    out[x.from] = f;
  }
  // A finished video has its own copy, so clips that no video asked for in a month can go.
  const now = new Date(), used = new Set([...scenes.flatMap((x) => x.shots.map((s) => path.join(CLIPS, `${nameOf(s)}.mp4`))), ...Object.values(out)]); for (const f of used) await utimes(f, now, now);
  for (const x of await readdir(CLIPS)) { const f = path.join(CLIPS, x); if (/\.(mp4|png)$/.test(x) && now.getTime() - (await stat(f)).mtimeMs > 30 * 86400_000) await rm(f, { force: true }); }
  return out;
}
/** The face for the opening, cut out, so the words can stand over the brand colour. */
export async function faceFor(m: Member, face: Face, prop: string, c: Cast, b: Brand): Promise<string> {
  c = cutOf(c);
  const j = { still: 1, fit: "face", ...setOf(c, b), accent: b.main, wall: "", w: 900, h: 1000, people: [{ look: lookFor(m), face_: face, prop }] }, f = path.join(CLIPS, `${createHash("sha1").update(version(c.world, c.kind) + (c.art ? artVersion() : "") + JSON.stringify(j)).digest("hex").slice(0, 20)}.png`);
  if (!existsSync(f)) { await mkdir(CLIPS, { recursive: true }); await blender([{ ...j, out: f }], () => {}); } return f;
}
/** A whole person, cut out, for a post. */
export async function bodyFor(m: Member, face: string, prop: string, c: Cast, b: Brand): Promise<string> {
  const j = { still: 1, fit: "whole", ...setOf(c, b), accent: b.main, wall: "", w: 1000, h: 1250, people: [{ look: lookFor(m), face_: face, prop }] }, f = path.join(CLIPS, `${createHash("sha1").update(version(c.world, c.kind) + JSON.stringify(j)).digest("hex").slice(0, 20)}.png`);
  if (!existsSync(f)) { await mkdir(CLIPS, { recursive: true }); await blender([{ ...j, out: f }], () => {}); } return f;
}
/** Makes the cast of a brand and a picture of each one for the Brand page. */
export async function makeCast(p: any, b: Brand, wish = "", given?: Cast) {
  if (!BLENDER) throw new Error("The 3D characters need Blender, a free program from blender.org. Install it and open the app again.");
  const c = saveCast(p.id, given ?? (await suggestCast(p, b, wish)), given ? given.by ?? "You" : "Claude"); await drawCast(p, b); return c;
}
/** A brand is ready for a story when its style is chosen and its cast is full. The app sees to it by itself. */
export async function readyCast(p: any, b: Brand, say: (t: string) => void = () => {}): Promise<Cast | null> {
  const c = castOfBrand({ id: p.id }); if (c?.off || (c && c.people.length >= FULL) || !BLENDER) return c;
  if (!c) { say("Making the characters of your brand"); return makeCast(p, b); }
  say("Adding helpers to your characters"); await editCast(p, b, { fill: true }); return castOfBrand({ id: p.id });
}
/** Fills the cast with helpers, or changes one person. Both are drawn on this computer, for free. */
export async function editCast(p: any, b: Brand, x: { fill?: boolean; i?: number; to?: any }) {
  const c = castOfBrand({ id: p.id }); if (!c) throw new Error("Make the characters first."); const next = x.fill ? fullCast(c, p) : changeOne(c, x.i!, x.to), saved = saveCast(p.id, next, c.by ?? "You");
  // Whoever did not change keeps the picture.
  for (const [i, m] of saved.people.entries()) { const old = path.join(PICS, picName(p.id, i, c)); if (c.people[i] && JSON.stringify(lookFor(m)) === JSON.stringify(lookFor(c.people[i])) && existsSync(old)) await copyFile(old, path.join(PICS, picName(p.id, i, saved))); }
  await drawCast(p, b);
}
/** Moves a brand into another world. Its people keep their names, roles and faces, and only their pictures are made again, so it costs nothing. */
export async function moveTo(p: any, b: Brand, w: any) {
  const now = saveWorld(p.id, w), c = castOfBrand({ id: p.id }); if (!c) return; saveCast(p.id, { ...c, world: now.id, kind: now.kind }, c.by ?? "You"); await drawCast(p, b);
}
export async function drawCast(p: any, b: Brand) {
  const c = castOfBrand({ id: p.id }); if (!c || !BLENDER) return; await mkdir(PICS, { recursive: true }); const does = atWork(c);
  const jobs = c.people.map((m: Member, i) => { const w = does[i], name = picName(p.id, i, c); return { name, ...setOf(c, b), mood: "neutral", seed: i + 1, n: 1, place: w.place, wall: m.wall, accent: b.main, wood: [c.wood, c.wood2], goods: JOBS[m.job ?? ""]?.goods ?? c.goods, cuts: [{ t: 0, who: 0, near: false }], people: [{ look: lookFor(m), talk: [], keys: [{ t: 0, face: w.face, prop: w.prop }] }], out: path.join(PICS, `make-${name}`) }; }).filter((j) => !existsSync(path.join(PICS, j.name)));
  if (jobs.length) try { await blender(jobs, () => {}, [600, 750]); for (const j of jobs) await copyFile(path.join(j.out, "0000.png"), path.join(PICS, j.name)); } finally { for (const j of jobs) await rm(j.out, { recursive: true, force: true }); }
  for (const f of await readdir(PICS)) if (f.startsWith(`${p.id}-`) && f.endsWith(".png") && !c.people.some((_, i) => f === picName(p.id, i, c))) await rm(path.join(PICS, f), { force: true });
}
/** True when the pictures of a cast are missing or from before people were shown at their work. */
export const castUndrawn = (p: any) => { const c = castOfBrand({ id: p.id }); return !!c && !!BLENDER && !c.off && c.people.some((_, i) => !existsSync(path.join(PICS, picName(p.id, i, c)))); };
/** Three seconds of a look with the first two people of a brand, in the place where this business works. */
export async function filmLook(c: Cast, b: Brand, film: string, still: string) {
  const does = atWork(c), a = 0, z = Math.max(1, c.people.findIndex((m) => m.part === "owner")), n = 47, me = c.people[a], you = c.people[z] ?? me, dir = `${film}-make`, other = does[z].prop === does[a].prop ? (does[a].prop === "phone" ? "cup" : "phone") : does[z].prop; await rm(dir, { recursive: true, force: true });
  const who = you === me ? [me] : [me, you], shot = { ...setOf(c, b), mood: "neutral", seed: 3, n, place: does[a].place, wall: me.wall, accent: b.main, wood: [c.wood, c.wood2], goods: c.goods, cuts: [{ t: 0, who: -1, near: false }, { t: 1.6, who: 0, near: false }], people: who.map((m, i) => ({ look: lookFor(m), talk: [], keys: i ? [{ t: 0, face: "calm", prop: other }, { t: 1, face: "happy", prop: other }] : [{ t: 0, face: "happy", prop: does[a].prop }, { t: 1.7, face: "proud", prop: does[a].prop }] })), out: dir };
  try {
    await blender([shot], () => {}, [540, 960]); await toFilm(dir, shot.cuts.map((x) => x.t), `${dir}.mp4`);
    await ff("-i", `${dir}.mp4`, "-vf", "scale=540:-2", "-an", "-c:v", "libx264", "-crf", "22", "-pix_fmt", "yuv420p", "-movflags", "+faststart", film); await ff("-ss", "0.9", "-i", film, "-frames:v", "1", "-q:v", "4", still);
  } finally { await rm(dir, { recursive: true, force: true }); await rm(`${dir}.mp4`, { force: true }); }
}
/** The people of a video, each played by one character of the brand. */
export const playersOf = (v: { scenes: Scene[]; items?: { text: string }[] }, c: Cast) => { const seen = new Map<string, { name: string; woman: boolean }>(); for (const x of v.scenes) if (x.kind === "people" && !x.off) for (const y of x.rows) { const w = whoIs(y.value); if (w && !seen.has(w.name)) seen.set(w.name, w); } return whoPlays([...seen.values()], c, (v.items ?? []).map((y) => y.text).join(" ")); };
/** The moments in a scene at which the picture changes: the camera starts a new slow move at each. */
export const movesOf = (shots: Shot[]) => { let at = 0; return shots.flatMap((s) => { const out = s.cuts.map((c) => n3(at + c.t)); at += (s.n - 1) / RATE; return out; }); };
/** How loud the voice is, for each picture of the film, compared with the loud parts of the same clip. */
export async function levelsOf(file: string): Promise<number[]> {
  const raw = `${file}-${process.pid}.pcm`, R = 7200, N = R / RATE; await ff("-i", file, "-ac", "1", "-ar", String(R), "-f", "f32le", raw);
  try { const b = readFileSync(raw), a = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~3))), out: number[] = []; for (let i = 0; i + N <= a.length; i += N) { let s = 0; for (let k = i; k < i + N; k++) s += a[k] * a[k]; out.push(Math.sqrt(s / N)); } const top = [...out].sort((x, y) => x - y)[Math.floor(out.length * 0.95)] || 1; return out.map((x) => Math.min(1, Math.max(0, x / top - 0.08))); }
  finally { await rm(raw, { force: true }); }
}
