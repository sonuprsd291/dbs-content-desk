import { coreText } from "./core.ts";
import { withBook } from "./learn.ts";
import { randomBytes } from "node:crypto";
import { rm } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { aiOn, draftPosts, draftQuestions, explain } from "./ai.ts";
import { splitLong, strangeNumbers, toLines, toSentences, type Line, BLANK } from "./cut.ts";
import { MEDIA, all, insert, one, patch, run } from "./db.ts";
import { brandOf, closeRefs, folderFile, photosFor } from "./brand.ts";
import { castOfBrand } from "./cast.ts";
import { BLENDER, bodyFor } from "./film.ts";
import { drawPosters, fixPieces, hasPeople, inLook, lookOf, piecesOf, plainPieces, playerFor, thingFor } from "./posters.ts";
import * as media from "./media.ts";
import { verify } from "./verify.ts";
import { pick, type Lang } from "./questions.ts";

export const newName = (ext: string) => randomBytes(12).toString("hex") + ext;
const file = (n: string) => path.join(MEDIA, n);

// ---------- one job at a time, so the Mac stays usable ----------
let busy = false;
export const making = () => busy;
export async function work() {
  if (busy) return;
  busy = true;
  try {
    for (;;) {
      const post = one("SELECT * FROM posts WHERE render='queued' ORDER BY id LIMIT 1");
      if (post) { await renderPost(post); continue; }
      const a = one("SELECT * FROM answers WHERE status='queued' ORDER BY id LIMIT 1");
      if (!a) break;
      await processAnswer(a);
    }
  } finally { busy = false; }
}
/** After a restart, anything that was half done starts again. */
export function resume() {
  run("UPDATE answers SET status='queued', step='' WHERE status='working'");
  run("UPDATE posts SET render='queued' WHERE render='working'");
  void work();
}

// ---------- questions ----------
const median = (x: number[]) => { const s = [...x].sort((a, b) => a - b); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : 0; };

/** Themes that beat this profile's own usual views, best first. Needs at least 4 posts with results. */
export function goodThemes(profileId: number): { theme: string; times: number; count: number }[] {
  const rows = all<{ theme: string; views: number }>("SELECT theme, views FROM posts WHERE profile_id=? AND status='posted' AND views IS NOT NULL AND theme NOT IN ('','own')", profileId);
  if (rows.length < 4) return [];
  const usual = median(rows.map((r) => r.views)) || 1;
  return [...new Set(rows.map((r) => r.theme))]
    .map((theme) => { const v = rows.filter((r) => r.theme === theme).map((r) => r.views); return { theme, times: median(v) / usual, count: v.length }; })
    .filter((x) => x.times > 1.1).sort((a, b) => b.times - a.times);
}

/** New questions come from Claude, or from the ready-made list only when the person asks for it. */
export async function addQuestions(profileId: number, n: number, readyMade = false) {
  const p = one("SELECT * FROM profiles WHERE id=?", profileId);
  const used = all<{ text: string }>("SELECT text FROM questions WHERE profile_id=? ORDER BY id DESC LIMIT 60", profileId).map((x) => x.text);
  let rows: { theme: string; text: string; title: string }[] = [], source = "bank";
  if (!readyMade) {
    if (!aiOn()) return "Add more questions your customers ask, or connect Claude in Settings.";
    try {
      const res = all("SELECT title, theme, views, saves, leads FROM posts WHERE profile_id=? AND status='posted' AND views IS NOT NULL ORDER BY views DESC LIMIT 12", profileId)
        .map((r) => `${r.title} (theme ${r.theme}): ${r.views} views, ${r.saves ?? "?"} saves, ${r.leads ?? "?"} enquiries`);
      rows = await draftQuestions(withBook(p), n, used.slice(0, 30), res, closeRefs(profileId, `${p.niche} ${p.audience}`, 12));
      source = "ai";
    } catch (e) { return explain(e); }
  } else rows = pick(p.kind, p.language as Lang, used, goodThemes(profileId).map((x) => x.theme), n);
  for (const q of rows) insert("questions", { profile_id: profileId, theme: q.theme.toLowerCase(), text: q.text, title: q.title, source });
  return "";
}

// ---------- recording to posts ----------
export async function pickLocale(language: string): Promise<{ id: string; warn: string }> {
  const { installed } = await media.locales();
  if (language === "english") return installed.includes("en_IN") ? { id: "en_IN", warn: "" } : { id: installed.find((x) => x.startsWith("en")) ?? "", warn: "" };
  if (language === "hindi") return installed.includes("hi_IN") ? { id: "hi_IN", warn: "" } : { id: "", warn: "No captions yet: add Hindi speech in Settings, then make this again." };
  if (installed.includes("mul_IN")) return { id: "mul_IN", warn: "" };
  return { id: installed.includes("en_IN") ? "en_IN" : "", warn: "Check the captions: Hindi words may be wrong until you add Hinglish speech in Settings." };
}

const ASK: Record<string, Record<string, string>> = {
  leads: { english: "Have a question about this? Send us a message.", hinglish: "Iske baare mein kuch poochhna hai? Message karo.", hindi: "इसके बारे में कुछ पूछना है? मैसेज कीजिए।" },
  sales: { english: "Want one? Send us a message.", hinglish: "Chahiye? Message karo.", hindi: "चाहिए? मैसेज कीजिए।" },
  reach: { english: "Send this to someone who needs it.", hinglish: "Jisko zaroorat hai, usse bhej do.", hindi: "जिसे ज़रूरत हो, उसे भेज दीजिए।" },
};
export const askOf = (p: any) => p.cta || (ASK[p.goal]?.[p.language] ?? ASK.leads.english);
const clean = (s: string) => { const t = s.trim().replace(/\s+/g, " "); return t ? t[0].toUpperCase() + t.slice(1) : t; };

/** Drafts made only from the person's own words, for when Claude is not connected. */
export function plainDrafts(p: any, title: string, kind: string, lines: Line[]) {
  const ask = askOf(p);
  const ranges: [number, number][] = kind === "clip" || !lines.length ? [[0, lines.length - 1]] : splitLong(lines);
  const reels = ranges.map(([from, to], i) => {
    const said = toSentences(lines.slice(from, to + 1)).map((s) => clean(s.text));
    let body = "";
    for (const s of said) if (!body || (body + " " + s).length <= 220) body += (body ? " " : "") + s; else break;
    return { from, to, remove: [] as number[], title: ranges.length > 1 ? `${title} (${i + 1}/${ranges.length})` : title, caption: [title, body, ask].filter(Boolean).join("\n\n") };
  });
  // A very short sentence needs its neighbour to make sense on a slide.
  const points: string[] = [];
  for (const s of toSentences(lines).map((x) => clean(x.text))) {
    const last = points.at(-1);
    if (last && (last.split(" ").length < 7 || s.split(" ").length < 5) && (last + s).length < 130) points[points.length - 1] = `${last} ${s}`;
    else points.push(s);
  }
  const carousel = kind !== "clip" && points.length >= 3 ? { slides: [title, ...points.slice(0, 7), ask], caption: [title, ask].join("\n\n") } : null;
  return { fixes: [] as { line: number; text: string }[], reels, carousel };
}

export function warnings(p: any, answer: any, title: string, caption: string, slides: string[] = []) {
  const said = answer ? (JSON.parse(answer.words) as { t: string }[]).map((w) => w.t).join(" ") : "";
  const q = answer?.question_id ? one("SELECT text, title FROM questions WHERE id=?", answer.question_id) : null;
  const sold = all("SELECT name, worry, what FROM products WHERE profile_id=?", p.id).map((x) => `${x.name} ${x.worry} ${x.what}`).join(" ");
  const text = [title, caption, ...slides].join("\n");
  const out: string[] = [];
  if (BLANK.test(text)) out.push("Something is missing. Fill in the part marked [ADD].");
  const nums = strangeNumbers(text.replace(/\(\d+\/\d+\)/g, "").replace(/\b(?:slide|frame|page)s?\s+\d+/gi, ""), [said, p.offers, p.audience, p.niche, p.pains, p.asks, p.cta, p.name, p.handle, p.voice, sold, answer?.note, q?.text, q?.title].join(" "));
  if (nums.length) out.push(`Check this number, it was not ${answer ? "said in the recording" : "in your Brand page"}: ${nums.join(", ")}.`);
  const bad = String(p.avoid).split(/[,\n]/).map((x: string) => x.trim()).filter((x: string) => x.length > 1 && text.toLowerCase().includes(x.toLowerCase()));
  if (bad.length) out.push(`Uses words you asked to avoid: ${bad.join(", ")}.`);
  return out;
}

async function processAnswer(a: any) {
  const step = (s: string) => patch("answers", a.id, { status: "working", step: s, error: "" });
  try {
    const p = one("SELECT * FROM profiles WHERE id=?", a.profile_id);
    const q = a.question_id ? one("SELECT * FROM questions WHERE id=?", a.question_id) : null;
    step("Reading the recording");
    const src = a.file.replace(/\.[^.]+$/, "") + ".clean.mp4";
    const m = await media.normalise(file(a.file), file(src));
    patch("answers", a.id, { duration: m.duration, media: m.video ? "video" : "audio" });

    step("Writing down what you said");
    const loc = m.audio ? await pickLocale(p.language) : { id: "", warn: "" };
    const words = loc.id ? await media.transcribe(file(src), loc.id) : [];
    patch("answers", a.id, { words: JSON.stringify(words) });
    const lines = toLines(words);
    if (a.kind === "answer" && !lines.length && !loc.warn) throw new Error("We could not hear any words. Check the microphone and record again.");

    step("Choosing the best parts");
    const title = q?.title || a.note.slice(0, 60);
    const question = q?.text || a.note;
    let madeBy = "rules", note = "", d = plainDrafts(p, title, a.kind, lines);
    if (aiOn()) {
      try {
        const ai = await draftPosts(withBook(p), question, a.kind, lines, m.duration, closeRefs(p.id, `${question} ${lines.map((l) => l.text).join(" ")}`, 4), coreText(["reel", "carousel"], false, question));
        const n = lines.length;
        for (const f of ai.fixes) if (lines[f.line] && f.text.trim()) lines[f.line].text = f.text.trim();
        const ok = ai.reels.filter((r) => (n ? r.from >= 0 && r.to < n && r.from <= r.to : true));
        if (ok.length) { d = { ...ai, reels: ok.slice(0, 2) }; madeBy = "ai"; }
      } catch (e) { note = `Made without Claude: ${explain(e)}`; }
    }
    // A retry replaces drafts that nobody has touched yet.
    run("DELETE FROM posts WHERE answer_id=? AND status='check' AND archived=''", a.id);
    const theme = q?.theme ?? "own";
    const save = (o: Record<string, any>) => {
      const w = [...warnings(p, one("SELECT * FROM answers WHERE id=?", a.id), o.title, o.caption, o.slides ? JSON.parse(o.slides) : []), o.type === "reel" ? loc.warn : noPhoto, note].filter(Boolean);
      insert("posts", { profile_id: p.id, answer_id: a.id, theme, made_by: madeBy, warn: w.join("\n"), ...o });
    };
    const picked = d.carousel ? await photosFor(p, d.carousel.slides.slice(0, 10)) : {};
    const noPhoto = p.look === "photo" && !Object.keys(picked).length ? "No photo name matched these words. Press Change to add your photos." : "";
    for (const r of d.reels) {
      const ls = lines.slice(r.from, r.to + 1).map((l, i) => (r.remove.includes(r.from + i) ? { ...l, off: true } : l));
      save({ type: "reel", title: r.title, caption: r.caption, lines: JSON.stringify(ls) });
    }
    if (d.carousel && d.carousel.slides.length >= 3) {
      // One style for the whole post: the photos when there are enough of them, or else one drawn style.
      const slides = d.carousel.slides.slice(0, 10), many = Object.keys(picked).length, real = many > 0 && (p.look === "photo" || many * 2 >= slides.length), design = real ? inLook(plainPieces(slides, a.id, false), slides, "photo", false) : plainPieces(slides, a.id, false);
      save({ type: "carousel", title: slides[0], caption: d.carousel.caption, slides: JSON.stringify(slides), photos: JSON.stringify(real ? picked : {}), design: JSON.stringify(design), look: real ? "photo" : lookOf(design) });
    }
    patch("answers", a.id, { status: "done", step: "" });
  } catch (e) {
    console.error("answer", a.id, e);
    patch("answers", a.id, { status: "failed", step: "", error: explain(e) });
  }
}

const LABEL: Record<string, string> = { price: "Price", choose: "How to choose", mistake: "Mistakes", howto: "How to", faq: "You asked", myth: "Myth", story: "Real story", opinion: "Our view", behind: "Behind the scenes", sign: "Warning signs", lesson: "Lessons" };
const zip = promisify(execFile);
async function renderPost(post: any) {
  patch("posts", post.id, { render: "working", error: "" });
  const old: string[] = JSON.parse(post.files);
  try {
    const p = one("SELECT * FROM profiles WHERE id=?", post.profile_id);
    const base = newName("");
    let files: string[], length: number | null = null, report = "";
    if (post.type === "reel") {
      const a = one("SELECT * FROM answers WHERE id=?", post.answer_id);
      files = [base + ".mp4", base + ".jpg"];
      const lines: Line[] = JSON.parse(post.lines);
      length = await media.renderReel({ src: file(a.file.replace(/\.[^.]+$/, "") + ".clean.mp4"), video: a.media === "video", duration: a.duration, lines, title: post.title, brand: brandOf(p), cta: askOf(p), cutPauses: a.kind === "answer", out: file(files[0]), cover: file(files[1]) });
      // Only a video that ends on the closing card has to stand still at the end.
      report = await verify(file(files[0]), a.kind === "answer" && !!askOf(p)).then((x) => JSON.stringify(x), (e) => { console.error("check of post", post.id, e); return ""; });
    } else {
      const slides: string[] = JSON.parse(post.slides);
      const can = hasPeople(p, !!BLENDER), saved = piecesOf(post), pieces = saved.length ? fixPieces(saved, slides, can) : plainPieces(slides, post.id, can), cast = castOfBrand(p), b = brandOf(p);
      const photos: Record<number, string> = {}, clips: Record<number, string> = {}, people: Record<number, string> = {}, pals: Record<number, string> = {};
      for (const [i, rel] of Object.entries(JSON.parse(post.photos))) { const f = +i < slides.length ? await folderFile(p, String(rel)) : null; if (f) (f.type === "clip" ? clips : photos)[+i] = f.full; }
      for (const [i, x] of pieces.entries()) if (["people", "says"].includes(x.style) && !photos[i] && !clips[i]) { const two = x.who === "both", m = playerFor(cast, two ? "customer" : x.who), t = thingFor(slides[i]); if (m) people[i] = await bodyFor(m, x.face, t === "form" ? "report" : ["ring", "chat", "web", "search"].includes(t) ? "phone" : "", cast!, b); const o = two ? playerFor(cast, "brand") : null; if (o && o !== m) pals[i] = await bodyFor(o, x.face === "happy" ? "happy" : "calm", "", cast!, b); }
      files = slides.map((_, i) => `${base}-${String(i + 1).padStart(2, "0")}.${clips[i] ? "mp4" : "png"}`); if (!saved.length) patch("posts", post.id, { design: JSON.stringify(pieces) });
      await drawPosters({ b, pid: p.id, slides, pieces, label: post.day_name || (LABEL[post.theme] ?? ""), photos, clips, people, pals, tall: post.type === "story", seed: post.id }, files.map(file));
      await zip("/usr/bin/zip", ["-jq", file(base + ".zip"), ...files.map(file)]);
      files.push(base + ".zip", ...Object.keys(clips).map((i) => files[+i].replace(/mp4$/, "jpg")));
    }
    // If it was edited while rendering, keep the queued state so the newest version is made.
    const now = one("SELECT rev FROM posts WHERE id=?", post.id);
    if (now) patch("posts", post.id, { report, files: JSON.stringify(files), length, render: now.rev === post.rev ? "ready" : "queued" });
    await Promise.all((now ? old : files).map((f) => rm(file(f), { force: true })));
  } catch (e) {
    console.error("post", post.id, e);
    patch("posts", post.id, { render: "failed", error: explain(e) });
  }
}
