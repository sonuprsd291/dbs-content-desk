// Videos the person shoots: what lies in the folder of a video, and taking it into the app. Files are copied, never moved or changed.
import { randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { copyFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { BINS, SHEET, SHOOT, type Bin, type Seen, type Taken, filesIn, hasShoot, keepTaken, shootDir, still, takenOf } from "./folders.ts";
import { probe } from "./media.ts";
import { type Say, addClip, addExtra, addMusic, dirOf, dropClip, orderClips, ownVoice, videoOf } from "./video.ts";
import { one } from "./db.ts";

const VIDEO = /\.(mp4|m4v|mov|webm|mkv|avi|mts|m2ts|3gp|mpe?g)$/i, SOUND = /\.(m4a|mp3|wav|aac|aiff?|caf|ogg|opus|amr|flac|qta)$/i, PHOTO = /\.(jpe?g|png|hei[cf]|webp|gif|tiff?|dng|bmp)$/i;
/** Small files that cameras and people leave beside the clips. Nobody has to be told about them. */
const SIDE = /\.(thm|lrv|lrf|xml|srt|aae|xmp|txt|md|pdf|docx?|rtf|pages|db|ini|json|url|webloc)$/i;
type Item = Seen & { bin: Bin; rel: string };
/** Every file with the part it belongs to. A video that lies beside the four folders counts as a raw clip. */
async function sorted(dir: string) {
  const files: Item[] = [], odd: string[] = [], bins = Object.entries(BINS) as [Bin, string][];
  for (const x of await filesIn(dir)) {
    const rel = path.relative(dir, x.f), top = rel.split(path.sep)[0].toLowerCase(), own = bins.find(([, n]) => n.toLowerCase() === top)?.[0], bin = own ?? "raw", name = path.basename(x.f);
    if (rel === SHEET || SIDE.test(name)) continue;
    if (VIDEO.test(name) ? bin !== "music" : SOUND.test(name) && (bin === "voice" || bin === "music")) files.push({ ...x, bin, rel });
    else if (VIDEO.test(name)) odd.push(`${name} is a video. Put it in ${BINS.raw}.`);
    else if (SOUND.test(name)) odd.push(`${name} is a sound. Put it in ${BINS.voice} or ${BINS.music}.`);
    else if (PHOTO.test(name)) odd.push(`${name} is a photo. Photos belong in Photos and clips.`);
    else if (own) odd.push(`${name} cannot be read. Save it as MP4 or MOV.`);
  }
  const rank: Bin[] = ["raw", "extra", "voice", "music"]; return { files: files.toSorted((a, b) => rank.indexOf(a.bin) - rank.indexOf(b.bin)), odd };
}
/** The same file, also when it was renamed or copied back with its old date. */
const isTaken = (x: Item, list: Taken[]) => list.some((t) => t.bin === x.bin && t.size === x.s.size && t.at === x.s.mtimeMs && (t.ino === x.s.ino || t.f === x.rel));
const entry = (x: Item, clip?: number): Taken => ({ bin: x.bin, f: x.rel, ino: x.s.ino, size: x.s.size, at: x.s.mtimeMs, ...(clip === undefined ? {} : { clip }) });

/** Four at a time, so a full camera card does not slow the computer down. */
let hands = 4; const line: (() => void)[] = [];
async function turn<T>(fn: () => Promise<T>) { if (hands) hands--; else await new Promise<void>((r) => line.push(r)); try { return await fn(); } finally { const next = line.shift(); if (next) next(); else hands++; } }
type Opened = { video: boolean; audio: boolean } | null;
const opened = new Map<string, Opened | Promise<Opened>>();
/** Each file is opened once, to see that it is whole. One that cannot be opened is tried again for a minute, because it may still be coming in. */
function open(x: Seen) {
  const k = `${x.f}|${x.s.ino}|${x.s.size}|${x.s.mtimeMs}`, was = opened.get(k); if (was !== undefined) return was;
  if (opened.size > 3000) opened.clear();
  const p = turn(() => probe(x.f)).then((m): Opened => ({ video: m.video, audio: m.audio }), () => null).then((m) => { if (m || old(x)) opened.set(k, m); else opened.delete(k); return m; });
  opened.set(k, p); return p;
}
const old = (x: Seen) => Date.now() - x.s.ctimeMs > 60_000;

/** The files that can be used now, those still coming in, and what is wrong with the others. */
async function sift(dir: string, list: Taken[], wait: boolean) {
  const { files, odd } = await sorted(dir), now = Date.now(), ready: Item[] = []; let copying = 0;
  const late = Symbol(), soon = (p: Opened | Promise<Opened>) => (wait ? p : Promise.race([p, new Promise<typeof late>((r) => setTimeout(r, 800, late).unref())]));
  const seen = await Promise.all(files.map(async (x) => (isTaken(x, list) ? true : still(x, 4, now) ? soon(open(x)) : late)));
  files.forEach((x, i) => {
    const m = seen[i], name = path.basename(x.f), picture = x.bin === "raw" || x.bin === "extra";
    if (m === true) ready.push(x); else if (m === late || (!m && !old(x))) copying++;
    else if (!m || typeof m === "symbol") odd.push(`${name} cannot be opened. It may be damaged.`);
    else if (picture && !m.video) odd.push(`${name} has no picture.`); else if (!picture && !m.audio) odd.push(`${name} has no sound.`);
    else ready.push(x);
  });
  return { ready, copying, odd };
}
/** What is new in the folder. A voice is made again as a whole, so one recording more or less makes it new. */
function news(ready: Item[], list: Taken[]) {
  const of = (b: Bin) => ready.filter((x) => x.bin === b && !isTaken(x, list)), voice = ready.filter((x) => x.bin === "voice"), had = list.filter((t) => t.bin === "voice");
  return { raw: of("raw"), extra: of("extra"), music: of("music"), voice: voice.length && (of("voice").length || had.some((t) => !voice.some((x) => isTaken(x, [t])))) ? voice : [] };
}
export type Found = { there: boolean; place: string; text: string; n: number; ready: boolean; copying: number; have: Record<Bin, number>; odd: string[] };
const count = (n: number, one: string, many = `${one}s`) => (n ? `${n} ${n === 1 ? one : many}` : "");
/** What the screens show about the folder of a video. null when there never was one. */
export async function look(id: number, wait = false): Promise<Found | null> {
  if (!hasShoot(id)) return null;
  const dir = await shootDir(id), have = { raw: 0, voice: 0, extra: 0, music: 0 }; if (!dir) return { there: false, place: "", text: "", n: 0, ready: false, copying: 0, have, odd: [] };
  const list = takenOf(id), { ready, copying, odd } = await sift(dir, list, wait), x = news(ready, list); for (const f of ready) have[f.bin]++;
  const parts = [count(x.raw.length, "clip"), x.voice.length ? "a voiceover" : "", count(x.extra.length, "extra shot"), x.music.length ? "a song" : ""].filter(Boolean), text = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0] ?? "";
  const n = x.raw.length + x.extra.length + (x.voice.length ? 1 : 0) + (x.music.length ? 1 : 0), clips = have.raw + have.extra + have.voice || videoOf(one("SELECT video FROM reels WHERE id=?", id))?.clips.length; // a song alone is not a video yet
  return { there: true, place: `${SHOOT} / ${path.basename(dir)}`, text: text && `${text.charAt(0).toUpperCase()}${text.slice(1)}`, n, ready: !!n && !copying && !!clips, copying, have, odd: odd.length > 4 ? [...odd.slice(0, 3), `${odd.length - 3} more files are left out.`] : odd };
}
/** The clips that are only shown while somebody talks. */
export const extraOf = (id: number) => takenOf(id).flatMap((t) => (t.bin === "extra" && t.clip !== undefined ? [t.clip] : []));
/** An AI voice took its place. The recording counts as new when the person films again. */
export const forgetVoice = (id: number) => { const list = takenOf(id); if (list.some((t) => t.bin === "voice")) keepTaken(id, list.filter((t) => t.bin !== "voice")); };

/** Takes everything new into the app. What was taken is written down after every file, so a stopped job goes on where it was. */
export async function takeIn(id: number, say: Say) {
  const dir = await shootDir(id); if (!dir) throw new Error("The folder is gone. Press Open the folder, and the app makes it again.");
  let list = takenOf(id); const { ready } = await sift(dir, list, true), x = news(ready, list), clips = [...x.raw, ...x.extra], keep = (next: Taken[]) => keepTaken(id, (list = next));
  await mkdir(dirOf(id), { recursive: true });
  const copy = async (f: string) => { const name = `${randomUUID()}${path.extname(f).toLowerCase()}`; await copyFile(f, path.join(dirOf(id), name), constants.COPYFILE_FICLONE); return name; };
  for (const [i, f] of clips.entries()) {
    say(`Taking in clip ${i + 1} of ${clips.length}`);
    // A new version of a file, or one that was put in another folder, takes the place of the old clip.
    const before = list.filter((t) => t.clip !== undefined && (t.f === f.rel || t.ino === f.s.ino) && !ready.some((y) => isTaken(y, [t]))), file = await copy(f.f), name = path.basename(f.f);
    let clip: number; if (f.bin === "extra") clip = await addExtra(id, file, name); else { addClip(id, file, name); clip = videoOf(one("SELECT video FROM reels WHERE id=?", id))!.clips.at(-1)!.id; }
    keep([...list.filter((t) => !before.includes(t)), entry(f, clip)]); for (const t of before) await dropClip(id, t.clip!);
  }
  if (x.voice.length) { const clip = await ownVoice(id, x.voice.map((f) => f.f), say); keep([...list.filter((t) => t.bin !== "voice"), ...x.voice.map((f) => entry(f, clip))]); }
  const song = x.music.toSorted((a, b) => b.s.ctimeMs - a.s.ctimeMs)[0]; // the one that was put in last
  if (song) { say("Taking in the song"); await addMusic(id, await copy(song.f), path.basename(song.f)); keep([...list.filter((t) => t.bin !== "music"), ...ready.filter((f) => f.bin === "music").map((f) => entry(f))]); }
  orderClips(id, ready.flatMap((f) => { const t = list.find((t) => t.clip !== undefined && t.bin !== "voice" && isTaken(f, [t])); return t ? [t.clip!] : []; }));
}
