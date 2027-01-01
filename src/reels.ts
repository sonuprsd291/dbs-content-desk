import { drawBoard, withBoard } from "./board.ts";
import { all, db, insert, one, patch, run, spentOn } from "./db.ts";
import { adOf, cleanAd, plainAdScript, plainCopy, type Ad } from "./ads.ts";
import { BLANK, freePictures } from "./cut.ts";
import { FORMS, formOf, isForm, mixForms } from "./forms.ts";
import { aiOn } from "./ai.ts";
import { learned, playbookOf, refFull, skillsOf, performOf } from "./learn.ts";
import { better } from "./perform.ts";
import { castText } from "./cast.ts";
import { brandOf } from "./brand.ts";
import { canFilm, readyCast } from "./film.ts";
import * as write from "./write.ts";
import { type Clip, forScreen, videoOf, voiceStart } from "./video.ts";
import type { Shots, Viral } from "./write.ts";
import { chosenLook3 } from "./looks3.ts";
import { DRAWS, chosenLook, drawOf, usualDraw } from "./looks.ts";

export const STAGES = ["idea", "scripted", "approved", "shot", "edited", "scheduled", "posted"] as const;
// Which kind of script it is: to the camera, a story, an acted scene and so on. Empty means it follows its reference.
for (const x of ["reels", "ideas"]) if (!all(`PRAGMA table_info(${x})`).some((c) => c.name === "form")) db.exec(`ALTER TABLE ${x} ADD COLUMN form TEXT NOT NULL DEFAULT ''`);
/** How a video is made: "voice" is made with AI, "film" is shot by the person, and empty means nobody chose yet. */
export const WAYS = ["voice", "film"] as const;
// The last choice of a business is where its next video starts. An older app starts with its newest Reel.
if (!all("PRAGMA table_info(profiles)").some((x) => x.name === "way")) {
  db.exec("ALTER TABLE profiles ADD COLUMN way TEXT NOT NULL DEFAULT ''");
  run("UPDATE profiles SET way=COALESCE((SELECT way FROM reels WHERE profile_id=profiles.id AND way!='' ORDER BY id DESC LIMIT 1),'')");
}
// A script the person wrote themselves goes straight to approval.
if (!all("PRAGMA table_info(reels)").some((x) => x.name === "mine")) db.exec("ALTER TABLE reels ADD COLUMN mine INTEGER NOT NULL DEFAULT 0");
export const choseDraw = (profileId: number, draw: string) => { if (DRAWS.includes(draw as any)) patch("profiles", profileId, { draw }); };
/** The person chose it, so the next video of this business starts there. */
export const choseWay = (profileId: number, way: string) => { if (WAYS.includes(way as any)) patch("profiles", profileId, { way }); };
const J = (v: string, d: any) => { try { return v ? JSON.parse(v) : d; } catch { return d; } };
const day = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export type Reel = { id: number; profile_id: number; topic: string; script: string; notes: string; stage: string; way: string; draw: string; look: number | null; look3: number | null; mine: number; form: string; page: string; date: string; skill_id: number | null; ref_id: number | null; edit: string; at_time: string; sent: any; buffer: number; url: string; posted_at: string | null; views: number | null; saves: number | null; leads: number | null; viral: Viral | null; shots: Shots | null; video: ReturnType<typeof forScreen>; voiceStart: ReturnType<typeof voiceStart>; ad: Ad | null };
export const reelFull = (r: any): Reel => ({ ...r, ad: adOf(r), sent: J(r.hub_sent, null), viral: J(r.viral, null) as Viral | null, shots: fullPlan(J(r.shots, null)), video: forScreen(videoOf(r)), voiceStart: voiceStart(r), draw: drawOf(r), look: drawOf(r) === "motion" ? chosenLook(r).id : null, look3: drawOf(r) === "people" ? chosenLook3(r).id : null, spent: spentOn(r.id) });

/** Where a Reel stands after its voice, clips or video changed. A finished video is ready to post; a changed one has to be made again. */
export function settled(stage: string, x: { voice: boolean; clips: number; made: boolean }): string {
  const i = STAGES.indexOf(stage as any); if (stage === "posted") return stage;
  if (x.made) return STAGES[Math.max(i, 4)];
  return x.voice ? "shot" : i < 3 ? stage : x.clips ? "shot" : "approved";
}
/** The voice a service made. A voiceover the person recorded belongs to filming, not to AI. */
export const aiVoice = (v: { clips: { id: number; voice?: { api?: string } }[] } | null | undefined) => v?.clips.find((c) => c.voice && c.voice.api !== "own");
/** Called after every change to the voice, the clips or the video, so the next step is always the real one. */
export function settle(id: number) {
  const r = one("SELECT * FROM reels WHERE id=?", id), v = r && videoOf(r); if (!v) return;
  const way = aiVoice(v) ? "voice" : r.way || (v.clips.length ? "film" : ""), voice = v.clips.some((c: Clip) => c.voice && (way === "film" || c.voice.api !== "own"));
  // A script with an open blank is never approved by itself.
  const stage = !r.script || BLANK.test(r.script) ? r.stage : settled(r.stage, { voice, clips: v.clips.length, made: !!v.at && !v.stale });
  if (way !== r.way || stage !== r.stage) patch("reels", id, { way, stage });
}
/** Reels from before there was a choice. */
export function settleOld() {
  for (const r of all("SELECT * FROM reels WHERE way=''")) { if (videoOf(r)?.clips.length) settle(r.id); else if (STAGES.indexOf(r.stage) >= 3) patch("reels", r.id, { way: "film" }); }
}
export function reelCards(profileId: number) {
  return all("SELECT * FROM reels WHERE profile_id=? AND archived='' ORDER BY date='', date, id", profileId).map((r) => {
    const f = reelFull(r), n = f.shots?.shots ?? [];
    return { id: r.id, topic: r.topic, ad: f.ad && { goal: f.ad.goal, spend: f.ad.spend, of: f.ad.of, opening: f.ad.opening }, page: r.page, date: r.date, stage: r.stage, way: r.way, form: r.form, draw: r.way === "voice" ? drawOf(r) : "", mine: r.mine, sent: J(r.hub_sent, null), at_time: r.at_time, buffer: r.buffer, skill_id: r.skill_id, ref_id: r.ref_id, script: !!r.script, blank: BLANK.test(r.script), edit: !!r.edit, clips: f.video?.clips.length ?? 0, made: !!f.video?.at, stale: !!f.video?.stale, fixed: !!f.video?.at || !!aiVoice(f.video), unclear: f.video?.clips.find((c) => c.voice)?.voice?.check?.unclear.length ?? 0, viral: f.viral, shots: n.length, done: n.filter((x) => x.done).length, url: r.url, posted_at: r.posted_at, views: r.views, saves: r.saves, leads: r.leads };
  });
}
export function addReel(p: any, b: { topic: string; skill_id?: number | null; ref_id?: number | null; page?: string; date?: string; notes?: string; way?: string; draw?: string; script?: string; ad?: Ad | null; form?: string }) {
  const s = b.skill_id ? skillsOf(p.id).find((x) => x.id === b.skill_id) : null;
  const ref = b.ref_id ? one("SELECT id FROM refs WHERE id=? AND profile_id=?", b.ref_id, p.id) : s?.refs[0] ? one("SELECT id FROM refs WHERE id=? AND profile_id=?", s.refs[0], p.id) : null;
  const mine: Record<string, any> = b.script?.trim() ? { script: b.script.trim(), stage: "scripted", mine: 1 } : {};
  return insert("reels", { profile_id: p.id, topic: b.topic, draw: b.draw || usualDraw(p.id), ...mine, skill_id: s?.id ?? null, ref_id: ref?.id ?? null, page: b.page || s?.page || "", date: b.date ?? "", notes: b.notes ?? "", ad: b.ad ? JSON.stringify(b.ad) : "", form: !b.ad && isForm(b.form) ? b.form : "", way: b.way ?? (!b.ad && b.form === "talk" ? "film" : undefined) ?? one("SELECT way FROM profiles WHERE id=?", p.id)?.way ?? "" });
}
/** The newest scripts in a line each, so the next one does not tell the same again. */
export const toldOf = (pid: number, not = 0) => all("SELECT topic, script FROM reels WHERE profile_id=? AND id!=? AND script!='' AND ad='' ORDER BY id DESC LIMIT 12", pid, not).map((x) => {
  const said = [...x.script.matchAll(/^(?!on screen|words on|first line)[^:[\n]{1,40}:\s*"(.+?)"?\s*$/gim)].map((m) => m[1] as string).filter((y) => y !== "...");
  return `- ${x.topic.slice(0, 140)} | ${(said[0] ?? "").slice(0, 120)} | ${said.slice(-2).join(" ").slice(0, 160)}`;
});
/** How the newest pieces of every kind asked for something, so the next one asks in another way. */
export const asksOf = (pid: number, not = { reel: 0, post: 0 }) => [
  ...all("SELECT script FROM reels WHERE profile_id=? AND id!=? AND script!='' ORDER BY id DESC LIMIT 6", pid, not.reel).map((x) => /\nCTA\b[^\n]*\n+([^\n]+)/.exec(x.script)?.[1]),
  ...all("SELECT caption FROM posts WHERE profile_id=? AND id!=? AND caption!='' ORDER BY id DESC LIMIT 6", pid, not.post).map((x) => x.caption.split("\n").map((l: string) => l.trim()).filter((l: string) => l && !l.startsWith("#")).at(-1)),
].filter((x): x is string => !!x).map((x) => x.slice(0, 160));
export const asksText = (list: string[]) => (list.length ? `\n<asks_used_lately>\nThe asks of the last pieces. No wording comes back. When the newest one asked to send, save or comment, this one brings an enquiry or a follower.\n${list.map((x) => `- ${x}`).join("\n")}\n</asks_used_lately>` : "");
/** Late Reels get the next free days, one a day, in their old order. */
export function moveLate(profileId: number) {
  const now = day(), late = all("SELECT id FROM reels WHERE profile_id=? AND archived='' AND stage!='posted' AND buffer=0 AND date!='' AND date<? ORDER BY date, id", profileId, now);
  const taken = new Set(all("SELECT date FROM reels WHERE profile_id=? AND archived='' AND stage!='posted' AND date>=?", profileId, now).map((x) => x.date)), d = new Date();
  for (const r of late) { do d.setDate(d.getDate() + 1); while (taken.has(day(d))); taken.add(day(d)); patch("reels", r.id, { date: day(d) }); }
  return late.length;
}

// ---------- without Claude: the stored formats and studies still do the groundwork ----------
/** The format's own skeleton with the topic on top. The person fills the blanks. */
export function plainScript(reel: any, skill: any, ref: any) {
  const s = ref?.study;
  return [skill?.skeleton || "HOOK: [first line and the words on screen]\nSCRIPT: [who says what]\nCTA: [one clear ask]",
    s ? `\nSOUND\n[What plays, and where it changes]\nHow the reference does it: ${s.sound}` : "\nSOUND\n[What plays, and where it changes]",
    s ? `\nSHOT NOTES\nHow the reference looks: ${s.visuals}` : "\nSHOT NOTES\n[Where, what is in frame one]", "\nCAPTION\n[First line must make sense alone]", "\nHASHTAGS\n[up to 3]"].join("\n").replace(/\[(?!ADD)/g, "[ADD: ");
}
export function plainShots(skill: any): Shots {
  const steps: string[] = skill?.steps?.length ? skill.steps : ["0-3s: frame one with the hook on screen", "3-20s: the situation", "20-30s: the payoff and the ask"];
  const shots = steps.map((t, i) => { const m = /^([\d.]+\s*[-–]\s*[\d.]+)\s*s?\s*[:.]\s*(.*)$/s.exec(t); return { n: i + 1, clip: `clip-${i + 1}`, time: m ? m[1].replace(/\s/g, "") : "", size: i ? "Medium" : "Close", angle: "Eye level", move: "", scene: "", action: m ? m[2] : t, comp: "", light: "", line: "", text: "", props: "" }; });
  return { summary: "", shots, setups: [{ name: "All shots", location: "", look: "", notes: "", shots: shots.map((s) => s.n) }], props: [], wardrobe: [], kit: [] };
}
export function plainEdit(reel: any, skill: any, ref: any, book: write.Playbook | null) {
  const shots = (reel.shots as Shots | null)?.shots ?? plainShots(skill).shots, rules = (n: string) => (book?.parts.find((p) => p.name === n)?.rules ?? []).slice(0, 4).map((r) => `- ${r.text}`).join("\n");
  return [`LENGTH: ${skill?.length || "[seconds]"}`, `REFERENCE: ${ref?.title ?? "[none chosen]"}`, "BEATS:", ...shots.map((s) => `${s.time || "[time]"} | ${s.clip} | ${s.text || "[words on screen]"} | ${s.action} | [sound here]`),
    `SOUND: ${ref?.study ? `the reference does this: ${ref.study.sound}` : "[what plays and where it changes]"}\n${rules("Music and sound")}`, `PACE: ${ref?.study?.edit ?? ""}\n${rules("Editing")}`, "COVER: [clearest face, 3 to 5 words]"].join("\n");
}

// ---------- the steps ----------
export type Step = "script" | "change" | "check" | "fix" | "shots" | "board" | "edit";
export const LABEL: Record<Step, string> = { script: "Writing the script", change: "Changing the script", check: "Scoring the script", fix: "Fixing the weak parts and scoring again", shots: "Planning the shots", board: "Drawing the storyboard", edit: "Planning the edit" };
/** Draws every shot of the list. Ticks and takes that change meanwhile are kept. */
async function board(profileId: number, id: number) {
  const read = () => JSON.parse(one("SELECT shots FROM reels WHERE id=?", id)?.shots || "null") as Shots | null, was = read(); if (!was?.shots.length) throw new Error("Plan the shots first.");
  const drawn = await drawBoard(profileId, was.shots), now = read(); if (now) patch("reels", id, { shots: JSON.stringify(withBoard(now, was.shots, drawn)) });
}
export async function doStep(id: number, step: Step, how = "", relabel?: (t: string) => void) {
  const reel = reelFull(one("SELECT * FROM reels WHERE id=?", id)), p = one("SELECT * FROM profiles WHERE id=?", reel.profile_id);
  const skill = skillsOf(p.id).find((s) => s.id === reel.skill_id) ?? null;
  if (!aiOn()) {
    const row = reel.ref_id ? one("SELECT * FROM refs WHERE id=?", reel.ref_id) : null, ref = row && refFull(row);
    if (step === "script" && reel.ad) { save(id, plainAdScript(reel.ad, reel.topic)); keepCopy(id, plainCopy(reel.ad, reel.topic, true)); }
    else if (step === "script") save(id, plainScript(reel, skill, ref));
    else if (step === "shots") patch("reels", id, { shots: JSON.stringify(plainShots(skill)) });
    else if (step === "edit") patch("reels", id, { edit: plainEdit(reel, skill, ref, playbookOf(p.id, !!reel.ad)) });
    else throw new Error("This needs Claude. Turn it on in Settings.");
    return;
  }
  const l = learned(p, reel.topic, reel.skill_id, reel.ref_id, !!reel.ad); // paid views say nothing about free ones, and the other way round
  const keep = <T>(v: T) => { if (one("SELECT script FROM reels WHERE id=?", id)?.script !== reel.script) throw new Error("The script changed while this was being made. Press it again."); return v; };
  const form = formOf(reel, l.ref, l.skill); if (!reel.ad && step === "script" && reel.form !== form) patch("reels", id, { form });
  if (!reel.ad) { reel.form = form; if (step === "script") { l.told = toldOf(p.id, id); l.asks = asksText(asksOf(p.id, { reel: id, post: 0 })); } }
  if (step === "script") patch("reels", id, { mine: 0 });
  if (step === "script" && reel.ad) { const r = keep(await write.writeAd(p, l, reel)); save(id, r.script); keepCopy(id, r); }
  else if (step === "script") {
    // A 3D story is written for the people of the brand, so they are there first.
    const people = (reel.way || p.way) === "voice" && drawOf(reel) !== "motion" && canFilm(), cast = people ? await readyCast(p, brandOf(p)).catch(() => null) : null;
    save(id, keep(await write.writeScript(p, l, { ...reel, script: "", people: people && !cast?.off ? castText(p) : "" })));
  }
  else if (step === "change") save(id, keep(await write.writeScript(p, l, reel, how)));
  else if (step === "check") { const v = await write.viralCheck(p, l, reel); patch("reels", id, { viral: JSON.stringify(keep(v)) }); }
  else if (step === "fix") {
    const weak = reel.viral?.gates.filter((g) => g.fix).map((g) => `${g.name}: ${g.fix}`) ?? [];
    if (!weak.length) throw new Error("Score the script first.");
    const next = keep(await write.writeScript(p, l, reel, `Fix these weak parts:\n${weak.join("\n")}`));
    save(id, next);
    patch("reels", id, { viral: JSON.stringify(await write.viralCheck(p, l, { ...reel, script: next })) });
  }
  else if (step === "shots") { patch("reels", id, { shots: JSON.stringify(keep(await write.planShots(p, l, reel))) }); relabel?.(LABEL.board); await board(p.id, id).catch((e) => { if (e?.name === "AbortError") throw e; console.error("Storyboard:", e?.message ?? e); }); } // the list is there, also without the pictures
  else if (step === "board") await board(p.id, id);
  else patch("reels", id, { edit: keep(await write.planEdit(p, l, reel)) });
}
/** The words for Ads Manager, and the openings to test. */
const keepCopy = (id: number, copy: object) => { const ad = adOf(one("SELECT ad FROM reels WHERE id=?", id)); if (ad) patch("reels", id, { ad: JSON.stringify(cleanAd(copy, ad)) }); };
/** Scripts from before this rule, which still wait for a picture that nobody can type. */
export function freeWaiting() { for (const r of all("SELECT id, script FROM reels WHERE stage IN ('idea','scripted') AND script LIKE '%[ADD:%'")) { const t = freePictures(r.script); if (t !== r.script) patch("reels", r.id, { script: t }); } }
/** A new script makes the old score out of date. An idea with a script moves one stage on. */
export function save(id: number, script: string) {
  script = freePictures(script);
  const r = reelFull(one("SELECT * FROM reels WHERE id=?", id));
  if (r.script === script) return;
  patch("reels", id, { script, ...(r.viral ? { viral: JSON.stringify({ ...r.viral, stale: true }) } : {}), ...(r.stage === "idea" && script ? { stage: "scripted" } : {}) });
}
export async function makeHooks(p: any, topic: string, pattern: string) {
  const l = learned(p, topic), ids = new Set([l.ref, ...l.near].filter(Boolean).map((r: any) => r.id));
  const list = await write.writeHooks(p, l, topic, pattern);
  for (const x of list.reverse()) insert("hooks", { profile_id: p.id, topic, text: x.text, pattern: x.pattern, why: x.why, ref_id: x.ref_id && ids.has(x.ref_id) ? x.ref_id : null });
}
export type Pick = { form?: string; topic: string; skill_id: number | null; ref_id: number | null; why: string };
/** Ideas nobody used yet: first the ones made from the customer's worries, then those waiting in the studies, best performing references first. */
export function storedIdeas(p: any, n = 60): Pick[] {
  const used = all("SELECT topic, ref_id FROM reels WHERE profile_id=?", p.id), have = new Set([...used, ...all("SELECT topic FROM posts WHERE profile_id=? AND topic!=''", p.id), ...all("SELECT topic FROM hidden WHERE profile_id=?", p.id)].map((x) => x.topic.toLowerCase())), skills = skillsOf(p.id, false);
  const how = performOf(p.id), lists = all("SELECT * FROM refs WHERE profile_id=? AND ad=0 AND study!='' AND verdict!='skip' AND archived=''", p.id).sort((a, b) => better(how.get(a.id)!, how.get(b.id)!)).map((r) => ((J(r.study, {}).ideas ?? []) as string[]).filter((t) => !have.has(t.toLowerCase())).map((topic) => ({ topic, skill_id: skills.find((s) => s.refs.includes(r.id))?.id ?? null, ref_id: r.id, why: `Built like: ${r.title}` })));
  const out: Pick[] = (all("SELECT topic, skill_id, ref_id, why, form FROM ideas WHERE profile_id=? ORDER BY id DESC", p.id) as Pick[]).filter((x) => !have.has(x.topic.toLowerCase())).slice(0, n);
  for (let i = 0; out.length < n && lists.some((l) => l[i]); i++) for (const l of lists) if (l[i] && out.length < n) out.push(l[i]);
  return out;
}
export const thoughtsOf = (id: number) => all("SELECT * FROM thoughts WHERE profile_id=? ORDER BY id DESC LIMIT 100", id).map((x) => ({ id: x.id, text: x.text, more: x.more, result: J(x.result, null) as write.Thought | null }));
/** Thinks about the person's own idea. What they wrote is never changed. */
export async function think(id: number) {
  const t = one("SELECT * FROM thoughts WHERE id=?", id), p = one("SELECT * FROM profiles WHERE id=?", t.profile_id), skills = skillsOf(p.id, false), refs = all("SELECT id, title, format FROM refs WHERE profile_id=? AND ad=0 AND study!='' AND verdict!='skip' AND archived=''", p.id);
  const x = await write.thinkOn(p, learned(p, `${t.text} ${t.more}`), t.text, t.more, J(t.result, null), skills, refs);
  patch("thoughts", id, { result: JSON.stringify({ ...x, ways: x.ways.map((w) => ({ ...w, skill_id: skills.some((s) => s.id === w.skill_id) ? w.skill_id : null, ref_id: refs.some((r) => r.id === w.ref_id) ? w.ref_id : null })) }) });
}
/** Ten new ideas for the Ideas page. */
export async function makeIdeas(p: any, focus: string) {
  const got = await weekPicks(p, 10, focus); if (!got.length) throw new Error("No new ideas came back. Try again.");
  for (const x of got.reverse()) insert("ideas", { profile_id: p.id, topic: x.topic.trim().slice(0, 300), why: x.why.trim(), skill_id: x.skill_id, ref_id: x.ref_id, form: x.form ?? "" });
}
export async function weekPicks(p: any, n: number, focus: string): Promise<Pick[]> {
  if (!aiOn()) return storedIdeas(p, n);
  const skills = skillsOf(p.id, false), refs = all("SELECT id, title, format FROM refs WHERE profile_id=? AND ad=0 AND study!='' AND verdict!='skip' AND archived=''", p.id), topics = ['reels', 'posts', 'ideas', 'hidden'].flatMap((t) => all(`SELECT topic FROM ${t} WHERE profile_id=? AND topic!=''`, p.id)).map((x) => x.topic);
  const got = await write.weekTopics(p, learned(p, focus || p.pains || ""), n, focus, skills, refs, topics, mixForms(refs.map((x) => x.format), n));
  return got.map((x) => ({ ...x, skill_id: skills.some((s) => s.id === x.skill_id) ? x.skill_id : null, ref_id: refs.some((r) => r.id === x.ref_id) ? x.ref_id : null }));
}
/** What it used stays in the total, but no later Reel with the same number may get it. */
export const removeReel = (id: number) => { run("UPDATE ai_usage SET made_for='deleted' WHERE made_for=?", `reel:${id}`); return run("DELETE FROM reels WHERE id=?", id); };

// ---------- filming several Reels in one sitting ----------
/** Older plans can leave a shot out of every setup. It gets a setup of its own, so it is not forgotten on the day. */
export function fullPlan(s: Shots | null): Shots | null {
  if (!s) return s;
  const rest = s.shots.map((x) => x.n).filter((n) => !s.setups.some((u) => u.shots.includes(n)));
  return rest.length ? { ...s, setups: [...s.setups, { name: s.setups.length ? "Other shots" : "All shots", location: "", look: "", notes: "", shots: rest }] } : s;
}
const wordsOf = (u: { name: string; location: string; look: string }) => new Set(`${u.name} ${u.location} ${u.look}`.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? []);
/** One order for the setups of several Reels. Each Reel keeps its own order; the next setup is the one most like the current place and clothes. */
export function mergeSetups<T extends { name: string; location: string; look: string }>(lists: T[][]): T[] {
  const left = lists.map((l) => [...l]).filter((l) => l.length), out: T[] = [];
  while (left.length) {
    const now = out.length ? wordsOf(out.at(-1)!) : new Set<string>();
    const like = left.map(([u]) => { const w = wordsOf(u), same = [...w].filter((x) => now.has(x)).length; return same / (w.size + now.size - same || 1); });
    const i = like.indexOf(Math.max(...like)); out.push(left[i].shift()!); if (!left[i].length) left.splice(i, 1);
  }
  return out;
}
/** Shots, order and things to bring for the chosen Reels of one profile. */
export function filmPlan(p: any, ids: number[]) {
  const list = all("SELECT * FROM reels WHERE profile_id=? AND archived='' AND stage!='posted'", p.id).filter((r) => ids.includes(r.id)).map(reelFull).filter((r) => r.shots?.shots.length).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  const once = (k: "props" | "wardrobe" | "kit") => [...new Map(list.flatMap((r) => r.shots![k] ?? []).map((x) => [x.trim().toLowerCase(), x.trim()])).values()].filter(Boolean);
  const setups = mergeSetups(list.map((r) => r.shots!.setups.map((u) => ({ ...u, reel: r.id, topic: r.topic, shots: u.shots.map((n) => r.shots!.shots.find((x) => x.n === n)).filter((x) => !!x) }))));
  return { setups: setups.filter((u) => u.shots.length), props: once("props"), wardrobe: once("wardrobe"), kit: once("kit") };
}
