import http, { type IncomingMessage, type ServerResponse } from "node:http";
import { BLANK } from "./cut.ts";
import { createReadStream, createWriteStream } from "node:fs";
import { copyFile, mkdir, readdir, rename, rm, stat } from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import { randomBytes } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { aiOn, checkAI, explain, keyEnd, refreshModels, removeKey, saveKey } from "./ai.ts";
import * as M from "./models.ts";
import { MEDIA, ROOT, all, insert, one, patch, run, setSetting, setting } from "./db.ts";
import { CHOICES, PARTS, PICS, castForScreen, castOfBrand, faceOfBrand, saveCast, saveFace } from "./cast.ts";
import { canFilm, castUndrawn, drawCast, editCast, makeCast, moveTo } from "./film.ts";
import { WORLDS, hiddenOf, hideWorld, ready as worldReady, saveWorld, worldsForScreen, worldsGone } from "./world.ts";
import * as W from "./site.ts";
import { BRAND, brandFile, brandOf, closeRefs, folder, folderFile, isBrandFile as isOwnFile, makeSample, readiness, saveBrand, saveRef, setFolder, thumb } from "./brand.ts";
import * as media from "./media.ts";
import { askDay, makeAhead, makeDay, planOf, productsOf, removeProduct, saveProduct, setDay } from "./plan.ts";
import * as Core from "./core.ts";
import * as L from "./learn.ts";
import { PARTS as LOOK, colours, ideaOf, partsOf } from "./look.ts";
import * as R from "./reels.ts";
import * as T from "./looks3.ts";
import { AD_TYPES, GOALS as AD_GOALS, adOf, cleanAd, hasBlank } from "./ads.ts";
import { ICON_NAMES } from "./icons.ts";
import { LOOKS, NO, POSTERS, fixPieces, keepLook, pieceWords, piecesOf } from "./posters.ts";
import * as C from "./content.ts";
import * as A from "./archive.ts";
import * as F from "./folders.ts";
import * as S from "./shoot.ts";
import { addPhoto, otherLists, photoList } from "./photos.ts";
import * as H from "./hub.ts";
import { syncAll } from "./link.ts";
import { forScreen as styleList, isStyle } from "./styles.ts";
import * as V from "./video.ts";
import { backUp, backupState, chooseBackup, due } from "./backup.ts";
import { encodeAgain, verify, type Report } from "./verify.ts";
import * as K from "./looks.ts";
import { PACES, SERVICES, currentService, hasKey, removeVoiceKey, rolesOf, saveVoiceKey, servicesFor, useService } from "./voice.ts";
import { byHand } from "./write.ts";
import { filming, markShot, toFilm } from "./prompt.ts";
import * as Q from "./claims.ts";
import { addQuestions, goodThemes, making, newName, resume, warnings, work } from "./pipeline.ts";

const PORT = Number(process.env.PORT || 4310);
const SHARE_PORT = PORT + 1;
const PUBLIC = path.join(ROOT, "public");
const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".ttf": "font/ttf", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".mp4": "video/mp4", ".jpg": "image/jpeg", ".png": "image/png", ".zip": "application/zip", ".m4a": "audio/mp4" };
const MAX_UPLOAD = 3e9;

class Bad extends Error { code: number; constructor(m: string, code = 400) { super(m); this.code = code; } }
const json = (res: ServerResponse, v: unknown, code = 200) => { res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(v)); };
async function body(req: IncomingMessage) {
  let s = ""; req.setEncoding("utf8"); // a Hindi letter can arrive in two pieces
  for await (const c of req) { s += c; if (s.length > 1e6) throw new Bad("Too much text.", 413); }
  try { return s ? JSON.parse(s) : {}; } catch { throw new Bad("Bad request."); }
}
const str = (v: unknown, max = 4000) => String(v ?? "").trim().slice(0, max);
const count = (v: unknown) => { if (v === "" || v == null) return null; const n = Number(v); if (!Number.isInteger(n) || n < 0) throw new Bad("Use whole numbers only."); return n; };

async function sendFile(req: IncomingMessage, res: ServerResponse, f: string, download = "", cache = "no-cache") {
  const s = await stat(f).catch(() => null);
  if (!s?.isFile()) throw new Bad("Not found.", 404);
  const h: Record<string, string | number> = { "content-type": TYPES[path.extname(f)] ?? "application/octet-stream", "accept-ranges": "bytes", "cache-control": cache, "x-content-type-options": "nosniff" };
  if (download) h["content-disposition"] = `attachment; filename="${download.replace(/[^\w.-]+/g, "-")}"`;
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
  let start = 0, end = s.size - 1, code = 200;
  if (m && (m[1] || m[2])) {
    if (m[1]) { start = +m[1]; if (m[2]) end = Math.min(end, +m[2]); } else start = Math.max(0, s.size - +m[2]);
    if (start > end) { res.writeHead(416, { "content-range": `bytes */${s.size}` }); return void res.end(); }
    code = 206; h["content-range"] = `bytes ${start}-${end}/${s.size}`;
  }
  h["content-length"] = end - start + 1;
  res.writeHead(code, h);
  await pipeline(createReadStream(f, { start, end }), res).catch(() => {});
}

/** No brand, folder, references, audience and niche: no post. Otherwise it would look like everyone else's. */
async function mustBeReady(profileId: number, reel = false) {
  const r = await readiness(one("SELECT * FROM profiles WHERE id=?", profileId));
  // A Reel is filmed new, so it does not wait for photos in the content folder. Everything else counts.
  const open = r.steps.filter((x) => !x.ok && !(reel && x.key === "folder"));
  if (open.length) throw new Bad(`The brand is not finished yet, so posts would come out generic. On the Brand page: ${open.map((x) => x.need.toLowerCase()).join(", ")}.`);
}
/** A clip that is already in the content folder. It is copied; the original is not touched. */
async function fromFolder(p: any, b: any) {
  await mustBeReady(p.id);
  const note = str(b.note, 200), x = await folderFile(p, String(b.path ?? ""));
  if (!note) throw new Bad("Say in a few words what the clip is about.");
  if (x?.type !== "clip") throw new Bad("That clip is no longer in the folder.");
  const name = newName(path.extname(x.path).toLowerCase());
  await copyFile(x.full, path.join(MEDIA, name));
  const id = insert("answers", { profile_id: p.id, question_id: null, kind: "clip", note, file: name });
  void work();
  return { id };
}
/** Brand steps throw plain sentences meant for the person. */
const plain = async <T>(f: () => T | Promise<T>) => { try { return await f(); } catch (e) { throw e instanceof Bad ? e : new Bad((e as Error).message); } };

async function upload(req: IncomingMessage, url: URL, profileId: number) {
  const qid = Number(url.searchParams.get("question")) || null;
  const kind = url.searchParams.get("kind") === "clip" ? "clip" : "answer";
  const note = str(url.searchParams.get("note"), 200);
  await mustBeReady(profileId);
  const q = qid ? one("SELECT * FROM questions WHERE id=? AND profile_id=?", qid, profileId) : null;
  if (kind === "answer" && !q) throw new Bad("That question is no longer there. Refresh the page.");
  if (kind === "clip" && !note) throw new Bad("Say in a few words what the clip is about.");
  if (Number(req.headers["content-length"]) > MAX_UPLOAD) throw new Bad("This file is over 3 GB. Trim it first.", 413);
  const ext = /^\.\w{2,4}$/.exec(path.extname(url.searchParams.get("name") ?? ""))?.[0].toLowerCase() ?? ".bin";
  const name = newName(ext), f = path.join(MEDIA, name);
  let size = 0;
  try {
    await pipeline(req, async function* (src) { for await (const c of src) { size += c.length; if (size > MAX_UPLOAD) throw new Bad("This file is over 3 GB. Trim it first.", 413); yield c; } }, createWriteStream(f));
    if (size < 1000) throw new Bad("The recording is empty. Please try again.");
  } catch (e) { await rm(f, { force: true }); throw e; }
  const id = insert("answers", { profile_id: profileId, question_id: q?.id ?? null, kind, note, file: name });
  if (q) patch("questions", q.id, { status: "answered" });
  void work();
  return { id };
}

const reportOf = (p: any): Report | null => (p.report ? JSON.parse(p.report) : null);
const parsePost = (p: any) => ({ ...p, ad: adOf(p), sent: H.sentOf(p.hub_sent), lines: JSON.parse(p.lines), slides: JSON.parse(p.slides), files: JSON.parse(p.files), photos: JSON.parse(p.photos), design: piecesOf(p), report: reportOf(p), warn: p.warn ? p.warn.split("\n") : [] });
const localDay = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const monday = (d: Date) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };

async function state(profileId: number, open: { reel?: number; ref?: number; learn?: string } = {}) {
  const profiles = all("SELECT * FROM profiles WHERE workspace_id=1 AND archived='' ORDER BY id");
  const p = profiles.find((x) => x.id === profileId) ?? profiles[0];
  if (!p) return { profiles: [], profile: null };
  const posted = all<{ posted_at: string }>("SELECT posted_at FROM posts WHERE profile_id=? AND status='posted' AND ad='' UNION ALL SELECT posted_at FROM reels WHERE profile_id=? AND ad='' AND stage='posted' AND posted_at IS NOT NULL", p.id, p.id);
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const s = monday(new Date()); s.setDate(s.getDate() - 7 * (7 - i));
    const e = new Date(s); e.setDate(e.getDate() + 7);
    const a = localDay(s), b = localDay(e);
    return { start: a, count: posted.filter((x) => x.posted_at >= a && x.posted_at < b).length };
  });
  const questions = all("SELECT * FROM questions WHERE profile_id=? AND status='open' ORDER BY source!='day', id", p.id), refs = L.refCards(p.id), reel = open.reel ? one("SELECT * FROM reels WHERE id=? AND profile_id=?", open.reel, p.id) : null, ref = open.ref ? one("SELECT * FROM refs WHERE id=? AND profile_id=? AND archived=''", open.ref, p.id) : null;
  return {
    profiles: profiles.map(({ id, name, color }) => ({ id, name, color })), cast: castForScreen(p), castChoices: { ...CHOICES, part: PARTS }, worlds: worldsForScreen(p), worldsGone: worldsGone(p), canFilm: canFilm(), face: faceOfBrand(p.id), draw: K.usualDraw(p.id), site: W.siteOf(p.id), looksAlone: K.alone(p.id), looks: (K.startLookOf(p.id), K.lookForScreen(p.id)), looks3: T.looks3ForScreen(p.id), teach: { organic: K.teachers(p.id, false).length, ads: K.teachers(p.id, true).length }, profile: { ...p, characters: "", guide_text: "", guide: p.guide_text.length, done: F.placeOf(p, "done"), trouble: F.folderTrouble() }, questions, refs, brand: await readiness(p), shoot: await photoList(p), products: productsOf(p.id), plan: await planOf(p),
    like: questions[0] ? closeRefs(p.id, questions[0].text, 1)[0] ?? null : null,
    answers: all("SELECT a.id, a.kind, a.note, a.status, a.step, a.error, q.title FROM answers a LEFT JOIN questions q ON q.id=a.question_id WHERE a.profile_id=? AND a.status!='done' AND a.status!='removed' ORDER BY a.id", p.id),
    posts: all("SELECT * FROM posts WHERE profile_id=? AND status!='dropped' AND archived='' ORDER BY id DESC LIMIT 400", p.id).map((x) => ({ ...parsePost(x), claims: Q.postClaims(p, x) })),
    hub: { on: H.hubOn(), linked: !!p.hub_id, look: H.lookOnly(), ...H.hubCalendar(p) }, weeks, themes: goodThemes(p.id), reels: await Promise.all(R.reelCards(p.id).map(async (x) => ({ ...x, found: lies(await found(x)) }))), skills: L.skillsOf(p.id), jobs: L.jobsOf(), backup: backupState(), results: L.results(p.id),
    rules: { now: Q.ruleOf(p), auto: Q.ruleOf({ ...p, claims: "" }), list: Object.entries(Q.RULES).map(([k, x]) => ({ k, name: x.name })) },
    reel: reel ? { ...R.reelFull(reel), claims: Q.reelClaims(p, reel, V.videoOf(reel)), gates: byHand(L.playbookOf(p.id), !!reel.ad), found: await found(reel), style: V.styleFor(reel) } : null, styles: styleList(), ref: ref ? L.refFull(ref) : null, book: L.playbookOf(p.id), adBook: L.playbookOf(p.id, true), core: Core.coreState(), look: ((l) => ({ ...l, idea: ideaOf(l), mine: Object.keys(JSON.parse(p.video_look || "{}")), parts: partsOf(l) }))(L.lookOf(p)), canFetch: L.canFetch(), lessons: L.lessonsOf(p.id), hooks: all("SELECT * FROM hooks WHERE profile_id=? ORDER BY id DESC LIMIT 100", p.id), posters: Object.entries(POSTERS).filter(([k]) => k !== "people" || C.canDrawPeople(p)).map(([k, x]) => ({ k, name: x.name, rows: x.rows, own: !!x.own, texts: !!x.rows || !!x.texts })), postLooks: Object.entries(LOOKS).filter(([k]) => k !== "people" || C.canDrawPeople(p)).map(([k, x]) => ({ k, name: x.name, line: x.line, of: x.of })), things: ICON_NAMES, ideas: R.storedIdeas(p, 12), thoughts: R.thoughtsOf(p.id), archive: A.archived(p.id), share: { on: setting("share") === "on", port: SHARE_PORT, host: lanHost() }, voices: servicesFor(p.language), tips: aiOn() ? M.forSettings().tips.length : 0, ai: aiOn(), goals: AD_GOALS,
  };
}
/** What lies in the folder of a video the person shoots. */
const found = async (r: { id: number; way: string; stage: string }) => (r.way === "film" && r.stage !== "posted" ? S.look(r.id) : null), lies = (x: S.Found | null) => x && { there: x.there, text: x.text, ready: x.ready, copying: x.copying };
const lanHost = () => Object.values(os.networkInterfaces()).flat().find((i) => i && i.family === "IPv4" && !i.internal && /^(192\.168|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(i.address))?.address ?? "";

function saveProfile(b: any, id?: number) {
  const o: Record<string, any> = {
    name: str(b.name, 80), kind: b.kind, language: b.language, 
    goal: b.goal, weekly: Number(b.weekly), is_client: b.is_client ? 1 : 0,
  };
  if (!o.name) throw new Bad("Give the profile a name.");
  if (!["service", "shop", "creator"].includes(o.kind) || !["english", "hinglish", "hindi"].includes(o.language) || !["leads", "sales", "reach"].includes(o.goal)) throw new Bad("Choose one option in each row.");
  if (!(o.weekly >= 1 && o.weekly <= 21)) throw new Bad("Posts a week must be between 1 and 21.");
  if (id) { patch("profiles", id, o); return id; }
  const made = insert("profiles", { ...o, token: randomBytes(16).toString("hex") }); F.makeHomes(); return made;
}

function editPost(post: any, b: any) {
  const o: Record<string, any> = {};
  const p = one("SELECT * FROM profiles WHERE id=?", post.profile_id);
  let redraw = false;
  if (b.step !== undefined) { try { return C.toStep(post, String(b.step)); } catch (e) { throw new Bad((e as Error).message); } }
  if (b.title !== undefined) { o.title = str(b.title, 120); redraw ||= o.title !== post.title && post.type === "reel"; }
  if (b.caption !== undefined) o.caption = str(b.caption, C.TYPES[post.type]?.drawn === false ? 5000 : 2200);
  if (b.body !== undefined) o.body = str(b.body, 20000);
  if (b.due !== undefined) { if (b.due && !DATE.test(b.due)) throw new Bad("Choose a date."); o.due = b.due; }
  if (post.status === "plan") {
    if (b.topic !== undefined) { o.topic = str(b.topic, 1300); o.title = o.topic.slice(0, 120); if (!o.topic) throw new Bad("Write the topic first."); }
    if (b.type !== undefined) { if (!Object.hasOwn(C.TYPES, b.type) || (post.ad && !AD_TYPES.includes(b.type))) throw new Bad("Unknown kind."); o.type = b.type; }
    if (b.status !== undefined) throw new Bad("Write it first.");
  }
  if (Array.isArray(b.lines)) {
    // Only the words and on/off can change; times stay as recorded.
    const old = JSON.parse(post.lines);
    if (b.lines.length !== old.length) throw new Bad("The lines changed. Refresh and try again.");
    const next = old.map((l: any, i: number) => ({ s: l.s, e: l.e, text: str(b.lines[i].text, 200), ...(b.lines[i].off ? { off: true } : {}) }));
    if (next.length && next.every((l: any) => l.off)) throw new Bad("Leave at least one line on.");
    o.lines = JSON.stringify(next); redraw ||= o.lines !== post.lines;
  }
  if (Array.isArray(b.slides)) {
    const s = b.slides.map((x: unknown) => str(x, 400)).filter(Boolean).slice(0, 10);
    if (s.length < (C.TYPES[post.type]?.min ?? 2)) throw new Bad(post.type === "carousel" ? "A carousel needs at least 2 slides." : "Write the words first.");
    o.slides = JSON.stringify(s); redraw ||= o.slides !== post.slides;
    if (C.TYPES[post.type]?.drawn) {
      // The design follows its slide too. The small texts of a slide can be changed with it.
      const was = C.designOf(post, p), sent = Array.isArray(b.design) ? b.design : was, keep = b.slides.map((x: unknown, i: number) => [str(x, 400), i] as const).filter(([t]: readonly [string, number]) => t).slice(0, 10);
      const fixed = fixPieces(keep.map(([, i]: readonly [string, number]) => ({ ...(was[i] ?? NO), ...(sent[i] ? { sub: sent[i].sub, rows: sent[i].rows } : {}) })), s, C.canDrawPeople(p)); const next = keepLook(fixed, s, post.look, C.canDrawPeople(p)); o.design = JSON.stringify(next); redraw ||= o.design !== (post.design || JSON.stringify(was));
    }
    {
      // Photos follow their slide when an empty slide is removed, also when only the words were sent.
      const pics = b.photos && typeof b.photos === "object" ? b.photos : JSON.parse(post.photos);
      const keep = b.slides.map((x: unknown, i: number) => ({ t: str(x, 400), f: pics[i] })).filter((x: any) => x.t).slice(0, 10);
      o.photos = JSON.stringify(Object.fromEntries(keep.map((x: any, i: number) => [i, String(x.f ?? "")]).filter((x: any) => x[1])));
      redraw ||= o.photos !== post.photos;
    }
  }
  if (Number.isInteger(b.at) && (b.style !== undefined || b.arts !== undefined || b.who !== undefined || b.face !== undefined)) { try { o.design = JSON.stringify(C.setPiece(post, p, b.at, b)); } catch (e) { throw new Bad((e as Error).message); } redraw ||= o.design !== post.design; }
  // One slide gets a photo or a clip from the folder, or loses it.
  if (b.photo !== undefined && Number.isInteger(b.at)) { const x = { ...JSON.parse(post.photos) }; if (b.photo) x[b.at] = str(b.photo, 500); else delete x[b.at]; o.photos = JSON.stringify(x); redraw ||= o.photos !== post.photos; }
  const changed = redraw || (o.caption !== undefined && o.caption !== post.caption) || (o.body !== undefined && o.body !== post.body);
  if (changed) {
    const a = post.answer_id ? one("SELECT * FROM answers WHERE id=?", post.answer_id) : null;
    const m = { ...post, ...o };
    const rest = [...JSON.parse(m.slides), ...pieceWords(piecesOf(m)), C.spoken(m.body)]; o.warn = (post.ad ? C.adWarn(p, adOf(post), m.title, m.caption, rest) : warnings(p, a, m.title, m.caption, rest)).join("\n");
    o.client_state = ""; o.client_note = ""; // the client approved the old version, not this one
  }
  if (redraw) { o.render = post.step === "words" ? "none" : "queued"; o.rev = post.rev + 1; }
  if (b.status !== undefined) {
    if (!["check", "kept", "posted"].includes(b.status)) throw new Bad("Unknown status.");
    if (["kept", "posted"].includes(b.status) && (hasBlank(adOf(post)) || BLANK.test([o.title ?? post.title, o.caption ?? post.caption, o.slides ?? post.slides, o.design ?? post.design, o.body ?? post.body].join(" ")))) throw new Bad("Fill in the part marked [ADD] first.");
    o.status = b.status;
    if (b.status === "posted" && post.status !== "posted") proven("posts", { ...post, ...o });
    if (b.status === "posted") o.posted_at = post.posted_at || localDay(new Date());
    else o.posted_at = null;
  }
  else if (post.status === "kept" && changed && BLANK.test([o.title ?? post.title, o.caption ?? post.caption, o.slides ?? post.slides, o.design ?? post.design, o.body ?? post.body].join(" "))) o.status = "check"; // it has a gap again, so it is not finished
  for (const k of ["views", "saves", "leads"]) if (b[k] !== undefined) o[k] = count(b[k]);
  patch("posts", post.id, o);
  if (redraw && o.render === "queued") void work();
}

const fileOf = (posts: any[], name: string) => posts.find((x) => (JSON.parse(x.files) as string[]).includes(name));
const nice = (p: any, f: string) => `${p.title || p.type}`.slice(0, 50) + path.extname(f);

/** The no-login page for one profile. The secret link is the only key. */
async function clientRoutes(req: IncomingMessage, res: ServerResponse, url: URL) {
  const [, , token, what, id] = url.pathname.split("/");
  const p = /^[0-9a-f]{32}$/.test(token ?? "") ? one("SELECT * FROM profiles WHERE token=? AND archived=''", token) : null;
  if (!p) throw new Bad("This link does not work any more. Ask for a new one.", 404);
  if (!what) return sendFile(req, res, path.join(PUBLIC, "client.html"));
  const visible = () => all("SELECT * FROM posts WHERE profile_id=? AND status='kept' AND archived='' ORDER BY id DESC", p.id);
  if (what === "media" && id) {
    if (!fileOf(visible(), id)) throw new Bad("Not found.", 404);
    return sendFile(req, res, path.join(MEDIA, id), "", "private, max-age=3600");
  }
  if (what === "state") return json(res, {
    name: p.name, color: p.color, language: p.language, ink: media.inkOn(p.color),
    questions: (await readiness(p)).ready ? all("SELECT id, text FROM questions WHERE profile_id=? AND status='open' ORDER BY id", p.id) : [],
    films: toFilm(p.id),
    posts: visible().map(parsePost).filter((x) => x.render === "ready").map(({ id, type, title, caption, body, files, client_state, client_note }) => ({ id, type, title, caption, body: type === "video" ? body : "", files, client_state, client_note })),
  });
  if (req.method !== "POST") throw new Bad("Not found.", 404);
  if (what === "shot") { // ticks, takes and stars of a video that is being filmed, nothing else
    const b = await body(req), r = filming(p.id, Number(id)), plan = r && R.reelFull(r).shots, s = plan?.shots.find((x: { n: number }) => x.n === Number(b.n)); if (!r || !s) throw new Bad("That shot is no longer there. Refresh the page.", 404);
    try { markShot(s, b); } catch (e) { throw new Bad((e as Error).message); }
    patch("reels", r.id, { shots: JSON.stringify(plan) }); return json(res, { ok: true });
  }
  if (what === "upload") return json(res, await upload(req, url, p.id));
  if (what === "posts") {
    const post = visible().find((x) => x.id === Number(id));
    if (!post) throw new Bad("This post is not there any more.", 404);
    const b = await body(req);
    if (!["approved", "change"].includes(b.state)) throw new Bad("Choose approve or change.");
    const note = str(b.note, 1000);
    if (b.state === "change" && !note) throw new Bad("Write what should change.");
    patch("posts", post.id, { client_state: b.state, client_note: b.state === "change" ? note : "" });
    return json(res, { ok: true });
  }
  throw new Bad("Not found.", 404);
}

const drawIn = (x: any) => (K.DRAWS.includes(x.draw) ? x.draw as string : undefined);
/** A pasted script without a topic is called by its first real sentence. */
const titleOf = (t: string) => { const x = t.split("\n").map((y) => y.replace(/^\W*(HOOK|SCRIPT|ON SCREEN|OPENING|STORY|AD|CTA)\b\W*:?\s*/i, "").replace(/^[\s"“”'*#\-\[\d.:s\]]+|["“”*]+$/g, "").trim()).find((y) => /\p{L}/u.test(y)) ?? ""; return x.length > 80 ? `${x.slice(0, 80).replace(/\s+\S*$/, "")}…` : x; };
const DATE = /^\d{4}-\d{2}-\d{2}$/, wayOf = (x: any) => (R.WAYS.includes(x.way) ? x.way as string : undefined);
/** The last choice in a list is where the next video starts. */
const lastWay = (p: any, list: { way?: string }[]) => { const x = list.findLast((x) => x.way); if (x) R.choseWay(p.id, x.way!); };
/** What the person said about a new ad. A mistake in it is shown in plain words. */
const newAd = (x: any) => { try { return cleanAd(x); } catch (e) { throw new Bad(explain(e)); } };
/** The words of an ad, another version of it, for a Reel and a post. Answers null when something else was asked. */
/** The facts and promises of a post or Reel. Null when its trade has no rules. */
const claimsOf = (table: "posts" | "reels", row: any) => { const p = one("SELECT * FROM profiles WHERE id=?", row.profile_id); return table === "reels" ? Q.reelClaims(p, row, V.videoOf(row)) : Q.postClaims(p, row); };
const proven = (table: "posts" | "reels", row: any) => { if (claimsOf(table, row)?.open) throw new Bad(Q.STOP); };
async function adAction(table: "posts" | "reels", row: any, action: string, b: any) {
  if (action === "ad") { await plain(() => C.editAd(table, row.id, b)); return { ok: true }; }
  if (action === "claim") { await plain(async () => Q.answer(table, row, claimsOf(table, row)?.list ?? [], b)); return { ok: true }; }
  if (action === "opening") return { id: await plain(() => C.otherOpening(table, row.id, Number(b.n))) };
  return null;
}
async function newReels(p: any, b: any) {
  const list = (Array.isArray(b.list) ? b.list : [b]).slice(0, 20).map((x: any) => ({ topic: str(x.topic, 300) || titleOf(str(x.script, 20000)), skill_id: Number(x.skill_id) || null, ref_id: Number(x.ref_id) || null, page: str(x.page, 60), date: DATE.test(x.date ?? "") ? x.date : "", notes: str(x.notes, 2000), way: wayOf(x), draw: drawIn(x), script: str(x.script, 20000), ad: x.ad ? newAd(x.ad) : null }));
  if (!list.length || list.some((x: any) => !x.topic)) throw new Bad("Write the topic first.");
  if (b.write) await mustBeReady(p.id, true);
  const ids = list.map((x: any) => R.addReel(p, x)); lastWay(p, list);
  if (b.write) await start(ids[0], "script", "");
  return { ids };
}
const think = (id: number) => L.job(`think:${id}`, "Thinking about your idea, about a minute", () => R.think(id));
/** Without Claude a step is done at once. With Claude it runs in the background and the screen shows it. */
async function start(id: number, step: R.Step, how: string) {
  if (L.busy(`reel:${id}`)) throw new Bad("Something is already being made for this Reel.");
  if (aiOn()) L.job(`reel:${id}`, R.LABEL[step], () => R.doStep(id, step, how)); else await plain(() => R.doStep(id, step, how));
}
/** Date and time are saved here, then everything goes to Marketing Hub in the background. */
function schedule(table: "posts" | "reels", row: any, b: any) {
  const date = str(b.date, 10), time = str(b.time, 5), key = `${table === "reels" ? "reel" : "post"}:${row.id}`;
  if (!DATE.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Bad("Choose the date and the time.");
  if (`${date}T${time}` <= new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 16)) throw new Bad("That time has passed. Choose a later one.");
  if (!need("profiles", row.profile_id).hub_id) throw new Bad("Link this profile to a Marketing Hub client first.");
  const sent = H.sentOf(row.hub_sent); if (sent && !sent.full && !sent.again) throw new Bad("It is already in Marketing Hub. Change it there."); if (sent?.status === "published") throw new Bad("It is already posted.");
  const report = table === "reels" ? V.videoOf(row)?.report : reportOf(row); if (report?.problems.some((x) => !report.kept?.includes(x.code))) throw new Bad("The check found something in this video. Fix it, or choose Keep anyway, then send it.");
  if (BLANK.test(table === "posts" ? [row.title, row.caption, row.slides, row.design, row.body].join(" ") : C.captionOf(row.script))) throw new Bad("Fill in the part marked [ADD] first.");
  proven(table, row); if (L.busy(key)) throw new Bad("Wait until it is finished.");
  L.job(key, "Sending it to Marketing Hub", async () => { await C.sendOn(table, row.id, date, time, L.step(key)); patch(table, row.id, table === "reels" ? { date, at_time: time, stage: "scheduled" } : { due: date, at_time: time }); }, false);
}
async function editReel(r: any, action: string, b: any) {
  const id = r.id, asAd = await adAction("reels", r, action, b); if (asAd) return asAd;
  if (b.script !== undefined) { const t = str(b.script, 20000); if (b.mine) { if (!t.trim()) throw new Bad("Paste your script first."); if (R.STAGES.indexOf(r.stage) >= 2) throw new Bad("This script is approved already. Change it on its page."); patch("reels", id, { mine: 1 }); } R.save(id, t); }
  if (action === "video") return editVideo(r, b);
  if (action === "shoot") return editShoot(r, b);
  if (action === "make") {
    if (!(b.step in R.LABEL)) throw new Bad("Unknown step.");
    await mustBeReady(r.profile_id, true);
    const how = str(b.how, 1000);
    if (b.step !== "script" && !one("SELECT script FROM reels WHERE id=?", id)!.script) throw new Bad("Write the script first.");
    // A shot plan costs credit. A Reel with an AI voice never uses one, and a script that still changes makes it out of date.
    if (b.step === "shots" && r.way === "voice") throw new Bad("This Reel uses an AI voice, so there is nothing to film.");
    if (b.step === "shots" && R.STAGES.indexOf(r.stage) < 2) throw new Bad("Approve the script first. Then the shots are planned once.");
    if (b.step === "shots" && !r.way) throw new Bad("Choose how to make this Reel first.");
    if (b.step === "change" && !how) throw new Bad("Say what should change.");
    if (how) insert(b.remember ? "lessons" : "asks", { profile_id: r.profile_id, text: how.slice(0, 400) });
    await start(id, b.step, how); return { ok: true };
  }
  const cur = R.reelFull(one("SELECT * FROM reels WHERE id=?", id)), o: Record<string, any> = {};
  if (action === "hub") {
    if (r.ad) throw new Bad("An ad is not posted. It runs in Meta Ads Manager.");
    if (!["edited", "scheduled"].includes(r.stage) || !cur.video?.at) throw new Bad("Make the video first.");
    if (cur.video?.stale) throw new Bad("Make the video again first."); schedule("reels", r, b); return { ok: true };
  }
  if (action === "scores") { // the person's own check
    const gates = byHand(L.playbookOf(r.profile_id), !!r.ad).map((g) => ({ name: g.name, max: g.max, score: b.yes?.includes(g.name) ? g.max : 0, fix: b.yes?.includes(g.name) ? "" : g.test }));
    patch("reels", id, { viral: JSON.stringify({ by: "you", at: new Date().toISOString(), gates }) }); return { ok: true };
  }
  if (action === "shot") {
    const s = cur.shots?.shots.find((x) => x.n === Number(b.n)); if (!s) throw new Bad("That shot is no longer there. Refresh the page.");
    try { markShot(s, b); } catch (e) { throw new Bad((e as Error).message); }
    for (const k of ["clip", "time", "size", "angle", "move", "scene", "action", "comp", "light", "line", "text", "props"] as const) if (b[k] !== undefined) s[k] = str(b[k], 1000);
    patch("reels", id, { shots: JSON.stringify(cur.shots) }); return { ok: true };
  }
  if (b.topic !== undefined) { o.topic = str(b.topic, 300); if (!o.topic) throw new Bad("Write the topic first."); }
  if (b.edit !== undefined) o.edit = str(b.edit, 20000);
  if (b.notes !== undefined) o.notes = str(b.notes, 2000);
  if (b.page !== undefined) o.page = str(b.page, 60);
  if (b.date !== undefined) { if (b.date && !DATE.test(b.date)) throw new Bad("Choose a date."); o.date = b.date; }
  if (b.url !== undefined) { o.url = str(b.url, 400); if (o.url && !/^https?:\/\/\S+$/.test(o.url)) throw new Bad("The link should start with https://"); }
  if (b.buffer !== undefined) o.buffer = b.buffer ? 1 : 0;
  for (const [k, t] of [["skill_id", "skills"], ["ref_id", "refs"]]) if (b[k] !== undefined) { const v = Number(b[k]) || null; if (v && need(t, v).profile_id !== r.profile_id) throw new Bad("Not found.", 404); o[k] = v; }
  for (const k of ["views", "saves", "leads"]) if (b[k] !== undefined) o[k] = count(b[k]);
  if (b.way !== undefined) {
    if (!wayOf(b)) throw new Bad("Choose how to make it."); if (L.busy(`reel:${id}`)) throw new Bad("Wait until it is finished.");
    if (b.way === "film" && R.aiVoice(cur.video)) throw new Bad("Take the AI voice out first."); o.way = b.way; R.choseWay(r.profile_id, b.way);
    if (b.way === "voice" && r.stage === "shot" && !R.aiVoice(cur.video)) o.stage = "approved"; // filmed, but the voice is still to come
  }
  if (b.draw !== undefined && b.draw !== K.drawOf({ ...r, way: "voice" })) {
    if (!drawIn(b)) throw new Bad("Choose 3D characters or motion graphics."); if (L.busy(`reel:${id}`)) throw new Bad("Wait until it is finished."); if (r.stage === "posted") throw new Bad("This one is already posted.");
    o.draw = b.draw; R.choseDraw(r.profile_id, b.draw); V.outdate(id); if (cur.video?.at && R.STAGES.indexOf(r.stage) >= 4) o.stage = "shot";
  }
  if (b.stage !== undefined) {
    const at = R.STAGES.indexOf(b.stage); if (at < 0) throw new Bad("Unknown stage.");
    if (at >= 2 && at > R.STAGES.indexOf(r.stage)) {
      if (!cur.script) throw new Bad("Write the script first.");
      if (BLANK.test(cur.script)) throw new Bad("Fill in the part marked [ADD] first.");
    }
    if (b.stage === "posted" && r.ad && hasBlank(adOf(r))) throw new Bad("Fill in the part marked [ADD] in the words of the ad first.");
    if (b.stage === "scheduled" && !(o.date ?? r.date)) throw new Bad("Choose the date first."); if (["scheduled", "posted"].includes(b.stage) && b.stage !== r.stage) proven("reels", { ...r, ...o });
    o.stage = b.stage; o.posted_at = b.stage === "posted" ? r.posted_at || localDay(new Date()) : null;
  }
  patch("reels", id, o);
  if (["way", "stage", "date", "topic"].some((k) => b[k] !== undefined)) await F.keepShoot(id); // the folder is there as soon as the script is approved
  return { ok: true, folder: (b.way === "film" || (b.stage === "approved" && r.way === "film")) && !!(await F.shootDir(id)) };
}
/** The folder of a video the person shoots: open it, or edit what lies in it. */
async function editShoot(r: any, b: any) {
  const id = r.id, key = `reel:${id}`;
  if (r.way !== "film") throw new Bad("This one is made with AI. Choose I shoot it first."); if (R.STAGES.indexOf(r.stage) < 2) throw new Bad("Approve the script first. Then the folder is made.");
  if (b.open) {
    const dir = await plain(() => F.openShoot(id)); if (!dir) throw new Bad("The folder could not be made.");
    await media.sh("open", ["-a", "Finder", dir]); return { ok: true };
  }
  if (r.stage === "posted") throw new Bad("This one is already posted."); if (L.busy(key)) throw new Bad("Something is already being made for this Reel.");
  await mustBeReady(r.profile_id, true);
  const x = await S.look(id, true); if (!x?.there) throw new Bad("The folder is gone. Press Open the folder, and the app makes it again.");
  if (x.copying) throw new Bad("Some files are still coming in. Wait a moment."); if (!x.n) throw new Bad("There is nothing new in the folder.");
  if (!x.ready) throw new Bad(`Put your clips in ${F.BINS.raw} first.`);
  L.job(key, "Taking in what you shot", async () => {
    try { await S.takeIn(id, L.step(key)); if (R.STAGES.indexOf(r.stage) < 3) patch("reels", id, { stage: "shot" }); await V.makeShot(id, S.extraOf(id), L.step(key)); } finally { R.settle(id); }
  }, false); return { ok: true };
}
const lookIn = (pid: number, id: any) => { const x = K.looksOf(pid).find((y) => y.id === Number(id)); if (!x) throw new Bad("That look is not there any more.", 404); return x; };
/** The motion graphics looks of a business. Claude is asked once for new looks, the previews are made on this Mac. */
/** Claude joins what the references share, and this Mac makes the previews. */
const showLooks = (p: any) => async (ids: number[]) => { for (const [i, id] of ids.entries()) await V.lookPreview(p, id, (t) => L.step(`looks:${p.id}`)(ids.length > 1 ? `${t}, ${i + 1} of ${ids.length}` : t)); };
const startLooks = (p: any, ad: boolean) => L.job(`looks:${p.id}`, "Claude looks for what your references share", async () => showLooks(p)(await K.makeLooks(p, ad)));
/** When enough new references are studied, new looks are made without anybody asking. One business at a time, never while something else runs, and after a problem not again for a day. */
const triedLooks = new Map<string, number>();
async function keepLooking(now = Date.now()) {
  if (Object.values(L.jobsOf()).some((j) => j.busy)) return;
  const old = all("SELECT * FROM profiles WHERE archived='' ORDER BY id").find((p) => K.oldPreviews(p)); // free, on this Mac
  if (old) { K.drawnNow(old); L.job(`looks:${old.id}`, "Your looks get your new branding", () => showLooks(old)(K.looksOf(old.id).map((x) => x.id))); return; }
  // Pictures of the characters at their work, and the 3D looks, are drawn on this Mac too. One business at a time, and after a problem not again for a day.
  const next = all("SELECT * FROM profiles WHERE archived='' ORDER BY id").find((p) => now - (triedLooks.get(`3:${p.id}`) ?? 0) > 24 * 3600_000 && (castUndrawn(p) || T.oldPreviews3(p)));
  if (next) { triedLooks.set(`3:${next.id}`, now); L.job(`looks3:${next.id}`, "Filming your characters", async () => { await drawCast(next, brandOf(next)); if (T.oldPreviews3(next)) { T.startLooks3(next.id); await show3(next)(T.looks3Of(next.id).map((x) => x.id)); T.drawnNow3(next); } triedLooks.delete(`3:${next.id}`); }); return; }
  if (!aiOn()) return;
  for (const p of all("SELECT * FROM profiles WHERE archived='' ORDER BY id")) for (const ad of [false, true]) {
    const key = `${p.id}:${ad}`; if (now - (triedLooks.get(key) ?? 0) < 24 * 3600_000 || !K.looksDue(p.id, ad)) continue;
    if (!(await mustBeReady(p.id, true).then(() => true, () => false))) continue;
    triedLooks.set(key, now); startLooks(p, ad); return;
  }
}
const show3 = (p: any) => async (ids: number[]) => { for (const [i, id] of ids.entries()) { L.step(`looks3:${p.id}`)(ids.length > 1 ? `Filming the previews, ${i + 1} of ${ids.length}` : "Filming the preview"); await T.look3Preview(p, id); } };
const look3In = (pid: number, id: any) => { const x = T.looks3Of(pid).find((y) => y.id === Number(id)); if (!x) throw new Bad("That look is not there any more.", 404); return x; };
/** The 3D looks: all on this Mac, never with Claude. */
async function editLooks3(p: any, b: any) {
  const key = `looks3:${p.id}`; if (b.usual) { patch("profiles", p.id, { look3_id: look3In(p.id, b.usual).id }); return { ok: true }; }
  if (L.busy(key)) throw new Bad("Looks are being filmed. Wait a moment.");
  if (b.drop) { await plain(async () => T.dropLook3(p.id, look3In(p.id, b.drop).id)); return { ok: true }; }
  if (!canFilm()) throw new Bad("3D characters need Blender. It is free, from blender.org."); if (!castOfBrand(p)) throw new Bad("Make your characters first. The previews show them.");
  if (!b.more && !b.preview) throw new Bad("Unknown step."); const ids = b.more ? await plain(async () => T.moreLooks3(p)) : b.preview === "all" ? T.looks3Of(p.id).map((x) => x.id) : [look3In(p.id, b.preview).id];
  L.job(key, "Filming the previews", async () => { await show3(p)(ids); if (b.preview === "all") T.drawnNow3(p); }); return { ok: true };
}
async function editLooks(p: any, b: any) {
  const key = `looks:${p.id}`; if (typeof b.alone === "boolean") { K.setAlone(p.id, b.alone); return { ok: true }; } if (b.usual) { patch("profiles", p.id, { look_id: lookIn(p.id, b.usual).id }); return { ok: true }; }
  if (L.busy(key)) throw new Bad("Looks are being made. Wait a moment.");
  if (b.drop) { await plain(async () => K.dropLook(p.id, Number(b.drop))); return { ok: true }; }
  const show = showLooks(p);
  if (b.preview) { const ids = b.preview === "all" ? K.looksOf(p.id).map((x) => x.id) : [lookIn(p.id, b.preview).id]; L.job(key, "Making the preview", () => show(ids)); return { ok: true }; }
  if (!b.make) throw new Bad("Unknown step."); if (!aiOn()) throw new Bad("This needs Claude. Turn it on in Settings."); await mustBeReady(p.id, true);
  if (K.teachers(p.id, !!b.ad).length < K.SHARE) throw new Bad("Save and study at least two references first. A look is made from what they share.");
  startLooks(p, !!b.ad); return { ok: true };
}
/** Cutting the filmed clips. It takes minutes, so it always runs in the background. */
async function editVideo(r: any, b: any) {
  const id = r.id, key = `reel:${id}`;
  if (b.open) return { url: await plain(() => V.openEditor(id)) };
  const then = (fn: () => Promise<any>) => async () => { try { await fn(); } finally { R.settle(id); } };
  if (L.busy(key)) throw new Bad("Something is already being made for this Reel.");
  if (b.dropClip) { if (V.isVoice(id, Number(b.dropClip))) { patch("reels", id, { way: "film" }); R.choseWay(r.profile_id, "film"); } await V.dropClip(id, Number(b.dropClip)); R.settle(id); await F.keepShoot(id); return { ok: true }; }
  if (b.putBack) { await V.putBack(id, Number(b.putBack)); R.settle(id); return { ok: true }; }
  if (b.style !== undefined) {
    const pick = str(b.style, 20); if (r.way !== "film") throw new Bad("Editing styles are for videos you film."); if (r.stage === "posted") throw new Bad("This one is already posted."); if (!["auto", "brand"].includes(pick) && !isStyle(pick)) throw new Bad("Choose a style.");
    await plain(async () => V.setStyle(id, pick, undefined, !!b.usual));
    // The clips are read and the lines are chosen already, so only the look is made again. This costs no Claude credit.
    if (V.planned(id)) L.job(key, "Making the video in this style", then(() => V.finish(id, undefined, undefined, L.step(key)))); return { ok: true, making: V.planned(id) };
  }
  if (b.look !== undefined) {
    if (r.stage === "posted") throw new Bad("This one is already posted."); if (K.drawOf(r) !== "motion") throw new Bad("Looks are for motion graphics."); const look = lookIn(r.profile_id, b.look);
    patch("reels", id, { look_id: look.id }); if (b.usual) patch("profiles", r.profile_id, { look_id: look.id });
    // The scenes are planned already, so only the drawing is made again. This costs no Claude credit.
    const v = V.videoOf(r), again = !!v?.at && !v.stale && v.lookId !== look.id; if (again) L.job(key, "Making the video in this look", then(() => V.finish(id, undefined, undefined, L.step(key)))); return { ok: true, making: again };
  }
  if (b.look3 !== undefined) {
    if (r.stage === "posted") throw new Bad("This one is already posted."); if (K.drawOf(r) !== "people") throw new Bad("These looks are for 3D characters."); const was = T.chosenLook3(r).id, look = look3In(r.profile_id, b.look3);
    patch("reels", id, { look3_id: look.id }); if (b.usual) patch("profiles", r.profile_id, { look3_id: look.id });
    const v = V.videoOf(r), again = !!v?.at && !v.stale && was !== look.id; if (again) L.job(key, "Filming the video in this look", then(() => V.finish(id, undefined, undefined, L.step(key)))); return { ok: true, making: again };
  }
  if (b.dropMusic) { await V.dropMusic(id); R.settle(id); return { ok: true }; }
  if (typeof b.tune === "boolean") {
    // Only the sound changes, so a finished video is made again by itself, without Claude.
    const was = V.videoOf(r); if (!was) throw new Bad("Add your clips or a voice first."); V.setTune(id, b.tune);
    if (was.at && !was.stale) L.job(key, "Making the video again", then(() => V.finish(id, undefined, undefined, L.step(key)))); return { ok: true };
  }
  if (b.voice) {
    await mustBeReady(r.profile_id, true);
    const text = str(b.voice.text, 3000), name = str(b.voice.name, 60), api = str(b.voice.api, 20);
    if (!text) throw new Bad("Write the words to speak first."); if (BLANK.test(text)) throw new Bad("Fill in the [ADD: ...] parts first."); 
    if (!Object.hasOwn(SERVICES, api)) throw new Bad("Choose a voice service."); if (!hasKey(api)) throw new Bad(`Add your ${SERVICES[api].name} key in Settings first.`);
    if (!SERVICES[api].voices(one("SELECT language FROM profiles WHERE id=?", r.profile_id).language).some((x) => x[0] === name)) throw new Bad("Choose a voice.");
    const roles = rolesOf(text), ok = SERVICES[api].voices(one("SELECT language FROM profiles WHERE id=?", r.profile_id).language).map((x) => x[0]);
    const cast = roles.length ? Object.fromEntries(roles.map((x) => { const v = str(b.voice.cast?.[x] ?? name, 60); if (!ok.includes(v)) throw new Bad(`Choose a voice for ${x}.`); return [x, v]; })) : undefined;
    // It takes the place of a voice the person recorded. Their file stays in the folder and is found again when they go back to filming.
    L.job(key, cast ? "Making the voices" : "Making the voice", then(async () => { const own = V.voiceApi(id) === "own" ? V.videoOf(r)?.clips.find((c) => c.voice)?.tidy?.file : ""; await V.makeVoice(id, text, api, name, L.step(key), cast); S.forgetVoice(id); if (own) await rm(path.join(V.dirOf(id), own), { force: true }); })); return { ok: true };
  }
  if ((b.hear || b.again !== undefined || b.pace) && V.voiceApi(id) === "own") throw new Bad("This is your own voice. Record it again and put the new file in the folder.");
  if (b.hear) { L.job(key, "Listening to every line", () => V.checkVoice(id, L.step(key))); return { ok: true }; }
  if (b.again !== undefined) {
    const n = Number(b.again); if (!Number.isInteger(n) || n < 0) throw new Bad("Choose a line.");
    const api = V.voiceApi(id); if (!hasKey(api)) throw new Bad(`Add your ${SERVICES[api].name} key in Settings first.`);
    L.job(key, "Saying that line again", then(() => V.sayAgain(id, n, L.step(key)))); return { ok: true };
  }
  if (b.pace) { if (!Object.hasOwn(PACES, b.pace)) throw new Bad("Unknown speed."); L.job(key, "Setting the speed and the pauses", then(() => V.setPace(id, b.pace, L.step(key)))); return { ok: true }; }
  if (b.keepProblems) { V.keepProblems(id); return { ok: true }; }
  if (b.look2) { if (!V.videoOf(r)?.at) throw new Bad("Make the video first."); L.job(key, "Checking the video", () => V.checkVideo(id, L.step(key))); return { ok: true }; }
  if (b.fixProblems) { L.job(key, "Fixing the video", then(() => V.fixVideo(id, L.step(key)))); return { ok: true }; }
  if (b.weak !== undefined) {
    const n = Number(b.weak), how = str(b.answer, 10); if (!Number.isInteger(n) || !["shorten", "keep", "card"].includes(how)) throw new Bad("Choose what to do.");
    if (how !== "keep" && r.stage === "posted") throw new Bad("This one is already posted.");
    const again = await plain(async () => V.answerWeak(id, n, how as "shorten" | "keep" | "card")); if (again) L.job(key, "Making the video again", then(() => V.finish(id, undefined, undefined, L.step(key)))); return { ok: true };
  }
  if (b.hand) { L.job(key, "Making the video from the editor", then(() => V.fromEditor(id, L.step(key)))); return { ok: true }; }
  if (b.save) {
    V.change(id, { say: Array.isArray(b.say) ? b.say.map((x: any) => str(x, 120)).filter(Boolean).slice(0, 12) : undefined, hook: str(b.hook, 90), ask: str(b.ask, 120), items: (Array.isArray(b.items) ? b.items : []).slice(0, 500).map((x: any) => ({ id: str(x.id, 20), text: str(x.text, 300), off: !!x.off })), scenes: Array.isArray(b.scenes) ? b.scenes.map(Number) : undefined });
    L.job(key, "Making the video again", then(() => V.finish(id, undefined, undefined, L.step(key)))); return { ok: true };
  }
  await mustBeReady(r.profile_id, true);
  const how = str(b.how, 1000); if (b.how !== undefined && !how) throw new Bad("Say what should change.");
  if (how) insert(b.remember ? "lessons" : "asks", { profile_id: r.profile_id, text: how.slice(0, 400) });
  L.job(key, "Reading your clips", then(() => (r.way === "film" && !how ? V.makeShot(id, S.extraOf(id), L.step(key)) : V.make(id, how, L.step(key))))); return { ok: true };
}
async function clipUpload(req: IncomingMessage, url: URL) {
  const r = need("reels", Number(url.searchParams.get("reel"))), name = str(url.searchParams.get("name"), 120), ext = path.extname(name).toLowerCase(), music = url.searchParams.get("kind") === "music";
  if (!(music ? [".mp3", ".m4a", ".wav", ".aac"] : [".mp4", ".mov", ".m4v", ".webm"]).includes(ext)) throw new Bad(music ? "Choose a music file: MP3, M4A or WAV." : "Choose a video file.");
  if (L.busy(`reel:${r.id}`)) throw new Bad("Wait until it is finished.");
  if (Number(req.headers["content-length"]) > MAX_UPLOAD) throw new Bad("This file is over 3 GB. Trim it first.", 413);
  await mkdir(V.dirOf(r.id), { recursive: true });
  const file = newName(ext), f = path.join(V.dirOf(r.id), file); let size = 0;
  try {
    await pipeline(req, async function* (src) { for await (const c of src) { size += c.length; if (size > MAX_UPLOAD) throw new Bad("This file is over 3 GB. Trim it first.", 413); yield c; } }, createWriteStream(f));
    const p = await media.probe(f).catch(() => null);
    if (!(music ? p?.audio : p?.video)) throw new Bad(`We could not open ${name}. It may be damaged. Choose another file.`);
    // A long upload can end while the video is being made. It waits, so the clip is not lost when that video is saved.
    while (L.busy(`reel:${r.id}`)) await new Promise((ok) => setTimeout(ok, 500));
    if (!one("SELECT 1 FROM reels WHERE id=?", r.id)) throw new Bad("This Reel was deleted meanwhile.", 404);
  } catch (e) { await rm(f, { force: true }); throw e; }
  if (music) await V.addMusic(r.id, file, name); else V.addClip(r.id, file, name);
  R.settle(r.id);
  return { ok: true };
}
/** A video, or up to six screenshots sent one by one, for a reference. */
async function refVideo(req: IncomingMessage, url: URL) {
  const r = need("refs", Number(url.searchParams.get("ref"))), ext = path.extname(str(url.searchParams.get("name"), 200)).toLowerCase(), pic = [".jpg", ".jpeg", ".png", ".webp"].includes(ext);
  if (!pic && ![".mp4", ".mov", ".m4v", ".webm"].includes(ext)) throw new Bad("Choose a video, or screenshots in JPG or PNG.");
  if (L.busy(`ref:${r.id}`)) throw new Bad("It is being studied. Wait until that is done.");
  const n = Math.min(5, Math.max(0, Number(url.searchParams.get("n")) || 0)), of = Math.min(6, Math.max(1, Number(url.searchParams.get("of")) || 1));
  const f = path.join(L.REFS, pic ? `${r.id}-up${n}${ext}` : `${r.id}.mp4`), cap = pic ? 30e6 : 600e6; let size = 0;
  const tmp = `${f}.${newName("")}.new`; // the video that is there stays until the new one is complete
  try {
    await pipeline(req, async function* (src) { for await (const c of src) { size += c.length; if (size > cap) throw new Bad(pic ? "This picture is over 30 MB." : "This video is over 600 MB.", 413); yield c; } }, createWriteStream(tmp));
    if (!pic && !(await media.probe(tmp).catch(() => null))?.video) throw new Bad("We could not open this video. It may be damaged. Choose another file.");
    if (L.busy(`ref:${r.id}`)) throw new Bad("It is being studied. Wait until that is done.");
    if (!one("SELECT 1 FROM refs WHERE id=?", r.id)) throw new Bad("This reference was deleted meanwhile.", 404);
    await rename(tmp, f);
  } catch (e) { await rm(tmp, { force: true }); throw e; }
  if (pic) {
    if (n + 1 < of) return { ok: true };
    const all = (await readdir(L.REFS)).filter((x) => x.startsWith(`${r.id}-up`)).sort().map((x) => path.join(L.REFS, x));
    try { await L.shotsToSheet(r.id, all); } catch { throw new Bad("We could not open these pictures."); } finally { for (const x of all) await rm(x, { force: true }); }
    if (aiOn()) L.startStudy(r.id);
  } else { patch("refs", r.id, { video: f, facts: "", words: "" }); L.startStudy(r.id); }
  return { ok: true };
}

async function api(req: IncomingMessage, res: ServerResponse, url: URL) {
  const [, , what, idText, action] = url.pathname.split("/");
  const id = Number(idText);
  if (req.method === "GET") {
    if (what === "state") return json(res, await state(Number(url.searchParams.get("profile")), { reel: Number(url.searchParams.get("reel")) || 0, ref: Number(url.searchParams.get("ref")) || 0 }));
    if (what === "photolists") return json(res, { lists: otherLists() });
    if (what === "folder") {
      const p = need("profiles", Number(url.searchParams.get("profile")));
      if (idText === "thumb") { const t = await thumb(p, str(url.searchParams.get("f"), 2000)); if (!t) throw new Bad("Not found.", 404); return sendFile(req, res, t, "", "private, max-age=3600"); }
      return json(res, { items: (await folder(p, true)).items.filter((x) => x.type === url.searchParams.get("type")).slice(0, 200).map((x) => x.path) });
    }
    if (what === "settings") {
      const l = media.kitReady() ? await media.locales() : { supported: [], installed: [] };
      const month = "strftime('%Y-%m',u.created_at,'localtime')", now = `${month}=strftime('%Y-%m','now','localtime')`, sum = "COUNT(*) n, COALESCE(SUM(u.usd),0) usd";
      const usage = {
        month: one(`SELECT ${sum} FROM ai_usage u WHERE ${now}`), work: all(`SELECT u.purpose, ${sum} FROM ai_usage u WHERE ${now} GROUP BY u.purpose ORDER BY usd DESC`),
        profiles: all(`SELECT CASE WHEN u.profile_id IS NULL THEN 'Every client' ELSE COALESCE(p.name,'Deleted profile') END name, ${sum} FROM ai_usage u LEFT JOIN profiles p ON p.id=u.profile_id WHERE ${now} GROUP BY u.profile_id ORDER BY usd DESC`),
        months: all(`SELECT ${month} month, ${sum} FROM ai_usage u GROUP BY 1 ORDER BY 1 DESC LIMIT 12`),
        videos: all(`SELECT r.id, r.topic, json_extract(NULLIF(r.video,''),'$.hook') hook, p.name, ${sum} FROM ai_usage u JOIN reels r ON u.made_for='reel:' || r.id LEFT JOIN profiles p ON p.id=r.profile_id GROUP BY r.id ORDER BY r.id DESC LIMIT 100`),
        last: all("SELECT u.purpose, u.input, u.output, u.usd, u.created_at || 'Z' at, CASE WHEN u.profile_id IS NULL THEN 'Every client' ELSE COALESCE(p.name,'Deleted profile') END name FROM ai_usage u LEFT JOIN profiles p ON p.id=u.profile_id ORDER BY u.id DESC LIMIT 50"),
      };
      return json(res, { locales: l, ai: aiOn(), models: aiOn() ? M.forSettings() : null, key: keyEnd(), voice: { use: currentService(), list: servicesFor("hinglish").map(({ id, name, key }) => ({ id, name, key })) }, usage, share: setting("share") === "on" });
    }
    throw new Bad("Not found.", 404);
  }
  if (what === "core") {
    const b = await body(req), go = (page = "") => L.job("core", page ? "Reading the page" : "Reading what is new", () => Core.refresh(L.step("core"), page));
    return json(res, await plain(() => {
      if (b.every !== undefined) Core.setEvery(Number(b.every));
      else if (b.rule) Core.setRule(str(b.rule, 40), str(b.set, 10));
      else if (b.now || /^https?:\/\/\S+$/i.test(str(b.teach, 2000))) { if (!aiOn()) throw new Bad("This needs Claude. Turn it on in Settings."); if (L.busy("core")) throw new Bad("It is still reading. Try again in a minute."); go(b.now ? "" : W.address(str(b.teach, 2000)).href); }
      else Core.teach(str(b.teach, 2000), str(b.kind, 20) || "all");
      return { ok: true };
    }));
  }
  if (what === "upload") return json(res, await upload(req, url, need("profiles", Number(url.searchParams.get("profile"))).id));
  if (what === "clip") return json(res, await arriving(() => clipUpload(req, url)));
  if (what === "refvideo") return json(res, await arriving(() => refVideo(req, url)));
  if (what === "photo") return json(res, await plain(() => addPhoto(req, need("profiles", Number(url.searchParams.get("profile"))), str(url.searchParams.get("shot"), 100), str(url.searchParams.get("name"), 200))));
  if (what === "brandfile") return json(res, await plain(() => brandFile(req, need("profiles", Number(url.searchParams.get("profile"))), str(url.searchParams.get("kind")), str(url.searchParams.get("name"), 200))));
  const b = await body(req);
  if (what === "profiles" && !idText) return json(res, { id: saveProfile(b) });
  if (what === "profiles") {
    const p = need("profiles", id);
    if (action === "brand") { await plain(() => saveBrand(p, b)); void makeAhead(); return json(res, { ok: true }); }
    if (action === "site") {
      const key = `site:${id}`; if (L.busy(key)) throw new Bad("The website is being read. Wait a moment.");
      if (b.forget) { await W.forget(id); return json(res, { ok: true }); } if (b.use) { await plain(() => W.useSite(p, b.use)); return json(res, { ok: true }); }
      const at = str(b.address, 200); await plain(async () => W.address(at)); L.job(key, "Opening your website", () => W.readSite(p, at, L.step(key))); return json(res, { ok: true });
    }
    if (action === "sample") return json(res, await makeSample(p));
    if (action === "folder") { const r = await plain(() => setFolder(p, typeof b.path === "string" ? b.path : undefined)); void makeAhead(); return json(res, r); }
    if (action === "donefolder") return json(res, await plain(() => F.setDone(p, typeof b.path === "string" ? b.path : undefined, b.usual === true)));
    if (action === "open") {
      const dir = F.placeOf(p, str(b.what, 10)); if (!dir || !(await stat(dir).catch(() => null))?.isDirectory()) throw new Bad("This folder is not there any more. Was it moved or renamed?");
      await media.sh("open", ["-a", "Finder", dir]); return json(res, { ok: true });
    }
    if (action === "products") return json(res, { id: await plain(() => saveProduct(p, b)) });
    if (action === "day") {
      const key = str(b.key, 60);
      if (b.make) await plain(() => makeDay(p, key)); else if (b.talk) await plain(() => askDay(p, key)); else { setDay(p, key, b); void makeAhead(); }
      return json(res, { ok: true });
    }
    if (action === "clip") return json(res, await fromFolder(p, b));
    if (action === "refs") { const rid = await plain(() => saveRef(p, b)); if (b.link && !b.file) L.startStudy(rid); return json(res, { id: rid }); }
    if (action === "refsfolder") return json(res, await plain(() => L.setRefsFolder(p, typeof b.path === "string" ? b.path : "", b.ad === true)));
    if (action === "playbook") { if (!aiOn()) throw new Bad("Updating the playbook needs Claude. Turn it on in Settings."); L.startGrow(p, b.ad === true); return json(res, { ok: true }); }
    if (action === "instructions") { patch("profiles", id, { instructions: str(b.text, 6000), instructions_at: new Date().toISOString() }); return json(res, { ok: true }); }
    if (action === "look") {
      const k = str(b.part, 20), v = str(b.value, 20), mine = JSON.parse(p.video_look || "{}"); if (!Object.hasOwn(LOOK, k) || (v && !Object.hasOwn(LOOK[k].of, v))) throw new Bad("Unknown choice.");
      if (v) mine[k] = v; else delete mine[k]; patch("profiles", id, { video_look: JSON.stringify(mine) }); return json(res, { ok: true });
    }
    if (action === "looks3") return json(res, await editLooks3(need("profiles", id), b));
    if (action === "looks") return json(res, await editLooks(need("profiles", id), b));
    if (action === "cast") {
      const now = castOfBrand(p); if (typeof b.off === "boolean") { if (now) saveCast(id, { ...now, off: b.off }, now.by ?? "", now.at); return json(res, { ok: true }); }
      if (!canFilm()) throw new Bad("The 3D characters need Blender. It is free, from blender.org.");
      if (b.fill === true || b.to) {
        const i = Math.round(Number(b.i)); if (L.busy(`cast:${id}`)) throw new Bad("Wait until the characters are finished."); if (!now) throw new Bad("Make the characters first."); if (b.to && !now.people[i]) throw new Bad("This character is not there any more."); if (b.to && !str(b.to.name, 24)) throw new Bad("Give this person a name.");
        L.job(`cast:${id}`, b.fill === true ? "Adding helpers for your stories" : "Changing the character", () => editCast(p, brandOf(p), b.fill === true ? { fill: true } : { i, to: b.to })); return json(res, { ok: true });
      }
      L.job(`cast:${id}`, "Making your characters", () => makeCast(p, brandOf(p), str(b.wish, 600))); return json(res, { ok: true });
    }
    if (action === "style") {
      // While a brand is set up: only the choice is kept. The characters are made when they are wanted.
      if (!["people", "motion"].includes(b.draw)) throw new Bad("Choose what the videos are made of."); const w = b.world && { id: str(b.world.id, 20), kind: Math.round(Number(b.world.kind)) };
      if (w && !castOfBrand(p)) { const k = worldsForScreen(p).find((x) => x.id === w.id)?.kinds.find((x) => x.kind === w.kind); if (!k) throw new Bad("That style was not found."); if (k.by) throw new Bad(`${k.by} already uses this one. Choose another, so every brand stays unique.`); saveWorld(id, w); }
      if (b.face && !castOfBrand(p)) saveFace(id, b.face); patch("profiles", id, { draw: b.draw }); return json(res, { ok: true });
    }
    if (action === "hideworld") { await plain(() => hideWorld(id, str(b.id, 20), !!b.back)); return json(res, { ok: true }); }
    if (action === "world") {
      const w = { id: str(b.id, 20), kind: Math.round(Number(b.kind)) }; if (!Object.hasOwn(WORLDS, w.id) || ![0, 1, 2].includes(w.kind) || !worldReady(w) || hiddenOf(id).includes(w.id)) throw new Bad("That world was not found.");
      const by = worldsForScreen(p).find((x) => x.id === w.id)?.kinds.find((x) => x.kind === w.kind)?.by; if (by) throw new Bad(`${by} already uses this one. Choose another, so every brand stays unique.`);
      L.job(`cast:${id}`, "Making your characters in the new world", () => moveTo(p, brandOf(p), w)); return json(res, { ok: true });
    }
    if (action === "lessons") { const text = str(b.text, 400); if (!text) throw new Bad("Write the rule first."); insert("lessons", { profile_id: id, text }); return json(res, { ok: true }); }
    if (action === "reels") return json(res, await plain(() => newReels(p, b)));
    if (action === "film") return json(res, R.filmPlan(p, (Array.isArray(b.ids) ? b.ids : []).map(Number).slice(0, 30)));
    if (action === "mix") {
      const n = Math.min(31, Math.max(1, Number(b.n) || 7)), types = (Array.isArray(b.types) ? b.types : []).filter((x: any) => x === "reel" || Object.hasOwn(C.TYPES, x)); if (!types.length) throw new Bad("Tick at least one kind of content.");
      try { return json(res, { items: await C.planMix(p, types, n, str(b.focus, 300)) }); } catch (e) { throw new Bad(explain(e)); }
    }
    if (action === "items") {
      const list = (Array.isArray(b.list) ? b.list : []).slice(0, 31).map((x: any) => ({ type: str(x.type, 20), topic: str(x.topic, 300), date: DATE.test(x.date ?? "") ? x.date : "", skill_id: Number(x.skill_id) || null, ref_id: Number(x.ref_id) || null, way: x.type === "reel" ? wayOf(x) : undefined, ad: x.ad ? newAd(x.ad) : null, look: str(x.look, 20) }));
      if (!list.length || list.some((x: any) => !x.topic)) throw new Bad("Write the topic first.");
      if (list.some((x: any) => x.type !== "reel" && !Object.hasOwn(C.TYPES, x.type))) throw new Bad("Unknown kind."); if (list.some((x: any) => x.ad && !AD_TYPES.includes(x.type))) throw new Bad("An ad is a Reel, a picture or a carousel.");
      lastWay(p, list); return json(res, { items: C.addItems(p, list) });
    }
    if (action === "late") return json(res, { moved: R.moveLate(id) });
    if (action === "week") { const n = Math.min(12, Math.max(1, Number(b.n) || 5)); try { return json(res, { picks: await R.weekPicks(p, n, str(b.focus, 300)) }); } catch (e) { throw new Bad(explain(e)); } }
    if (action === "thoughts") {
      const text = str(b.text, 2000); if (!text) throw new Bad("Write your idea first.");
      if (aiOn()) await mustBeReady(id, true);
      const tid = insert("thoughts", { profile_id: id, text }); if (aiOn()) think(tid); return json(res, { id: tid });
    }
    if (action === "ideas") {
      if (!aiOn()) throw new Bad("New ideas need Claude. Turn it on in Settings.");
      await mustBeReady(id, true); if (L.busy(`ideas:${id}`)) throw new Bad("New ideas are already being made.");
      L.job(`ideas:${id}`, "Finding 10 ideas, about a minute", () => R.makeIdeas(p, str(b.focus, 300))); return json(res, { ok: true });
    }
    if (action === "hooks") {
      const topic = str(b.topic, 300); if (!topic) throw new Bad("Write the topic first.");
      if (!aiOn()) throw new Bad("Writing hooks needs Claude. Turn it on in Settings.");
      L.job(`hooks:${id}`, "Writing 10 hooks", () => R.makeHooks(p, topic, str(b.pattern, 100))); return json(res, { ok: true });
    }
    if (action === "questions") {
      const text = str(b.text, 300);
      if (text) { insert("questions", { profile_id: id, theme: "own", text, title: text.length > 60 ? text.slice(0, 57) + "..." : text, source: "own" }); return json(res, { ok: true }); }
      return json(res, { problem: await addQuestions(id, 5, !!b.ready) });
    }
    if (action === "newlink") { patch("profiles", id, { token: randomBytes(16).toString("hex") }); return json(res, { ok: true }); }
    saveProfile(b, id);
    return json(res, { id });
  }
  if (what === "archive" || what === "erase") {
    if (b.kind === "idea" && what === "archive") { const topic = str(b.topic, 1000); if (topic) A.hideIdea(need("profiles", Number(b.profile)).id, topic, !!b.back); return json(res, { ok: true }); }
    const kind = b.kind, ids: number[] = [...new Set<number>((Array.isArray(b.ids) ? b.ids : []).map(Number))]; if (!A.isKind(kind) || !ids.length || ids.length > 400) throw new Bad("Choose something first.");
    await plain(() => (what === "erase" ? A.erase(kind, ids) : A.archive(kind, ids, !!b.back))); return json(res, { ok: true });
  }
  if (what === "products") { const q = need("products", id); if (action === "remove") removeProduct(id); else await plain(() => saveProduct(need("profiles", q.profile_id), b, id)); return json(res, { ok: true }); }
  if (what === "refs") {
    const r = need("refs", id);
    if (action === "numbers") { if (!r.link) throw new Bad("This one has no link to check."); if (!(await L.refreshStats(id))) throw new Bad("Instagram did not give the numbers now. Try again later."); return json(res, { ok: true }); }
    if (action === "study") {
      const pic = await stat(L.refFile(id, "sheet")).catch(() => null);
      if (!r.video && !pic && !r.link && !(aiOn() && r.words)) throw new Bad("Add its video or screenshots first.");
      if (!aiOn() && r.facts) throw new Bad("The full study needs Claude. Turn it on in Settings.");
      L.startStudy(id);
    }
    else {
      const o: Record<string, any> = {};
      if (b.verdict !== undefined) { if (!["use", "format", "skip"].includes(b.verdict)) throw new Bad("Unknown choice."); o.verdict = b.verdict; }
      if (b.ad !== undefined) { if (L.busy(`ref:${id}`)) throw new Bad("It is being studied. Wait until that is done."); L.moveRef(id, b.ad === true); }
      if (b.words !== undefined) o.words = str(b.words, 8000);
      if (b.title !== undefined && str(b.title)) o.title = str(b.title, 160);
      if (b.views !== undefined) o.views = count(b.views);
      if (b.usual !== undefined) o.usual = count(b.usual) || null;
      patch("refs", id, o);
    }
    return json(res, { ok: true });
  }
  if (what === "thoughts") {
    const t = need("thoughts", id); if (L.busy(`think:${id}`)) throw new Bad("Wait until it is finished.");
    if (action === "remove") { L.clearJob(`think:${id}`); run("DELETE FROM thoughts WHERE id=?", id); return json(res, { ok: true }); }
    if (!aiOn()) throw new Bad("This needs Claude. Turn it on in Settings."); await mustBeReady(t.profile_id, true);
    const more = str(b.more, 2000); if (more) patch("thoughts", id, { more: [t.more, more].filter(Boolean).join("\n").slice(-6000) });
    think(id); return json(res, { ok: true });
  }
  if (what === "lessons" && action === "remove") { run("DELETE FROM lessons WHERE id=?", need("lessons", id).id); return json(res, { ok: true }); }
  if (what === "hooks" && action === "remove") { run("DELETE FROM hooks WHERE id=?", need("hooks", id).id); return json(res, { ok: true }); }
  if (what === "jobs" && action === "stop") { if (!L.stopJob(decodeURIComponent(idText))) throw new Bad("This is already finished, or it cannot be stopped halfway."); return json(res, { ok: true }); }
  if (what === "jobs" && action === "clear") { L.clearJob(decodeURIComponent(idText)); return json(res, { ok: true }); }
  if (what === "reels") return json(res, await editReel(need("reels", id), action, b));
  if (what === "questions" && action === "skip") {
    const q = need("questions", id);
    if (q.status === "open") patch("questions", id, { status: "skipped" });
    return json(res, { ok: true });
  }
  if (what === "answers") {
    const a = need("answers", id);
    if (action === "retry") { patch("answers", id, { status: "queued", error: "" }); void work(); }
    if (action === "remove" && a.status === "failed") { patch("answers", id, { status: "removed" }); if (a.question_id) patch("questions", a.question_id, { status: "open" }); }
    return json(res, { ok: true });
  }
  if (what === "posts") {
    const post = need("posts", id), asAd = await adAction("posts", post, action, b); if (asAd) return json(res, asAd);
    if (action === "redo") {
      if (!post.answer_id) throw new Bad("Archive this post and make it again from the Calendar.");
      if (post.status !== "check") throw new Bad("Only a post you have not kept can be made again.");
      patch("answers", post.answer_id, { status: "queued" }); void work();
    } else if (action === "keepreport") { const x = reportOf(post); if (x) patch("posts", id, { report: JSON.stringify({ ...x, kept: x.problems.map((y) => y.code) }) }); }
    else if (action === "fixreport") {
      const x = reportOf(post), f = path.join(MEDIA, JSON.parse(post.files)[0] ?? ""); if (!x || !f.endsWith(".mp4")) throw new Bad("There is nothing to fix."); if (x.problems.some((y) => y.fix === "make")) { patch("posts", id, { render: "queued" }); void work(); }
      else L.job(`post:${id}`, "Fixing the video", async () => { await encodeAgain(f, x.problems.map((y) => y.code)); patch("posts", id, { report: JSON.stringify(await verify(f, false)) }); });
    } else if (action === "render") { patch("posts", id, { render: "queued" }); void work(); }
    else if (action === "write") {
      const how = str(b.how, 1000); if (!Object.hasOwn(C.TYPES, post.type) || post.answer_id || !(post.status === "plan" || (post.status === "check" && how))) throw new Bad("This post is already written.");
      await mustBeReady(post.profile_id, !C.TYPES[post.type].drawn);
      if (L.busy(`post:${id}`)) throw new Bad("It is already being written.");
      if (aiOn()) L.job(`post:${id}`, how ? "Changing the post" : "Writing the post", () => C.writePost(id, how)); else await plain(() => C.writePost(id, how));
    } else if (action === "look") {
      const look = str(b.look, 20); if (!C.TYPES[post.type]?.drawn || post.answer_id || !["plan", "check"].includes(post.status)) throw new Bad("This post has no style to choose.");
      if (post.status === "plan") { if (look && !Object.hasOwn(LOOKS, look)) throw new Bad("Choose a style."); patch("posts", id, { look }); return json(res, { ok: true }); }
      if (L.busy(`post:${id}`)) throw new Bad("It is already being changed."); if (!Object.hasOwn(LOOKS, look) || (look === "people" && !C.canDrawPeople(one("SELECT * FROM profiles WHERE id=?", post.profile_id)))) throw new Bad("Choose another style.");
      L.job(`post:${id}`, `Changing it to ${LOOKS[look].name.toLowerCase()}`, () => C.changeLook(id, look));
    } else if (action === "hub") {
      if (post.ad) throw new Bad("An ad is not posted. It runs in Meta Ads Manager."); if (post.status !== "kept") throw new Bad("Keep the post first."); if (post.type === "video") throw new Bad("Marketing Hub posts to Facebook and Instagram. Upload long videos to YouTube yourself.");
      if (post.render !== "ready") throw new Bad("Wait until it is made.");
      schedule("posts", post, b);
    }
    else editPost(post, b);
    return json(res, { ok: true });
  }
  if (what === "hub") {
    if (idText === "connect") return json(res, { url: await plain(() => H.startHub(PORT, str(b.from, 60))) });
    if (idText === "clients") return json(res, { clients: await plain(() => H.hubClients()) });
    if (idText === "take") return json(res, await plain(async () => { const got = await H.takeClient(str(b.client, 80), Number(b.profile) || 0); F.makeHomes(); void syncAll(PORT); return got; }));
    if (idText === "unlink") { patch("profiles", need("profiles", Number(b.profile)).id, { hub_id: "" }); return json(res, { ok: true }); }
    if (idText === "leave") { H.leaveHub(); return json(res, { ok: true }); }
  }
  if (what === "settings") {
    if (idText === "speech") {
      if (!["hi_IN", "mul_IN", "en_IN"].includes(b.locale)) throw new Bad("Unknown language.");
      await media.installLocale(b.locale); return json(res, { ok: true });
    }
    if (idText === "ai") {
      if (b.on) { try { await checkAI(); } catch (e) { throw new Bad(explain(e)); } }
      setSetting("ai", b.on ? "on" : "off"); return json(res, { ok: true });
    }
    if (idText === "models") {
      if (b.check) { try { await refreshModels(); } catch (e) { throw new Bad(explain(e)); } }
      else if (b.value) for (const t of M.forSettings().jobs) { if (t.pick) M.choose(t.id, t.pick); }
      else if (b.tips) for (const t of M.forSettings().tips) M.choose(t.job, t.to);
      else if (b.no) for (const t of M.forSettings().tips) M.notNow(t.job, t.to);
      else await plain(() => M.choose(str(b.job, 20), str(b.id, 60)));
      return json(res, { ok: true });
    }
    if (idText === "key") {
      if (b.voice) { const api = str(b.api, 20); if (!Object.hasOwn(SERVICES, api)) throw new Bad("Choose a voice service."); if (b.use) { useService(api); return json(res, { ok: true }); } if (b.remove) { removeVoiceKey(api); return json(res, { ok: true }); } try { await saveVoiceKey(api, str(b.key, 400)); } catch (e) { throw new Bad((e as Error).message); } return json(res, { ok: true }); }
      if (b.remove) { removeKey(); setSetting("ai", "off"); return json(res, { ok: true }); }
      try { await saveKey(str(b.key, 400)); } catch (e) { throw new Bad(explain(e)); }
      setSetting("ai", "on"); return json(res, { ok: true });
    }
    if (idText === "backup") {
      if (b.off) await chooseBackup("");
      else if (!b.now) { let dir = str(b.path, 1000); if (!dir) try { dir = (await media.sh("osascript", ["-e", 'tell application "System Events" to activate', "-e", 'tell application "System Events" to return POSIX path of (choose folder with prompt "Choose the folder for your backup")'], 5 * 60_000)).trim(); } catch (e) { if (/-128/.test(String(e))) return json(res, { cancelled: true }); throw new Bad("The folder window could not open."); } await plain(() => chooseBackup(dir)); }
      if (!b.off) { L.clearJob("backup"); L.job("backup", "Making the backup", () => backUp(), false); } return json(res, { ok: true });
    }
    if (idText === "share") { setSetting("share", b.on ? "on" : "off"); await toggleShare(); return json(res, { ok: true }); }
  }
  throw new Bad("Not found.", 404);
}
const need = (t: string, id: number) => { const r = Number.isInteger(id) ? one(`SELECT * FROM ${t} WHERE id=?`, id) : null; if (!r) throw new Bad("Not found.", 404); return r; };

/** Files that are coming in, videos and pictures that are made, and Claude at work. The app does not quit or back up in the middle of it. */
let coming = 0;
const arriving = async <T>(fn: () => Promise<T>) => { coming++; try { return await fn(); } finally { coming--; } };
const working = () => coming > 0 || making() || Object.values(L.jobsOf()).some((j) => j.busy);

const handler = (publicSide: boolean) => async (req: IncomingMessage, res: ServerResponse) => {
  try {
    const url = new URL(req.url ?? "/", "http://x");
    if (!publicSide) {
      // Only this Mac may use the main app: blocks other sites and renamed hosts.
      const ok = [`localhost:${PORT}`, `127.0.0.1:${PORT}`];
      if (!ok.includes(req.headers.host ?? "")) throw new Bad("Not allowed.", 403);
      if (req.method !== "GET" && req.headers.origin && !ok.some((h) => req.headers.origin === "http://" + h)) throw new Bad("Not allowed.", 403);
    }
    if (url.pathname.startsWith("/c/")) return await clientRoutes(req, res, url);
    if (["/app.css", "/client.js", "/common.js", "/film.js", "/fonts/PlusJakartaSans.ttf", "/fonts/Inter.woff2", "/dbs-mark.svg", "/icon.svg"].includes(url.pathname)) return await sendFile(req, res, path.join(PUBLIC, url.pathname));
    if (publicSide) throw new Bad("Not found.", 404);
    if (url.pathname === "/") return await sendFile(req, res, path.join(PUBLIC, "index.html"));
    if (url.pathname === "/hub/back") { let bad = "", look = false, from = ""; try { from = await H.finishHub(url.searchParams); look = await H.hubCan().then((c) => !c.write, () => false); void syncAll(PORT); } catch (e) { bad = (e as Error).message; } res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer" }); return void res.end(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Marketing Hub</title><link rel="stylesheet" href="/app.css"><main><h1>${bad ? "Not connected" : look ? "One box was not ticked" : "Marketing Hub is connected"}</h1><p>${bad || (look ? "This app can look, but not send. Open Content Desk, press Connect again, and tick the yellow box “Also let Claude make changes” before you allow." : from ? "It can look and send. Now choose the day and the time." : "It can look and send. Next, check that your clients are linked.")}</p><p><a class="btn main" href="/#${bad ? "plan" : from || (look ? "plan" : "plan/clients")}">${from && !bad ? "Go back to your post" : "Open Content Desk"}</a></p></main>`); }
    const to = /^\/go\/([rp])(\d{1,9})$/.exec(url.pathname); // a link from Marketing Hub: the right profile first, then the Reel or post
    if (to) { const x = need(to[1] === "r" ? "reels" : "posts", Number(to[2])); res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }); return void res.end(`<!doctype html><meta charset="utf-8"><title>Content Desk</title><script>localStorage.profile=${Number(x.profile_id)};location.replace("/#open/${to[1]}${Number(x.id)}")</script>`); }
    if (url.pathname === "/api/busy") return json(res, { busy: working() }); // the Mac app asks this before it quits
    if (url.pathname === "/look/gsap.js") return await sendFile(req, res, V.previewFile("gsap.js"));
    const lk = /^\/look\/(\d+)\/(font|[0-3])$/.exec(url.pathname);
    if (lk) { const p = need("profiles", Number(lk[1])); if (lk[2] === "font") return await sendFile(req, res, V.previewFile("font", p)); res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }); return void res.end(V.preview(p, Number(lk[2]))); }
    if (["/app.js", "/core.js", "/ads.js", "/brand.js", "/plan.js", "/calendar.js", "/checks.js", "/desk.js", "/archive.js", "/learn.js", "/looks.js", "/posts.js", "/reels.js", "/start.js", "/styles.js", "/who.js"].includes(url.pathname)) return await sendFile(req, res, path.join(PUBLIC, url.pathname));
    const l3 = /^\/look3film\/(\d{1,9})\.(mp4|jpg)$/.exec(url.pathname); if (l3) { need("looks3", Number(l3[1])); return await sendFile(req, res, T.look3File(Number(l3[1]), l3[2] as "mp4" | "jpg")); }
    const lf = /^\/lookfilm\/(\d{1,9})\.(mp4|jpg)$/.exec(url.pathname); if (lf) { need("looks", Number(lf[1])); return await sendFile(req, res, K.lookFile(Number(lf[1]), lf[2] as "mp4" | "jpg")); }
    if (/^\/styles\/[a-z]+\.(mp4|jpg)$/.test(url.pathname)) return await sendFile(req, res, path.join(PUBLIC, url.pathname)); // the small films of the editing styles
    if (/^\/elements\/[a-z]+\.jpg$/.test(url.pathname)) return await sendFile(req, res, path.join(PUBLIC, url.pathname)); // one picture for each element style
    if (/^\/worlds\/[a-z]+\d\.jpg$/.test(url.pathname)) return await sendFile(req, res, path.join(PUBLIC, url.pathname)); // the pictures of the worlds
    if (url.pathname.startsWith("/cut/")) {
      const [, , rid, k] = url.pathname.split("/"), r = need("reels", Number(rid)); if (!["video", "cover", "voice"].includes(k)) throw new Bad("Not found.", 404);
      return await sendFile(req, res, V.newestFile(r.id, k), url.searchParams.has("dl") ? `${r.topic.slice(0, 60)}.mp4` : "");
    }
    if (url.pathname.startsWith("/ref/")) {
      const [, , rid, k] = url.pathname.split("/"), r = need("refs", Number(rid));
      if (k === "video" && r.video) return await sendFile(req, res, r.video);
      if (!["cover", "sheet", "wave"].includes(k)) throw new Bad("Not found.", 404);
      return await sendFile(req, res, L.refFile(r.id, k));
    }
    if (url.pathname.startsWith("/cast/")) {
      const name = path.basename(url.pathname); if (!/^\d+-\d-\d+(-w)?\.png$/.test(name)) throw new Bad("Not found.", 404);
      return await sendFile(req, res, path.join(PICS, name), "", "private, max-age=3600");
    }
    if (url.pathname.startsWith("/brandfile/")) {
      const name = path.basename(url.pathname); if (!isOwnFile(name) && !W.isSiteFile(name)) throw new Bad("Not found.", 404);
      return await sendFile(req, res, path.join(BRAND, name));
    }
    if (url.pathname.startsWith("/media/")) {
      const name = path.basename(url.pathname), post = fileOf(all("SELECT * FROM posts"), name);
      if (!post) throw new Bad("Not found.", 404);
      return await sendFile(req, res, path.join(MEDIA, name), url.searchParams.has("dl") ? nice(post, name) : "", "private, max-age=3600");
    }
    if (url.pathname.startsWith("/api/")) { await api(req, res, url); if (req.method !== "GET") F.fileSoon(); return; }
    throw new Bad("Not found.", 404);
  } catch (e) {
    if (!(e instanceof Bad)) console.error(e);
    if (res.headersSent) return void res.destroy();
    json(res, { error: e instanceof Bad ? e.message : "Something went wrong. Please try again." }, e instanceof Bad ? e.code : 500);
  }
};

let shared: http.Server | null = null;
async function toggleShare() {
  if (setting("share") === "on" && !shared) {
    const s = http.createServer({ requestTimeout: 0 }, handler(true));
    await new Promise<void>((ok, no) => s.once("error", no).listen(SHARE_PORT, "0.0.0.0", ok));
    shared = s;
  } else if (setting("share") !== "on" && shared) { shared.close(); shared.closeAllConnections(); shared = null; }
}

R.settleOld();
F.makeHomes();
http.createServer({ requestTimeout: 0 }, handler(false)).listen(PORT, "127.0.0.1", () => console.log(`Content Desk is ready: http://localhost:${PORT}`));
toggleShare().catch((e) => console.error("Phone link could not start:", e.message));
if (!media.kitReady()) console.error("The speech helper is missing. Run: npm run build:native");
R.freeWaiting();
resume();
void makeAhead();
const link = () => void syncAll(PORT); // Marketing Hub: what is made here goes there, what was asked there comes here
setTimeout(link, 4000).unref();
setInterval(link, 3 * 60_000).unref();
setInterval(() => void makeAhead(), 3600_000).unref();
// Names and prices of Claude's models, once a day. Free. It only suggests; the person decides.
const look = () => { if (aiOn() && M.modelsAge() > 24 * 3600_000) refreshModels().catch((e) => console.error("Claude models:", e.message)); };
setTimeout(look, 3000).unref();
setInterval(look, 3600_000).unref();
const pick = () => void L.pickUp().catch((e) => console.error("references", e)).then(() => void L.keepNumbers().catch((e) => console.error("numbers", e))).then(() => L.keepLearning()).then(() => keepLooking()).then(() => F.fileFinished()).catch((e) => console.error("Finished work", e));
// Once a day, when nothing is being made, everything is copied to the folder the person chose.
const copyAll = () => { const b = backupState(); if (b.folder && due(b.last, new Date()) && !working()) L.job("backup", "Making the backup", () => backUp(), false); };
setTimeout(copyAll, 60_000).unref();
setInterval(copyAll, 15 * 60_000).unref();
// The rules every client shares: when a month has passed, the app reads what is new.
const fresh = () => { if (!L.busy("core") && Core.isDue()) L.job("core", "Reading what is new", () => Core.refresh(L.step("core"))); };
setTimeout(fresh, 90_000).unref();
setInterval(fresh, 3600_000).unref();
setTimeout(pick, 5000).unref();
setInterval(pick, 60_000).unref();
