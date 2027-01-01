import { voiceFor, womanOrMan } from "./who.js";
import { claimsCard, isOpen, reelChecks } from "./checks.js";
import { kindTag, BLANK, WORK, act, call, calm, h, icon, mmss, send, toast, usd, useLine, working, plain, SIZE, takesRow } from "./common.js";
import { aboutAd, costText, openingsCard, purpose, runCard, spendField, wordsCard } from "./ads.js";
import { hideIdea } from "./archive.js";
import { styleCard } from "./styles.js";
import { drawCard, drawField } from "./looks.js";
import { five } from "./learn.js";
import { newItem, schedule, sentLine } from "./calendar.js";
export const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export const plus = (d, n) => { const x = new Date(d + "T12:00"); x.setDate(x.getDate() + n); return new Date(x - x.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
export const day = (d) => new Date(d + "T00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
const STAGE = { idea: "Idea", scripted: "Script written", approved: "Approved", shot: "Filmed", edited: "Edited", scheduled: "Scheduled", posted: "Posted" };
const KEYS = Object.keys(STAGE);
/** The same place has another name when an AI voice speaks. */
export const nameOf = (r, k = r.stage) => (k === "approved" ? (r.way === "voice" ? "Ready for the voice" : r.way === "film" ? "Ready to film" : "Script approved") : k === "shot" ? (r.way === "voice" ? "Voice ready" : "Filmed") : k === "edited" ? "Video ready" : k === "posted" && r.ad ? "Running" : STAGE[k]);
/** What a person sees as steps, and which one is now. */
const stepsOf = (r) => ["Script", r.way === "voice" ? "Voice" : r.way === "film" ? "Film" : "Film or voice", "Video", r.ad ? "Run" : "Post", "Results"];
const stepAt = (r) => (r.stage === "posted" ? (r.views == null ? 4 : 5) : canEdit(r) ? 2 : [0, 0, 1, 2, 3, 3][KEYS.indexOf(r.stage)]);
/** The score out of 100, whatever the checks add up to. */
export const total = (v) => (v?.gates?.length ? { score: v.total ?? Math.round((v.gates.reduce((a, g) => a + g.score, 0) / (v.gates.reduce((a, g) => a + g.max, 0) || 1)) * 100), max: 100 } : null);
// ---------- made with AI, or shot by the person ----------
/** The two ways to make a video: its name, the short words for lists, its sign, and what happens. */
export const WAY = { voice: { t: "Made with AI", short: "With AI", sign: "ai", why: "No filming. The app makes the voice and the whole video." }, film: { t: "I shoot it", short: "You shoot", sign: "clip", why: "You film, and the app edits it. You get a folder for your clips." } };
/** Both ways side by side. Nothing is marked until somebody has chosen once. */
export const wayPick = (name, on, set, off = false) => h("div", { className: "seg wayseg", role: "radiogroup", ariaLabel: "How will you make it?" }, Object.entries(WAY).map(([k, x]) => h("label", null, h("input", { type: "radio", name, checked: on === k, disabled: off, onchange: (e) => set(k, e) }), h("span", null, icon(x.sign), x.t))));
/** The same choice with a question above it, for the windows where something new is planned. */
export const wayField = (name, on, set) => h("fieldset", { className: "field" }, h("legend", null, "How will you make it?"), wayPick(name, on, set));
/** Sign and short words, for lists. */
const waySign = (r, more) => { const x = WAY[r.way]; return [icon(x?.sign ?? "unsure"), h("span", null, x?.short ?? "AI or shoot?"), more ? icon("down") : null]; };
const OPEN = "Open the folder", PLAN = "Plan the shots", openFolder = (c, r) => async () => { await call(`/api/reels/${r.id}/shoot`, { open: true }); await c.refresh(true); };
/** Changes how a video is made, from a list. Once its voice or video is there, this is done on its own page. */
export const wayMark = (c, r) => (r.fixed || r.stage === "posted" ? (r.way ? h("span", { className: "how" }, waySign(r)) : null) : h("button", { className: `how${r.way ? "" : " none"}`, title: "Change how it is made", ariaLabel: `${WAY[r.way]?.t ?? "Not chosen yet"}. Change how to make ${plain(r.topic)}`, onclick: () => c.openDialog(h("h2", null, "How will you make it?"), h("p", { className: "soft" }, plain(r.topic)),
  h("div", { className: "ways" }, Object.entries(WAY).map(([k, x]) => h("button", { className: "btn", autofocus: r.way === k, ariaPressed: String(r.way === k), onclick: act(async () => { const { folder } = await call(`/api/reels/${r.id}`, { way: k }); c.dlg().close(); await c.refresh(true); if (folder) toast("Its folder for your clips is ready.", OPEN, act(openFolder(c, r))); }) }, h("b", null, icon(x.sign), x.t), h("span", { className: "soft small block" }, x.why)))), h("div", { className: "row" }, h("button", { className: "btn link", onclick: () => c.dlg().close() }, "Cancel"))) }, waySign(r, true)));
/** The voice a service made. A voiceover the person recorded is their own. */
const aiOf = (v) => v?.clips.find((x) => x.voice && x.voice.api !== "own"), ownOf = (v) => v?.clips.find((x) => x.voice?.api === "own");
/** On the page of one video. An AI voice that is there already gets deleted, so that is asked first. */
const setWay = (c, r) => act2(async (way) => {
  const V0 = aiOf(r.video); if (way === r.way && !(way === "film" && V0)) return;
  if (way === "film" && V0) return c.sure("Shoot it yourself instead?", "The AI voice is deleted, and the video has to be made again.", "Yes, I shoot it", async () => { part = "shots"; await sender(c, r)({ dropClip: V0.id })(); });
  try { await call(`/api/reels/${r.id}`, { way }); if (["shots", "voice"].includes(part)) part = way === "voice" ? "voice" : "shots"; } finally { await c.refresh(true); }
});
/** How many shots are ticked, and how many there are. `r` can be a list row or the open Reel, here and below. */
const ticks = (r) => { const a = r.shots?.shots; return Array.isArray(a) ? [a.filter((x) => x.done).length, a.length] : [r.done || 0, +r.shots || 0]; };
const clipsOf = (r) => r.video?.clips.length ?? (+r.clips || 0), filming = (r) => r.way === "film" && ["approved", "shot"].includes(r.stage);
/** There is something new in the folder to edit. While shots are ticked one by one and some are open, filming goes on. */
export const canEdit = (r) => { const [done, all] = ticks(r); return filming(r) && !!r.found?.ready && (r.stage === "shot" || !done || done === all); };
/** Where a video stands, for lists. */
export const stateOf = (r) => (!filming(r) ? nameOf(r) : r.found?.copying ? "Clips are coming in" : canEdit(r) || (r.stage === "shot" && clipsOf(r)) ? "Clips ready to edit" : r.stage === "shot" ? "Waiting for your clips" : nameOf(r));
/** How a list of videos is made, in one line. */
export const sums = (list) => { const at = (r) => (r.way === "voice" ? 0 : !r.way ? 5 : ["edited", "scheduled"].includes(r.stage) ? 4 : canEdit(r) || (r.stage === "shot" && clipsOf(r)) ? 2 : r.stage === "shot" ? 3 : 1);
  return [["ai", "with AI"], ["clip", "to shoot"], ["edit", "ready to edit"], ["folder", "waiting for clips"], ["check", "shot and edited"], ["unsure", "not chosen yet"]].map(([sign, t], i) => [sign, t, list.filter((r) => at(r) === i).length]).filter(([, , n]) => n).map(([sign, t, n]) => h("span", null, icon(sign), `${n} ${t}`)); };
const strong = (v) => { const t = total(v); return t && !v.stale && t.score / t.max >= 0.8; };
const page = (x) => (x ? x[0].toUpperCase() + x.slice(1) : "");

/** The card on top of every open item: which step this is, what to do, and the button for it. `open(i)` shows an earlier or later step, `seen` is the one on the screen. */
export const guide = (steps, at, open, seen, ...kids) => [h("ol", { className: "stages", ariaLabel: "Steps" }, steps.map((k, i) => { const go = open?.(i); return h("li", { className: `${i < at ? "done" : i === at ? "now" : ""}${i === seen ? " seen" : ""}`, ariaCurrent: i === at ? "step" : null }, go ? h("button", { onclick: go, ariaPressed: String(i === seen) }, k) : h("span", null, k)); })),
  h("section", { className: "card guide" }, ...kids)];
/** The one thing to do next. r can be a list row or the open Reel. */
export function next(c, r) {
  const set = (b, text) => async () => { await call(`/api/reels/${r.id}`, b); await c.refresh(true); if (text) toast(text); };
  const make = (step) => async () => { await call(`/api/reels/${r.id}/make`, { step }); await c.refresh(true); };
  const at = (t, to) => async () => { await c.go(`reels/${r.id}`, t); if (!to) return; const e = document.querySelector(to); e?.scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" }); if (e?.matches("input")) e.focus({ preventScroll: true }); };
  // when the way is chosen already, approving goes straight on: to the voice, or to filming
  const approve = async () => { const { folder } = await call(`/api/reels/${r.id}`, { stage: "approved" }); if (r.way) part = r.way === "voice" ? "voice" : "shots"; await c.refresh(true); if (folder) toast("Approved. Its folder for your clips is ready.", OPEN, act(openFolder(c, r))); };
  const [done, shots] = ticks(r), left = shots - done;
  if (!r.script) return { text: c.s.ai ? "Write the script" : "Start the script", hint: c.s.ai ? "Claude writes it from your topic and your customers' worries. You can change every word." : "It starts as an outline for you to fill in.", tab: "script", run: make("script") };
  const gaps = KEYS.indexOf(r.stage) < 2 ? blanksOf(r.script) : [];
  if (gaps.length) return { title: gaps.length === 1 ? "Complete this sentence" : "Complete these sentences", hint: "Type your own words into the boxes. They go straight into your script.", tab: "script", text: "Complete the script", run: at("script", ".blanks input"), form: () => blankForm(c, r, gaps) };
  if (KEYS.indexOf(r.stage) < 2 && (r.blank ?? BLANK.test(r.script))) return { text: "Fill in the blanks", hint: "Some places are marked [ADD]. Only you know these facts, so type them in.", tab: "script", run: async () => { await at("script")(); const a = document.querySelector("textarea.script"), i = a?.value.search(BLANK); a?.focus(); a?.setSelectionRange(i, a.value.indexOf("]", i) + 1); } };
  if (KEYS.indexOf(r.stage) < 2 && r.mine && !r.viral) return { text: "Approve the script", hint: "This is your own script. Nothing in it is changed. A score is optional.", tab: "script", run: approve, also: c.s.ai ? { text: "Score it first", run: make("check") } : null };
  if (KEYS.indexOf(r.stage) < 2) return !r.viral || r.viral.stale ? { text: "Score the script", hint: "This checks if the opening and the script hold people. Aim for 80 or more.", tab: "score", run: c.s.ai ? make("check") : at("score") } : strong(r.viral) ? { text: "Approve the script", hint: "The score is good. Read it once, and approve it if it sounds like you.", tab: "script", run: approve } : { text: "Fix the weak parts", hint: "The score is under 80. Fix the weak parts, or approve it if you like it as it is.", tab: "score", run: c.s.ai ? make("fix") : at("script"), also: { text: "Approve it anyway", run: approve } };
  const clips = r.video?.clips.length ?? r.clips ?? 0, made = r.video ? !!r.video.at : !!r.made, stale = made && !!(r.video?.stale ?? r.stale);
  const video = { text: stale ? "Make the video again" : "Make my video", hint: stale ? "Something changed after the video was made." : "The app cuts it and adds the captions.", tab: "edit", run: async () => { await call(`/api/reels/${r.id}/video`, {}); part = "edit"; await c.refresh(true); } };
  if (r.stage === "approved" && !r.way) return { text: "Choose how to make it", tab: "script", run: at("script"), choose: Object.entries(WAY).map(([k, x]) => ({ ...x, run: async () => { await call(`/api/reels/${r.id}`, { way: k }); part = k === "voice" ? "voice" : "shots"; await c.refresh(true); } })) };
  if (r.stage === "approved" && r.way === "voice") return { text: "Make the voice", hint: "Choose a voice below, then press this. Nothing to film.", tab: "voice", run: async () => { if (part === "voice" && document.getElementById("voice")) return document.querySelector("#makevoice, #voice .addkey")?.click(); await at("voice")(); } };
  if (filming(r)) {
    const F = r.found, folder = { text: OPEN, run: openFolder(c, r) }, pick = () => document.querySelector("#clips .btn"), here = r.stage === "shot" ? "edit" : "shots";
    const cut = { text: "Edit what I shot", title: `${F?.text} found`, hint: F?.have?.voice || ownOf(r.video) ? "Your voice carries the video. Your clips are shown over it, with captions." : c.s.ai ? "The app keeps your best takes, cuts the pauses, and adds the hook and captions." : "The app cuts the pauses and adds captions.", tab: "edit", run: async () => { await call(`/api/reels/${r.id}/shoot`, { edit: true }); part = "edit"; await c.refresh(true); }, also: folder };
    const byHand = { text: "Choose clips here", run: async () => { if (part === "edit" && pick()) return pick().click(); if (r.stage === "approved") await call(`/api/reels/${r.id}`, { stage: "shot" }); await at("edit")(); pick()?.focus(); } };
    if (F?.copying) return { ...folder, wait: `${F.copying} ${F.copying === 1 ? "file is" : "files are"} still coming in`, hint: "The app goes on by itself when they are there.", tab: here };
    if (canEdit(r)) return cut;
    if (r.stage === "approved" && (left || !shots)) return { ...(!shots ? { text: PLAN, hint: "You get every shot with its words, light and place, in the order that films fastest. Your clips go into the folder of this video.", run: make("shots") } : { text: left === 1 ? (done ? "Film the last shot" : "Film 1 shot") : done ? `Film the other ${left} shots` : `Film ${shots} shots`, hint: "Film with your phone and tick each shot. Then put the clips into the folder of this video.", run: at("shots", ".shot:not(.did)") }), tab: "shots", also: F?.ready ? cut : clips ? video : null };
    if (!clips) return { ...folder, hint: `${r.stage === "approved" ? "Every shot is ticked. " : ""}Put your clips into the folder. The app finds them by itself.`, tab: here, also: byHand };
    return video;
  }
  if (r.stage === "shot") {
    // An AI voice is always heard first. The video only starts when the person presses for it.
    if (r.way === "voice" && !r.video) return { text: "Listen to the voice", hint: "Hear it first, then make the video.", tab: "voice", run: at("voice") };
    const a = r.way === "voice" ? aiOf(r.video) : null, bad = a?.voice.check?.unclear.length ?? 0;
    return a ? { ...video, title: "Listen to the voice", hint: bad ? `${bad === 1 ? "One line may be unclear." : `${bad} lines may be unclear.`} You find ${bad === 1 ? "it" : "them"} in the Voice step.` : "If it sounds right, make the video. If not, change the voice, the speed or the words.", tab: "voice", player: a.voice.file, also: { text: "Change the voice", run: async () => { await at("voice", "#voice")(); const d = document.querySelector("#voice details"); if (d) d.open = true; } } } : video;
  }
  if (r.stage === "edited" || r.stage === "scheduled") {
    const posted = { text: "I posted it", hint: "Press this when it is live.", tab: "post", run: async () => { part = "results"; await set({ stage: "posted" }, "Posted. Add the views in a few days, so we learn from it.")(); } };
    if (r.ad) { const live = { text: "It is running", run: async () => { part = "results"; await set({ stage: "posted" }, "Good. Add what it cost in a few days, so the next ads learn from it.")(); } }; return stale ? { ...video, tab: "edit" } : { text: "Download the video", hint: "Watch it first. Then add it with the words below in Meta Ads Manager.", tab: "post", run: async () => { if (!made) return at("post")(); location.href = `/cut/${r.id}/video?dl`; }, also: live }; }
    if (!made) return posted;
    if (!stale && isOpen(r.video?.report)) return { text: "See what was found", hint: "The app checked the finished video. Fix it with one press, or keep it.", tab: "edit", run: at("edit", "#checks button"), also: posted };
    const plan = { text: r.sent ? "Send again" : "Schedule and post", hint: "Watch the video first. Then choose the day and the time.", tab: "post", run: () => schedule(c, `/api/reels/${r.id}/hub`, { date: r.date, time: r.at_time, sent: r.sent }) };
    if (r.video && (c.s.hub.on || c.s.hub.linked) && !stale) return r.sent && !r.sent.full && !r.sent.again ? posted : r.sent ? { ...posted, also: plan } : { ...plan, also: posted };
    return r.video ? { text: "Download the video", hint: "Watch it first. Then download it and post it.", tab: "post", run: async () => { location.href = `/cut/${r.id}/video?dl`; }, also: posted } : { text: "Watch and post it", tab: "post", run: at("post") };
  }
  if (r.ad && r.views == null) return { text: "Add the results", hint: "Copy the numbers from Ads Manager after a few days. The next ads learn from them.", tab: "results", run: at("results", ".nums input") };
  return r.views == null ? { text: "Add the views", hint: "Copy the numbers from Instagram after a few days. The next scripts learn from them.", tab: "results", run: at("results", ".nums input") } : null;
}

let part = "script", order = "film";
export const setPart = (p) => { part = p; };
/** When work ends, the open Reel shows the part its next step is about. The voice stays, so it can be listened to. */
export const toNext = (c, r) => { const n = next(c, r); if (n?.tab && part !== "voice") part = n.tab; return n; };
/** The kind of script: to the camera, a story, an acted scene. Empty follows the reference. */
export const formName = (c, k) => c.s.forms?.find((x) => x[0] === k)?.[1];
const formField = (c, v, on) => h("label", { className: "field" }, h("span", null, "Kind of script"), h("select", { onchange: (e) => on(e.target.value) }, v ? null : h("option", { value: "" }, "Like the reference"), (c.s.forms ?? []).map(([k, t]) => h("option", { value: k, selected: k === v }, t))));
export const ideaRow = (c, x) => h("div", { className: "row off away" }, h("span", { className: "grow" }, x.form ? h("span", { className: "tag" }, formName(c, x.form)) : null, h("b", { className: "block" }, plain(x.topic)), h("span", { className: "soft small block" }, x.why)), h("button", { className: "btn", onclick: () => newItem(c, "", x) }, "Use it"), h("button", { className: "btn link", ariaLabel: `Archive the idea: ${x.topic}`, onclick: hideIdea(c, x.topic) }, "Archive"));
// ---------- filming several in one sitting ----------
/** Some shots have a part in another setup too. */
const both = (a) => (a.length ? h("p", { className: "warn small" }, `Part of this shot is filmed in: ${a.map((x) => x.name).join(", ")}. Tick it when both are done.`) : null);
let film = { key: "", plan: null, error: "" }, openAt = null;
export function filmView(c) {
  const { s } = c, slot = `film:${s.profile.id}`, all = s.reels.filter((r) => r.script && r.way !== "voice" && ["scripted", "approved"].includes(r.stage)).sort((a, b) => (a.date || "9").localeCompare(b.date || "9"));
  const has = all.filter((r) => r.shots), none = all.filter((r) => !r.shots && r.stage === "approved" && r.way === "film");
  let on; try { on = JSON.parse(localStorage[slot]); } catch { on = null; }
  on = (Array.isArray(on) ? on : [has.find((r) => r.done < r.shots)?.id]).filter((id) => has.some((r) => r.id === id));
  const key = `${s.profile.id}:${on}`, load = async () => { try { const plan = on.length ? await call(`/api/profiles/${s.profile.id}/film`, { ids: on }) : null; if (film.key === key) film = { key, plan, error: "" }; } catch (e) { film = { key, plan: null, error: e.message }; } };
  if (film.key !== key) { film = { key, plan: null, error: "" }; openAt = null; void load().then(() => c.route[1] === "together" && c.draw()); }
  const pick = (id, yes) => { localStorage[slot] = JSON.stringify(yes ? [...on, id] : on.filter((x) => x !== id)); c.draw(); };
  const info = (r) => h("span", { className: "grow" }, plain(r.topic), h("span", { className: "soft small block" }, [page(r.page), r.buffer ? "Spare Reel" : r.date ? day(r.date) : "No date", r.shots ? (r.done === r.shots ? "All shots filmed" : r.done ? `${r.shots - r.done} of ${r.shots} shots left` : `${r.shots} shots`) : ""].filter(Boolean).join(", ")));
  const P = film.plan, shots = P ? [...new Map(P.setups.flatMap((u) => u.shots.map((x) => [`${u.reel}-${x.n}`, x]))).values()] : [], done = shots.filter((x) => x.done).length, need = P ? [["Props", P.props], ["Clothes", P.wardrobe], ["Kit", P.kit]].filter(([, a]) => a.length) : [];
  const now = P ? P.setups.findIndex((u) => u.shots.some((x) => !x.done)) : -1, at = openAt ?? now;
  return [has.length ? h("section", { className: "card" }, h("h2", null, "Which Reels do you film today?"), has.map((r) => h("label", { className: "row tick off" }, h("input", { type: "checkbox", checked: on.includes(r.id), onchange: (e) => pick(r.id, e.target.checked) }), info(r)))) : null,
    !all.length ? h("section", { className: "card" }, h("p", { className: "soft" }, "Reels show here once they have a script.")) : null,
    film.error ? h("p", { className: "err", role: "alert" }, film.error) : on.length && !P ? h("p", { className: "busy", role: "status" }, "Getting the shots") : null,
    P ? h("section", { className: "card" }, h("h2", null, `${done} of ${shots.length} shots filmed`), h("p", { className: "soft" }, on.length > 1 ? `${P.setups.length} setups in ${on.length} Reels. Similar places and clothes come one after another where possible.` : `${P.setups.length === 1 ? "1 setup" : `${P.setups.length} setups`}. Film them in this order.`),
      need.length ? h("details", null, h("summary", null, icon("check"), "What to bring"), h("div", { className: "field" }, need.map(([t, a]) => h("div", null, h("b", null, t), h("ul", { className: "list" }, a.map((x) => h("li", null, x))))))) : null) : null,
    ...(P ? P.setups.map((u, i) => {
      const left = u.shots.filter((x) => !x.done).length;
      return h("section", { className: "card setup" }, h("button", { className: "setup-head", ariaExpanded: String(i === at), onclick: () => { openAt = i === at ? -2 : i; c.draw(); } }, h("span", { className: `num2${left ? "" : " ok"}` }, left ? i + 1 : "✓"), h("span", { className: "grow" }, h("b", null, u.name), on.length > 1 ? h("span", { className: "soft small block" }, u.topic) : null, h("span", { className: "soft small block" }, left ? `${left === u.shots.length ? "" : `${left} of `}${u.shots.length} ${u.shots.length === 1 ? "shot" : "shots"}${left === u.shots.length ? "" : " left"}` : "Filmed"))),
        i === at ? [[u.location, u.look].filter(Boolean).map((x) => h("p", { className: "soft" }, x)), u.notes ? h("p", null, u.notes) : null, u.shots.flatMap((x) => [h("hr"), both(P.setups.filter((o) => o !== u && o.reel === u.reel && o.shots.some((y) => y.n === x.n))), shotCard(u.reel, x, async () => { openAt = left === 1 && !x.done ? null : i; await load(); await c.refresh(true); })])] : null);
    }) : []),
    none.length ? h("section", { className: "card" }, h("h2", null, `No shot plan yet (${none.length})`), s.ai ? null : h("p", { className: "soft" }, "Claude is off. Turn it on in Settings to plan shots."), none.map((r) => h("div", { className: "off" }, h("div", { className: "row" }, info(r), h("button", { className: "btn", disabled: !!s.jobs[`reel:${r.id}`]?.busy, onclick: act(maker(c, r)("shots")) }, "Plan the shots")), working(c, `reel:${r.id}`)))) : null];
}

// ---------- hooks ----------
const PATTERN = ["Name a pain", "Number, then the real number", "Give a task", "Attack a belief", "POV or before and after", "A question", "A character in a scene", "Real price or proof"];
export function hooksView(c) {
  const { s } = c, id = s.profile.id, topic = h("input", { type: "text", maxLength: 300, placeholder: "What is the Reel about?", ariaLabel: "What is the Reel about?" }), kind = h("select", { ariaLabel: "Kind of hook" }, h("option", { value: "" }, "Mix of all kinds"), PATTERN.map((x) => h("option", { value: x }, x)));
  const groups = [...new Set(s.hooks.map((x) => x.topic))], openers = s.book?.voice.openers ?? [];
  return [h("section", { className: "card" }, h("h2", null, "Write 10 hooks"), topic, h("div", { className: "row" }, kind, h("button", { className: "btn", disabled: s.jobs[`hooks:${id}`]?.busy, onclick: act(async () => { if (!topic.value.trim()) return topic.focus(); if (!s.ai) return c.needClaude("Writing hooks"); await call(`/api/profiles/${id}/hooks`, { topic: topic.value, pattern: kind.value }); topic.blur(); await c.refresh(true); }) }, "Write hooks")), working(c, `hooks:${id}`)),
    ...groups.map((g) => h("section", { className: "card" }, h("h2", null, g), s.hooks.filter((x) => x.topic === g).map((x) => h("div", { className: "row off" }, h("span", { className: "grow" }, x.text, h("span", { className: "soft small block" }, [x.pattern, x.why].filter(Boolean).join(". "))), h("button", { className: "btn", onclick: () => newReel(c, { topic: g, notes: `Open with: ${x.text}`, ref_id: x.ref_id }) }, "Use it"), h("button", { className: "btn link", onclick: act(async () => { await call(`/api/hooks/${x.id}/remove`, {}); await c.refresh(true); }) }, "Remove"))))),
    s.skills.some((k) => !k.ad) ? h("section", { className: "card" }, h("h2", null, "Openings that worked"), h("p", { className: "soft" }, "From your formats. Put your own words in the brackets."), s.skills.filter((k) => !k.ad).map((k) => h("div", { className: "row off" }, h("span", { className: "grow" }, k.hook, h("span", { className: "soft small block" }, k.name)), h("button", { className: "btn", onclick: () => newReel(c, { skill_id: k.id, notes: `Open with: ${k.hook}` }) }, "Use it"))), openers.length ? h("details", null, h("summary", null, "More real examples"), h("ul", { className: "list" }, openers.map((x) => h("li", null, x)))) : null) : null];
}

// ---------- making new ones ----------
const formatPick = (c, v, on, ad = false) => h("label", { className: "field" }, h("span", null, "Format"), h("select", { onchange: (e) => on(Number(e.target.value) || null) }, h("option", { value: "" }, "No format"), c.s.skills.filter((k) => !!k.ad === ad || k.id === v).map((k) => h("option", { value: k.id, selected: k.id === v }, k.name))));
const refPick = (c, v, on, ad = false) => h("label", { className: "field" }, h("span", null, "Build it like"), h("select", { onchange: (e) => on(Number(e.target.value) || null) }, h("option", { value: "" }, ad ? "The closest ad you saved" : "No reference"), c.s.refs.filter((r) => (r.ad === ad && r.studied && r.verdict !== "skip") || r.id === v).map((r) => h("option", { value: r.id, selected: r.id === v }, r.title))));
const pagePick = (c, v, on) => { const all = [...new Set([...c.s.reels, ...c.s.skills].map((x) => x.page).filter(Boolean))]; return all.length ? h("label", { className: "field" }, h("span", null, "Page"), h("select", { onchange: (e) => on(e.target.value) }, h("option", { value: "" }, "Any"), all.map((x) => h("option", { value: x, selected: x === v }, page(x))))) : null; };
// ---------- facts that only the person knows ----------
const GAP = /\[ADD\b:?\s*([^\]]*)\]/gi;
const gapKey = (n) => (n.trim() || "the missing fact").toLowerCase();
/** The sentences of a script that wait for a fact, each once and as pieces: words, and blanks to fill. A spoken sentence explains a fact best, so it comes first.
 *  A line that starts with "Optional" can be skipped, and so can what is only needed for it. */
export function blanksOf(script = "") {
  const lines = String(script ?? "").split("\n").filter((x) => x.match(GAP)).map((text) => ({ text, said: /["“”]/.test(text), maybe: /^\W*optional\b/i.test(text) })), keysIn = (t) => [...t.matchAll(GAP)].map((m) => gapKey(m[1]));
  const skip = new Set(lines.filter((x) => x.maybe).flatMap((x) => keysIn(x.text)).filter((k) => !lines.some((x) => !x.maybe && x.said && keysIn(x.text).includes(k)))), seen = new Set(), out = [];
  for (const x of [...lines].sort((a, b) => b.said - a.said)) {
    const parts = x.text.trim().replace(/^[^":“\[]{1,24}:\s*(?=["“])/, "").split(/(?<=[.!?]["”]?)\s+(?![^\[]*\])/);
    for (const [i, one] of parts.entries()) {
      const keys = keysIn(one); if (!keys.some((k) => !seen.has(k))) continue; keys.forEach((k) => seen.add(k));
      // A blank that is a whole sentence says little by itself, so the sentence before it is shown too.
      const alone = !one.replace(GAP, "").match(/\p{L}/u), t = ((alone && i ? `${parts[i - 1]} ` : "") + one).replace(/^say:\s*/i, "").replace(/^["“]|["”]$/g, ""), pieces = []; let at = 0;
      for (const m of t.matchAll(GAP)) { const name = m[1].trim() || "the missing fact"; pieces.push(t.slice(at, m.index), { key: gapKey(name), name }); at = m.index + m[0].length; } pieces.push(t.slice(at));
      out.push({ pieces: pieces.filter(Boolean), maybe: keys.every((k) => skip.has(k)), claim: alone && /,?\s*\(?(only )?if (it is |it's )?true\)?$/i.test(keys[0]) });
    }
  }
  return out;
}
/** A claim that is only said when it is true, as a sentence. */
export const claimOf = (name) => { const t = name.replace(/,?\s*\(?(only )?if (it is |it's )?true\)?$/i, "").trim(); return t.charAt(0).toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? "" : "."); };
/** Puts the answers in their places. What is still empty stays marked. A word that already stands before the blank is not said twice, and neither is a full stop. */
export const fillBlanks = (text, answers) => String(text ?? "").replace(GAP, (t, n, at, all) => {
  const a = answers[gapKey(n)]; if (a === "-") return ""; let v = a?.trim(); if (!v) return t;
  const before = all.slice(0, at).match(/([\p{L}\p{M}]+)\s+$/u)?.[1]?.toLowerCase(), [first, ...rest] = v.split(/\s+/); if (before && rest.length && first.toLowerCase() === before) v = rest.join(" ");
  return /^[.!?,]/.test(all.slice(at + t.length)) ? v.replace(/[.!?,]+$/, "") : v;
}).replace(/[ \t]+(?=["”]?$)/gm, "");
/** Takes the optional lines out that nobody filled in. */
export const dropOptional = (text, list) => { const keys = new Set(list.filter((x) => x.maybe).flatMap((x) => x.pieces.filter((p) => p.key).map((p) => p.key))); return String(text ?? "").split("\n").filter((x) => !(/^\W*optional\b/i.test(x) && x.match(GAP))).join("\n").replace(GAP, (t, n) => (keys.has(gapKey(n)) ? "not given" : t)); };
const typed = (id) => { try { return JSON.parse(localStorage[`blanks-${id}`] ?? "{}"); } catch { return {}; } };
/** A longer name does not fit into its box, so it stands above it. */
const LONG = 40;
export function blankForm(c, r, gaps, save) {
  const mine = typed(r.id), keep = () => { localStorage[`blanks-${r.id}`] = JSON.stringify(mine); }, must = gaps.filter((g) => !g.maybe), maybe = gaps.filter((g) => g.maybe), keysOf = (l) => l.flatMap((g) => g.pieces.filter((p) => p.key).map((p) => p.key)), done = (l) => keysOf(l).every((k) => mine[k]?.trim());
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const box = (p) => h("input", { type: "text", maxLength: 200, value: mine[p.key] ?? "", autocomplete: "off", ariaLabel: cap(p.name), placeholder: p.name.length > LONG ? "Type it here" : p.name, size: p.name.length > LONG ? 44 : Math.min(44, Math.max(12, p.name.length + 2)), oninput: (e) => { mine[p.key] = e.target.value; keep(); for (const o of e.target.form.querySelectorAll("input[data-k]")) if (o !== e.target && o.dataset.k === p.key) o.value = e.target.value; } });
  const row = (g) => {
    if (g.claim) { // nothing to type: it is true or it is not
      const p = g.pieces.find((x) => x.key), words = claimOf(p.name), pick = (v, t) => h("button", { type: "button", className: "btn", ariaPressed: String(mine[p.key] === v), onclick: (e) => { mine[p.key] = v; keep(); for (const b of e.target.parentElement.children) b.setAttribute("aria-pressed", String(b === e.target)); } }, t);
      return h("fieldset", { className: "sentence field" }, h("legend", null, `Is this true? “${words}”`), h("div", { className: "row picks" }, pick(words, "Yes, say it"), pick("-", "No, leave it out")));
    }
    const long = g.pieces.filter((p) => p.key && p.name.length > LONG);
    return h("div", null, long.map((p) => h("p", { className: "soft small" }, `Needed: ${p.name}`)), h("p", { className: "sentence" }, g.pieces.map((p) => { if (!p.key) return p; const x = box(p); x.dataset.k = p.key; return x; })));
  };
  return h("form", { className: "field gap blanks", onsubmit: act(async (e) => {
    e.preventDefault(); const empty = [...e.target.querySelectorAll(".must input")].find((x) => !x.value.trim()); if (!keysOf(gaps).some((k) => mine[k]?.trim())) return empty?.focus();
    const all = done(must), skip = all && !keysOf(maybe).some((k) => mine[k]?.trim()), put = (t) => fillBlanks(skip ? dropOptional(t, gaps) : t, mine), topic = save ? "" : put(r.topic);
    if (save) await save(put); else await call(`/api/reels/${r.id}`, { script: put(r.script), ...(topic !== r.topic ? { topic } : {}) }); delete localStorage[`blanks-${r.id}`]; await c.refresh(true); toast(all ? (save ? "All blanks are filled." : "The script is complete.") : "Saved. The empty ones are still open.");
  }) }, h("div", { className: "must" }, must.map(row)),
    maybe.length ? h("details", { open: !must.length || keysOf(maybe).some((k) => mine[k]?.trim()) }, h("summary", null, "Real numbers, only if you have them"), h("p", { className: "soft small" }, "You can skip this. Then this part is taken out of the script."), maybe.map(row)) : null,
    h("div", { className: "row" }, h("button", { className: "btn main", type: "submit" }, "Save and go on")));
}
/** A script that is written already. It is kept word for word, and Claude is not asked. */
const pasteBox = (value = "") => h("textarea", { className: "script", rows: 9, maxLength: 20000, value, placeholder: "Paste or type it here, just the words that are spoken. Parts like HOOK, SCRIPT and CTA are understood too." });
/** "I already have a script": opens the box for it, and tells the window around it. */
export function ownBox(changed) {
  const mine = pasteBox(), own = h("details", { ontoggle: () => { changed(own.open); if (own.open) mine.focus(); } }, h("summary", null, icon("script"), "I already have a script"), h("div", { className: "field" }, mine, h("p", { className: "soft small" }, "It stays exactly as you wrote it. No Claude credit is used.")));
  return { mine, own };
}
function ownScript(c, r) {
  const area = pasteBox(r.script);
  c.openDialog(h("h2", null, "Add your script"), h("label", { className: "field" }, h("span", null, "Your script"), area), h("p", { className: "soft small" }, "It stays exactly as you wrote it. No Claude credit is used."), h("div", { className: "row" }, h("button", { className: "btn main", onclick: act(async () => { if (!area.value.trim()) return area.focus(); await call(`/api/reels/${r.id}`, { script: area.value.trim(), mine: true }); c.dlg().close(); part = "script"; await c.refresh(true); }) }, "Use this script"), h("button", { className: "btn link", onclick: () => c.dlg().close() }, "Cancel"))); area.focus();
}
export function newReel(c, from = {}) {
  const v = { topic: "", skill_id: null, ref_id: null, page: "", date: "", notes: "", form: "", way: from.form === "talk" ? "film" : c.s.profile.way, draw: c.s.draw, ...from }, topic = h("textarea", { rows: 2, value: v.topic, maxLength: 300, placeholder: "One situation or one claim" });
  // An ad is built like a saved ad, everything else like a saved Reel.
  const build = h("div", { className: "field" }), show = (ad) => build.replaceChildren(...(ad ? [] : [formField(c, v.form, (x) => { v.form = x; })]), formatPick(c, v.skill_id, (x) => { v.skill_id = x; }, ad), refPick(c, v.ref_id, (x) => { v.ref_id = x; }, ad)); show(!!v.ad);
  const goal = purpose(c.s, v.ad, (ad) => { v.skill_id = v.ref_id = null; show(ad); });
  const made = drawField("newdraw", v.draw, (k) => { v.draw = k; }); made.hidden = v.way !== "voice";
  // With a script of their own there is nothing to write, so the button takes it as it is.
  const { mine, own } = ownBox((on) => { build.hidden = on; first.textContent = on ? "Use my script" : write1; });
  const write1 = c.s.ai ? "Write the script" : "Start the script", first = h("button", { className: "btn main", onclick: (e) => (own.open ? take : go(true))(e) }, write1);
  const take = act(async () => { if (!mine.value.trim()) return mine.focus(); const { ids } = await call(`/api/profiles/${c.s.profile.id}/reels`, { ...v, topic: topic.value, ad: goal.ad(), script: mine.value }); c.dlg().close(); await c.go(`reels/${ids[0]}`, "script"); });
  const go = (write) => act(async () => { if (!topic.value.trim()) return topic.focus(); const { ids } = await call(`/api/profiles/${c.s.profile.id}/reels`, { ...v, topic: topic.value, ad: goal.ad(), write }); c.dlg().close(); await c.go(`reels/${ids[0]}`, "script"); });
  c.openDialog(h("h2", null, v.ad ? "New ad" : "New Reel"), "ad" in from || "way" in from ? null : h("fieldset", { className: "field" }, h("legend", null, "What is it for?"), goal.pick), h("label", { className: "field" }, h("span", null, "What is it about?"), topic), goal.more, "way" in from ? null : wayField("newreel", v.way, (k) => { v.way = k; made.hidden = k !== "voice"; }), made, own, build, pagePick(c, v.page, (x) => { v.page = x; }), h("label", { className: "field" }, h("span", null, "Post it on"), h("input", { type: "date", min: today(), value: v.date, onchange: (e) => { v.date = e.target.value; } })), v.notes ? h("p", { className: "soft small" }, v.notes) : null,
    c.s.ai ? null : h("p", { className: "soft small" }, "Claude is off, so the script starts as the format's outline for you to fill in."),
    h("div", { className: "row" }, first, h("button", { className: "btn", onclick: go(false) }, "Save as an idea")));
}
// ---------- one Reel ----------
export function editor(c, id) {
  const { s } = c, r = s.reel; if (!r || r.id !== id) return h("p", { className: "busy", role: "status" }, "Opening the Reel");
  const n = next(c, r), j = s.jobs[`reel:${id}`], t = total(r.viral), save = (b) => call(`/api/reels/${id}`, b);
  const V0 = aiOf(r.video), at = stepAt(r), made = !!r.video?.at, second = r.way === "voice" || (V0 && !r.way) ? "voice" : "shots", STEP = ["script", second, "edit", "post", "results"];
  const can = [true, !!r.script, !!(r.way || r.video), made || KEYS.indexOf(r.stage) >= 4, r.stage === "posted"], named = { score: 0, script: 0, shots: 1, voice: 1, edit: 2, post: 3, details: 3, results: 4 }[part] ?? 0, seen = can[named] ? named : 0;
  if (seen !== named) part = "script"; else if (seen === 1) part = second;
  const has = j?.busy ? [] : [n?.text, n?.also?.text]; // the buttons in the card on top are not shown a second time below it
  const score = scorePart(c, r, save, !!j?.busy), info = ["Reel", r.ad?.of ? `opening “${r.ad.opening}”` : "", page(r.page), r.buffer ? "Spare Reel" : r.date ? day(r.date) : "No date", r.script ? stateOf(r) : ""].filter(Boolean).join(", ");
  const late = made && KEYS.indexOf(r.stage) >= 4 && r.found?.ready;
  return [h("div", { className: "titled" }, h("h2", { className: "open-title" }, plain(r.topic)), h("p", { className: "soft small" }, kindTag(r.ad), " ", info)),
    waySet(r) || n?.choose ? null : h("div", { className: "wayrow" }, wayPick("way", r.way, (k, e) => { if (V0) e.target.closest(".seg").querySelector("input").checked = true; void setWay(c, r)(k); }, !!j?.busy)),
    guide(stepsOf(r), at, (i) => (can[i] ? () => { part = STEP[i]; c.draw(); } : null), seen,
      j ? working(c, `reel:${id}`) : null, j?.busy ? null : n?.choose ? [h("h2", null, "How will you make it?"), h("div", { className: "ways" }, n.choose.map((x) => h("button", { className: "btn", onclick: act(x.run) }, h("b", null, icon(x.sign), x.t), h("span", { className: "soft small block" }, x.why))))]
        : n ? [n.title ? h("h2", null, n.title) : null, n.wait ? h("p", { className: "busy", role: "status" }, n.wait) : null, n.hint ? h("p", null, n.hint) : null, n.player ? h("audio", { id: "hearfirst", src: `/cut/${r.id}/voice?${n.player}`, controls: true, preload: "metadata", ariaLabel: "The AI voice", style: { width: "100%" } }) : null, n.form ? n.form() : h("div", { className: "row" }, h("button", { className: n.wait ? "btn" : "btn main", onclick: act(n.run) }, n.text), n.also ? h("button", { className: "btn", onclick: act(n.also.run) }, n.also.text) : null)] : h("p", null, "All steps are done. The next scripts learn from these numbers."),
      late && !j?.busy ? h("div", { className: "note" }, h("span", null, h("b", null, `New in your folder: ${low(r.found.text)}`), h("span", { className: "soft small block" }, r.found.n > 1 ? "They are not in this video yet." : "It is not in this video yet.")), h("button", { className: "btn", onclick: () => c.sure("Make the video again?", "The new files are taken in, and the words and cuts are made new. Your changes to the lines are replaced.", "Make it again", async () => { await call(`/api/reels/${id}/shoot`, { edit: true }); part = "edit"; await c.refresh(true); }) }, r.found.n > 1 ? "Use them" : "Use it")) : null,
      sentLine(r.sent), !s.ai && at < 1 ? h("p", { className: "soft small" }, "Claude is off. Turn it on in Settings to get full scripts, checks and plans written from everything learned.") : null),
    ...[() => [h("div", { className: `pair${part === "score" ? " score" : ""}` }, h("div", null, scriptPart(c, r, save, !!j?.busy)), h("div", null, claims(c, r, !!j?.busy), score, built(c, r, save))), r.ad && r.script ? openingsCard(c, "reels", r, firstOf(r)) : null], () => (second === "voice" ? voicePart : shotsPart)(c, r, save, !!j?.busy, has), () => videoPart(c, r, save, !!j?.busy, has), () => [postPart(c, r, save), r.ad ? h("div", { className: "pair" }, h("div", null, runCard(c, r), openingsCard(c, "reels", r, firstOf(r))), h("div", null, wordsCard(c, "reels", r))) : null], () => [resultsPart(c, r, save), r.ad ? openingsCard(c, "reels", r, firstOf(r)) : null]][seen](),
    h("section", { className: "card fold" }, h("details", null, h("summary", null, "Topic, date and notes"), h("div", { className: "field" }, detailsPart(c, r, save))))];
}
/** The first words on screen of this ad. */
const firstOf = (r) => plain(r.ad.opening || (/on screen[^:\n]*:\s*["“]?([^"”\n]+)/i.exec(r.script)?.[1] ?? "").trim());
/** Its video is there, or was: how it is made is then changed in the details. */
const waySet = (r) => !!r.video?.at || KEYS.indexOf(r.stage) >= 4;
/** A sentence that goes on in the middle of another one. */
const low = (t) => t.charAt(0).toLowerCase() + t.slice(1);
/** The four places in the folder of a video. The same names are in src/folders.ts. */
const BINS = [["raw", "Raw clips", "You in front of the camera, every take"], ["extra", "Extra shots", "Hands, place or product, shown while you talk"], ["voice", "Voiceover", "Only if you record your voice alone"], ["music", "Music", "One song, if you want one"]];
/** What lies in the folder of a video the person shoots. With `small`, the four places are folded away while they are empty. */
function folderPart(c, r, button, small) {
  const F = r.found, bins = F?.there && h("div", { className: "bins" }, BINS.map(([k, t, why]) => h("div", { className: "row off" }, h("span", { className: "grow" }, h("b", null, t), h("span", { className: "soft small block" }, why)), h("span", { className: `small ${F.have[k] ? "ok" : "soft"}` }, F.have[k] ? `${F.have[k]} ${F.have[k] === 1 ? "file" : "files"}` : "Empty"))));
  return [!F?.there ? h("p", { className: "soft" }, F ? "The folder is not there any more. Open it, and the app makes a new one." : "Open it, and the app makes it.")
    : [h("p", { className: "path" }, F.place), small && !Object.values(F.have).some(Boolean) ? h("details", null, h("summary", null, "What goes where"), bins) : bins,
      F.odd.map((x) => h("p", { className: "warn small" }, x)), h("p", { className: "soft small" }, "New files are found by themselves. They are only copied, never changed. The script and the shot list are in the folder too.")],
    button ? h("div", { className: "row" }, h("button", { className: "btn", onclick: act(openFolder(c, r)) }, icon("folder"), OPEN)) : null];
}
const copy = (text) => act(async () => { await navigator.clipboard.writeText(text()); toast("Copied."); });
const maker = (c, r) => (step, more = {}) => async () => { await call(`/api/reels/${r.id}/make`, { step, ...more }); await c.refresh(true); };
const built = (c, r, save) => {
  const ref = c.s.refs.find((x) => x.id === r.ref_id), k = c.s.skills.find((x) => x.id === r.skill_id), box = h("div", { className: "field" });
  const change = (key) => act2(async (v) => { await save({ [key]: v }); await c.refresh(true); });
  return h("section", { className: "card fold" }, h("details", null, h("summary", null, "Built from"), h("div", { className: "field" }, r.ad ? null : formField(c, r.form, change("form")), formatPick(c, r.skill_id, change("skill_id"), !!r.ad), k ? h("p", { className: "soft small" }, `Opening: ${k.hook}`) : null, refPick(c, r.ref_id, change("ref_id"), !!r.ad),
    ref ? h("details", { ontoggle: act(async (e) => { if (!e.target.open || box.firstChild) return; const x = (await call(`/api/state?profile=${c.s.profile.id}&ref=${ref.id}`)).ref; box.replaceChildren(...(x?.study ? five(x.study) : [])); }) }, h("summary", null, icon("clip"), "How the reference does it"), box) : null, ref ? h("div", null, h("button", { className: "btn", onclick: () => c.go("learn/ref/" + ref.id) }, "Watch the reference")) : null)));
};
const act2 = (fn) => async (v) => { try { await fn(v); } catch (e) { toast(e.message); } };

function scriptPart(c, r, save, busy) {
  if (!r.script && !busy) return [h("section", { className: "card" }, h("h2", null, "The script"), h("p", { className: "soft" }, c.s.ai ? "Let Claude write it with the button above, or bring your own." : "Start with the outline above, or bring your own."), h("div", { className: "row" }, h("button", { className: "btn", onclick: () => ownScript(c, r) }, icon("script"), "Paste my script")))];
  const area = h("textarea", { className: "script", value: r.script, ariaLabel: "Script", disabled: busy, placeholder: "The script will be here. You can also write it yourself.", onchange: act2(async () => { await save({ script: area.value }); await c.refresh(); }) });
  const how = h("input", { type: "text", maxLength: 1000, placeholder: "Example: make the opening shorter", ariaLabel: "What should change?" }), keep = h("input", { type: "checkbox" });
  return [h("section", { className: "card" }, area, h("div", { className: "row" }, r.script ? h("button", { className: "btn", onclick: copy(() => area.value) }, "Copy") : null, r.script && c.s.ai ? h("button", { className: "btn link", disabled: busy, onclick: () => c.sure("Write it again?", "The script you see now is replaced.", "Write it again", maker(c, r)("script")) }, "Write it again") : null, r.script && c.s.ai ? h("button", { className: "btn link", disabled: busy, onclick: () => maker(c, r)("change", { how: "Write a new ask at the end, made for this script alone. It picks up what this story just showed, in its own words, and leads to the action in the profile. Change it everywhere it stands: the last spoken line if that is the ask, the CTA part and the caption. Change nothing else.", keep: false, script: area.value })() }, "New closing line") : null),
    r.script && c.s.ai ? [h("hr"), h("label", { className: "field" }, h("span", null, "Ask for a change"), how), h("label", { className: "row tick" }, keep, h("span", { className: "grow" }, "Remember this for every script")), h("div", { className: "row" }, h("button", { className: "btn", disabled: busy, onclick: act(async () => { if (!how.value.trim()) return how.focus(); how.blur(); await maker(c, r)("change", { how: how.value, remember: keep.checked, script: area.value })(); }) }, "Change it"))] : null)];
}
function scorePart(c, r, save, busy) {
  const v = r.viral, t = total(v), gates = r.gates ?? c.s.book?.viral.gates ?? [], make = maker(c, r), yes = new Set(v?.by === "you" ? v.gates.filter((g) => g.score).map((g) => g.name) : []);
  const own = gates.length ? h("details", { open: !c.s.ai && !v }, h("summary", null, icon("check"), "Score it yourself"), h("div", { className: "field" }, h("p", { className: "soft small" }, "Tick only what is really true."), gates.map((g) => h("label", { className: "row off tick" }, h("input", { type: "checkbox", checked: yes.has(g.name), onchange: (e) => { e.target.checked ? yes.add(g.name) : yes.delete(g.name); } }), h("span", { className: "grow" }, h("b", null, `${g.name} (${g.max})`), h("span", { className: "soft small block" }, g.test)))), h("div", { className: "row" }, h("button", { className: "btn", disabled: !r.script, onclick: act(async () => { await call(`/api/reels/${r.id}/scores`, { yes: [...yes] }); await c.refresh(true); }) }, "Save my score")))) : null;
  return [h("section", { className: "card" }, h("h2", null, "Score"), t ? [h("p", null, h("span", { className: "big" }, t.score), h("span", { className: "soft" }, ` of 100. ${t.score >= 80 ? "Ready to make." : "Aim for 80 or more."}`)), v.stale ? h("p", { className: "warn" }, "The script changed after this score. Score it again.") : null,
    v.gates.map((g) => h("div", { className: "gate" }, h("div", { className: "row" }, h("b", { className: "grow" }, g.name), h("span", { className: "soft small" }, `${g.score} of ${g.max}`)), h("div", { className: "bar" }, h("i", { style: { width: `${(g.score / g.max) * 100}%` } })), g.fix ? h("p", { className: "small" }, g.fix) : null)),
    v.total && v.gates.length < 8 ? h("p", { className: "soft small" }, "Checks with full points were not saved in the old Content Desk.") : null, h("p", { className: "soft small" }, v.by === "you" ? "Your own score." : "This is Claude's judgement, not a promise of views.")] : h("p", { className: "soft" }, r.script ? "No score yet. It takes a minute and saves wasted work." : "Write the script first."),
    c.s.ai && r.script ? h("div", { className: "row" }, t && !v.stale && v.gates.some((g) => g.fix) ? h("button", { className: "btn", disabled: busy, onclick: act(make("fix")) }, "Fix the weak parts") : null, h("button", { className: "btn", disabled: busy, onclick: act(make("check")) }, t ? "Score again" : "Score the script")) : null), own ? h("section", { className: "card fold" }, own) : null];
}

/** A simple drawing of one shot: how big the person is, from where the light comes, where the words go. */
function frame(x) {
  const ns = "http://www.w3.org/2000/svg", el = (t, a, text) => { const e = document.createElementNS(ns, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); if (text) e.textContent = text; return e; };
  const z = `${x.size}`.toLowerCase(), k = /^(ecu|detail|insert)|extreme|macro/.test(z) ? 0 : /^(cu|mcu|close)/.test(z) ? 2.3 : /^(ws|ews|wide|full|fs|ls)/.test(z) ? 0.75 : 1.45, tone = /low/i.test(x.angle) ? 12 : /high|top/i.test(x.angle) ? -12 : 0;
  const svg = el("svg", { viewBox: "0 0 90 160", class: "frame", role: "img", "aria-label": `${x.size}, ${x.angle}` });
  svg.append(el("rect", { width: 90, height: 160, fill: "#E6ECF7" }), el("path", { d: `M0 ${112 - tone * 2}H90V160H0z`, fill: "#D3DCEC" }));
  const side = /left/i.test(x.light) ? 0 : /right/i.test(x.light) ? 90 : /behind|back/i.test(x.light) ? 45 : null;
  if (side != null) svg.append(el("circle", { cx: side, cy: 26, r: 20, fill: "#FFE08A" }));
  if (k) { const cy = 74 - tone * 0.6, r = 9 * k; svg.append(el("path", { d: `M${45 - 17 * k} 160V${cy + r + 14 * k}Q${45 - 17 * k} ${cy + r + 2} 45 ${cy + r + 2}T${45 + 17 * k} ${cy + r + 14 * k}V160z`, fill: "#3B5B92" }), el("circle", { cx: 45, cy, r, fill: "#7C97C6" })); }
  else svg.append(el("rect", { x: 20, y: 58, width: 50, height: 50, rx: 8, fill: "#3B5B92" }));
  if (x.text) svg.append(el("rect", { x: 12, y: 24, width: 66, height: 8, rx: 2, fill: "#0B1B3A" }), el("rect", { x: 22, y: 35, width: 46, height: 8, rx: 2, fill: "#0B1B3A" }));
  if (x.move && !/static|locked|none|still/i.test(x.move)) svg.append(el("path", { d: "M34 148h22m-5-4 5 4-5 4", stroke: "#2563EB", "stroke-width": 2.5, fill: "none" }));
  return svg;
}
/** One shot: tick it when it is filmed, open it for the framing, or change it. */
function shotCard(id, x, after) {
  const f = {}, inp = (k, t) => h("label", { className: "field" }, h("span", null, t), (f[k] = h(k === "action" || k === "comp" ? "textarea" : "input", { ...(k === "action" || k === "comp" ? { rows: 2 } : { type: "text" }), value: x[k] ?? "" })));
  const line = (t, v) => (v ? h("p", { className: "small" }, h("b", null, `${t}: `), v) : null);
  return h("article", { className: "item shot" + (x.done ? " did" : "") }, frame(x), h("div", null, h("label", { className: "row tick" }, h("input", { type: "checkbox", checked: !!x.done, onchange: act(async (e) => { await call(`/api/reels/${id}/shot`, { n: x.n, done: e.target.checked }); await after(); }) }), h("b", { className: "grow" }, `${x.n}. ${x.clip}`), h("span", { className: "soft small" }, x.time ? `${x.time}s` : "")),
    h("p", { className: "soft small" }, [SIZE[x.size] ?? x.size, x.angle && `${x.angle}`, x.move].filter(Boolean).join(", ")), h("p", null, x.action), line("Say", x.line), line("On screen", x.text), line("Framing", x.comp),
    takesRow(x, async (b) => { await call(`/api/reels/${id}/shot`, { n: x.n, ...b }); await after(); }),
    h("details", null, h("summary", null, "Light, place and changes"), h("div", { className: "field" }, line("Light", x.light), line("Place", x.scene), line("Props", x.props), h("details", null, h("summary", null, "Change this shot"), h("div", { className: "field" }, inp("action", "What happens"), inp("line", "Say"), inp("text", "On screen"), inp("size", "Size"), inp("angle", "Angle"), inp("move", "Camera move"), inp("comp", "Framing"), inp("light", "Light"), h("div", { className: "row" }, h("button", { className: "btn", onclick: act(async () => { await call(`/api/reels/${id}/shot`, { n: x.n, ...Object.fromEntries(Object.entries(f).map(([k, e]) => [k, e.value])) }); document.activeElement?.blur(); await after(); toast("Saved."); }) }, "Save"))))))));
}
/** The script in big letters, here or on the phone. It is the same private page that shows posts to approve. */
function prompter(c, r) {
  if (!filming(r)) return null; const at = `/c/${c.s.profile.token}#film/${r.id}`, sh = c.s.share, url = sh?.on && sh.host ? `http://${sh.host}:${sh.port}${at}` : "";
  return h("div", { className: "field" }, h("div", { className: "row" }, h("a", { className: "btn", href: at, target: "_blank" }, "Open the teleprompter"), url ? h("button", { className: "btn link", onclick: act(async () => { await navigator.clipboard.writeText(url); toast("Link copied. Open it on the phone."); }) }, "Copy the phone link") : null), h("p", { className: "soft small" }, url ? "The phone link works on the same Wi-Fi as this Mac." : "To read it from your phone, turn on phone links in Settings."));
}
function shotsPart(c, r, save, busy, has) {
  const folder = filming(r) ? h("section", { className: "card" }, h("h2", null, "Your folder"), folderPart(c, r, !has.includes(OPEN), !!r.shots)) : null;
  const p = r.shots, make = maker(c, r), ready = r.script && r.way === "film" && KEYS.indexOf(r.stage) >= 2;
  if (!p) return [folder, ready && (busy || has.includes(PLAN)) ? null : h("section", { className: "card" }, h("h2", null, "Shot list"), h("p", { className: "soft" }, !r.script ? "Write the script first." : ready ? "Every shot with its size, light, words and place, in the order that films fastest." : r.way === "film" ? "When you approve the script, the app makes a folder for your clips. Then the shots are planned." : "Approve the script and choose I shoot it. Then the shots are planned once."), ready ? h("div", { className: "row" }, h("button", { className: "btn", disabled: busy, onclick: act(make("shots")) }, PLAN)) : null)];
  const shot = (x) => shotCard(r.id, x, () => c.refresh(true));
  const get = (n) => p.shots.find((x) => x.n === n), done = p.shots.filter((x) => x.done).length;
  const need = [["Props", p.props], ["Clothes", p.wardrobe], ["Kit", p.kit]].filter(([, a]) => a?.length);
  return [folder, h("section", { className: "card" }, h("h2", null, `${done} of ${p.shots.length} shots filmed`), p.summary ? h("p", null, p.summary) : null, prompter(c, r),
    p.shots.length > 1 ? h("div", { className: "seg" }, [["film", "Filming order"], ["video", "Video order"]].map(([k, t]) => h("label", null, h("input", { type: "radio", name: "order", checked: order === k, onchange: () => { order = k; c.draw(); } }), h("span", null, t)))) : null,
    need.length ? h("details", null, h("summary", null, icon("check"), "What to bring"), h("div", { className: "field" }, need.map(([t, a]) => h("div", null, h("b", null, t), h("ul", { className: "list" }, a.map((x) => h("li", null, x))))))) : null),
    order === "film" && p.setups.length > 1 && matchMedia("(min-width: 900px)").matches ? [h("div", { className: "row" }, h("h2", { className: "grow" }, "Shoot order"), h("span", { className: "soft small" }, "Film each setup back to back. This is not the order in the video.")),
      h("div", { className: "setups" }, p.setups.map((u, i) => h("button", { className: "card setup-card", title: "Go to these shots", onclick: () => document.getElementById(`setup-${i}`)?.scrollIntoView({ block: "start" }) }, h("span", { className: "row" }, h("span", { className: "num2" }, i + 1), h("b", { className: "grow" }, u.name)), [u.location, u.look].filter(Boolean).length ? h("span", { className: "soft small" }, [u.location, u.look].filter(Boolean).join(". ")) : null, h("span", { className: "pill k k-reel" }, `Shots ${u.shots.join(", ")}`), u.notes ? h("span", { className: "small" }, u.notes) : null)))] : null,
    ...(order === "film" ? p.setups.map((u, ui) => h("section", { className: "card", id: `setup-${ui}` }, h("h2", null, u.name), [u.location, u.look].filter(Boolean).map((x) => h("p", { className: "soft" }, x)), u.notes ? h("details", { open: !matchMedia("(min-width: 900px)").matches }, h("summary", null, "Notes for this setup"), h("p", null, u.notes)) : null, u.shots.map(get).filter(Boolean).flatMap((x, i) => [i ? h("hr") : null, both(p.setups.filter((o) => o !== u && o.shots.includes(x.n))), shot(x)]))) : [h("section", { className: "card" }, p.shots.flatMap((x, i) => [i ? h("hr") : null, shot(x)]))]),
    h("div", { className: "row" }, h("button", { className: "btn link", disabled: busy, onclick: () => c.sure("Plan the shots again?", "Your changes and ticks on this plan are replaced.", "Plan again", make("shots")) }, "Plan the shots again"))];
}
/** What each voice service costs, in one line. */
export const NOTE = { google: "Free within Google's limits, no card needed.", sarvam: "Made for Indian languages. ₹100 free credit, then ₹20 for 10,000 letters.", eleven: "Needs a paid plan. The free plan does not work here." };
const SCENE = { people: "People in the story", keep: "Note to save", words: "Big words", draw: "Drawing", chat: "Messages", list: "List", compare: "Two things compared", dots: "Dots", count: "Number", phrase: "Big words", cards: "Cards", flow: "Steps", search: "Search", photo: "Your picture", brand: "Your logo", act: "Little scene" };
const sender = (c, r) => (b) => async () => { await call(`/api/reels/${r.id}/video`, b); await c.refresh(true); };
/** The people in a scene, written as "OWNER: words". */
const rolesOf = (t) => { const first = t.split("\n").find((x) => /\p{L}/u.test(x)) ?? "", R = /^\s*(\p{Lu}[\p{Lu} ]{1,20}):\s*\S/u; return R.test(first) ? [...new Set(t.split("\n").flatMap((x) => R.exec(x)?.[1] ?? []))] : []; };
/** The AI voice: listen, speed, words. */
function voicePart(c, r, save, busy) {
  const v = r.video, to = sender(c, r), V0 = aiOf(v), words = h("textarea", { rows: 7, maxLength: 3000 }, V0?.voice.text ?? r.voiceStart.text), all = c.s.voices;
  const api = h("select", { onchange: () => { pick2.replaceChildren(...choice()); } }, all.map((x) => h("option", { value: x.id, selected: x.id === (V0?.voice.api ?? r.voiceStart.api) }, x.key ? x.name : `${x.name} (no key yet)`)));
  const choice = () => {
    const x = all.find((y) => y.id === api.value), last = (V0?.voice.api === x.id && V0.voice.name) || r.voiceStart.last[x.id];
    if (!x.key) return [h("p", { className: "soft" }, NOTE[x.id]), h("div", { className: "row" }, h("button", { className: "btn addkey", onclick: act(async () => { await call("/api/settings/key", { voice: true, api: x.id, use: true }); await c.settings(); }) }, `Add a ${x.name} key`))];
    const list = (on) => h("select", null, x.voices.map(([id, t]) => h("option", { value: id, selected: id === on }, t))), who = list(last), roles = rolesOf(words.value), used = [last ?? x.voices[0][0]];
    // A scene: the voice used before stays for you, and every other person gets one that is still free.
    const cast = roles.map((n) => { const old = V0?.voice.api === x.id && V0.voice.cast?.[n], had = x.voices.some(([id]) => id === old) && old, me = /^(AAP|YOU|ME|HOST)$/.test(n), on = had || (me ? used[0] : voiceFor(x.voices, used, womanOrMan(n, `${r.script}\n${words.value}`, c.s.cast?.people))); used.push(on); return [n, list(on)]; });
    return [...(cast.length ? [h("p", { className: "soft" }, "This script has more than one person. Choose a voice for each."), ...cast.map(([n, e]) => h("label", { className: "field" }, h("span", null, n), e))] : [h("label", { className: "field" }, h("span", null, "Voice"), who)]), h("div", { className: "row", hidden: !V0 && r.stage === "approved" }, h("button", { className: "btn", id: "makevoice", disabled: busy, onclick: act(async () => { if (!words.value.trim()) return words.focus(); document.activeElement?.blur(); await to({ voice: { text: words.value, api: x.id, name: who.value, cast: Object.fromEntries(cast.map(([n, e]) => [n, e.value])) } })(); }) }, V0 ? "Make the voice again" : cast.length ? "Make the voices" : "Make the voice"))];
  };
  const pick2 = h("div", { className: "field" }); pick2.append(...choice()); let was = String(rolesOf(words.value)); words.oninput = () => { const now = String(rolesOf(words.value)); if (now !== was) { was = now; pick2.replaceChildren(...choice()); } };
  const maker2 = [h("label", { className: "field" }, h("span", null, "Voice service"), api), !V0 && !r.voiceStart.text ? h("p", { className: "warn" }, "The app could not tell which words of this script are spoken. Copy only the spoken lines from the Script step into this box.") : null, h("label", { className: "field" }, h("span", null, "Words to speak"), words), pick2];
  const first = V0 && r.stage === "shot" && r.way === "voice", player = V0 && !first && h("audio", { src: `/cut/${r.id}/voice?${V0.voice.file}`, controls: true, preload: "metadata", style: { width: "100%" } }), ck = V0?.voice.check;
  const listen = (t) => h("div", { className: "row" }, h("button", { className: "btn link", disabled: busy, onclick: act(to({ hear: true })) }, t));
  const checked = !V0 ? [] : !ck ? [listen("Check every word")] : ck.note ? [h("p", { className: "warn" }, ck.note), listen("Check again")] : !ck.unclear.length ? [h("p", { className: "soft" }, "Every line was heard clearly. The feeling is yours to judge.")]
    : [h("p", { className: "warn" }, ck.unclear.length === 1 ? "One line may be unclear. Listen to it:" : `${ck.unclear.length} lines may be unclear. Listen to them:`), ...ck.unclear.map((x) => h("div", { className: "row off" }, h("span", { className: "grow", style: { overflowWrap: "anywhere" } }, x.text, h("span", { className: "soft small block" }, x.tried ? "Said again twice, still unclear. Change the word." : `Heard: ${x.heard}`)), h("button", { className: "btn", ariaLabel: `Play: ${x.text}`, onclick: () => { const a = player || document.getElementById("hearfirst"); if (!a) return; a.currentTime = Math.max(0, x.at - 0.1); void a.play(); } }, "Play"), h("button", { className: "btn", disabled: busy, ariaLabel: `Say again: ${x.text}`, onclick: act(to({ again: x.n })) }, "Say it again"))), h("p", { className: "soft small" }, "Say it again replaces only that line. If the voice is too fast, choose Calmer.")];
  const voice = h("section", { className: "card", id: "voice" }, h("h2", null, "AI voice"),
    V0 ? [player || null, ...checked, h("label", { className: "field" }, h("span", null, "Speed"), h("select", { disabled: busy, onchange: (e) => to({ pace: e.target.value })() }, [V0.voice.pace ? null : h("option", { value: "", selected: true }, "As it was recorded"), ...[["calm", "Calmer"], ["auto", "Like your references"], ["quick", "Quicker"]].map(([k, t]) => h("option", { value: k, selected: V0.voice.pace === k }, t))].filter(Boolean))), h("p", { className: "soft" }, (r.ad ? "Say in Ads Manager that it is made with AI, if it asks." : "Turn on Instagram's AI label when you post.")), h("details", null, h("summary", null, "Change the words or voice"), h("div", { className: "field" }, maker2))]
      : maker2);
  return [drawCard(c, r, busy), voice];
}
/** The filmed clips, the finished video, and what is in it. */
function videoPart(c, r, save, busy, has) {
  const v = r.video, V0 = aiOf(v), own = ownOf(v), quiet = r.style?.talk === false, to = sender(c, r);
  const pick = (label, kind, cls = "") => {
    const input = h("input", { type: "file", accept: kind === "music" ? ".mp3,.m4a,.wav,.aac" : ".mp4,.mov,.m4v,.webm", multiple: kind !== "music", hidden: true, onchange: async () => {
      const files = [...input.files]; b.disabled = true;
      try { for (const [i, f] of files.entries()) await send(`/api/clip?reel=${r.id}&kind=${kind}&name=${encodeURIComponent(f.name)}`, f, (x) => { b.textContent = `Adding ${files.length > 1 ? `${i + 1} of ${files.length}, ` : ""}${Math.round(x * 100)}%`; }); }
      catch (e) { toast(e.message); } finally { await c.refresh(true); }
    } }), b = h("button", { className: "btn " + cls, disabled: busy, onclick: () => input.click() }, label);
    return h("span", { style: { display: "contents" } }, input, b);
  };
  const file = (name, soft, drop) => h("div", { className: "row off" }, h("span", { className: "grow", style: { overflowWrap: "anywhere" } }, name, soft ? h("span", { className: "soft small block" }, soft) : null), h("button", { className: "btn link", disabled: busy, ariaLabel: `Remove ${name}`, onclick: act(to(drop)) }, "Remove"));
  const clips = h("div", { className: "field", id: "clips" }, h("h2", null, V0 ? "Your clips (optional)" : "Your clips"), v?.clips.some((x) => x !== V0) ? v.clips.filter((x) => x !== V0).map((x) => [file(x.name, x.ready ? `${mmss(x.length)}, ${x === own ? "your own voice" : x.talks ? "with speech" : "no speech"}` : "", { dropClip: x.id }), x.cuts?.length ? h("details", null, h("summary", null, `Small mistakes taken out (${x.cuts.length})`), h("div", { className: "field" }, h("div", null, x.cuts.map((y) => h("p", null, y.text, h("span", { className: "soft small block" }, `${{ filler: "filler", twice: "said twice", again: "started again" }[y.why]}, ${mmss(y.s)}`)))), h("div", { className: "row" }, h("button", { className: "btn", disabled: busy, onclick: act(to({ putBack: x.id })) }, "Put them back")))) : null]) : h("p", { className: "soft" }, V0 ? "Clips you add are shown over the voice, with their own sound off." : filming(r) ? "Clips from your folder come here when you press Edit what I shot. You can also choose files here." : "Add everything you filmed, in any order. Mistakes and repeated takes are fine."),
    v?.music ? file(v.music.name, quiet ? "Music" : "Music, quieter while you speak", { dropMusic: true }) : v?.clips.length && v.styled !== "hands" ? h("div", { className: "row off" }, h("span", { className: "grow" }, "Your brand's own tune", h("span", { className: "soft small block" }, v.tune === false ? (quiet ? "Off. Only the sound of your clips is heard." : "Off. Only the voice is heard.") : quiet ? "Plays through the whole video." : "Plays softly under the voice, so nothing is silent.")), h("button", { className: "btn link", disabled: busy, onclick: act(to({ tune: v.tune === false })) }, v.tune === false ? "Turn it on" : "Turn it off")) : null,
    h("div", { className: "row" }, pick(v?.clips.length ? "Add more clips" : "Choose clips", "clip"), v?.clips.length && !v.music ? pick("Add music", "music", "link") : null),
    v?.clips.length && !v.at && !V0 && !own && !quiet && !canEdit(r) ? h("p", { className: "soft small" }, c.s.ai ? "The app keeps your best takes, cuts pauses, and adds the hook, captions, zooms and your closing card." : "Claude is off, so every line you said stays in. Pauses are cut and captions are added.") : null);
  const more = (...kids) => h("section", { className: "card fold" }, h("div", null, kids));
  const inside = (title, ...kids) => h("details", { className: "ref" }, h("summary", null, title), h("div", { className: "field" }, kids));
  if (!v?.at) return V0 ? [drawCard(c, r, busy), h("section", { className: "card" }, h("p", null, "Your video appears here. Listen to the voice first, then press Make my video.")), more(inside("Your clips (optional)", clips), inside("Edit plan (optional)", planPart(c, r, save, busy)))]
    : [filming(r) ? h("section", { className: "card" }, h("h2", null, "Your folder"), folderPart(c, r, !has.includes(OPEN))) : null, styleCard(c, r, busy), h("section", { className: "card" }, r.way === "voice" ? h("p", null, "Make the voice first. Then the video is made from it.") : clips), more(inside("Edit plan (optional)", planPart(c, r, save, busy)))];
  const hook = h("input", { type: "text", value: v.hook, maxLength: 90 }), ask = h("input", { type: "text", value: v.ask, maxLength: 120 }), say = v.say ? h("textarea", { rows: Math.max(3, v.say.length + 1), maxLength: 1200, value: v.say.join("\n") }) : null, sayHelp = c.s.styles.find((x) => x.k === v.styled)?.says, scenes = new Set(v.scenes.flatMap((x, i) => (x.off ? [] : [i])));
  const rows = v.items.map((x) => { const on = h("input", { type: "checkbox", checked: !x.off, ariaLabel: `Keep: ${x.text || x.from}` }), t = x.text ? h("input", { type: "text", value: x.text, maxLength: 300, ariaLabel: "Caption" }) : h("span", { className: "grow soft" }, `${x.from}, no speech`); return { x, on, t, el: h("div", { className: "cutline" }, on, t, h("span", { className: "soft small" }, `${x.secs.toFixed(1)}s`)) }; });
  const again = act(async () => { const items = rows.map(({ x, on, t }) => ({ id: x.id, off: !on.checked, text: x.text ? t.value.trim() : "" })); if (items.every((x) => x.off)) return toast("Keep at least one line."); document.activeElement?.blur(); await to({ save: true, ...(say ? { say: say.value.split("\n").map((x) => x.trim()).filter(Boolean) } : {}), hook: hook.value, ask: ask.value, items, scenes: [...scenes] })(); });
  const how = h("input", { type: "text", maxLength: 1000, placeholder: "Example: start with the envelope line", ariaLabel: "What should change?" }), keep = h("input", { type: "checkbox" });
  const lines = [h("p", { className: "soft" }, say ? "Untick a clip to leave it out." : "Untick a line to cut it. Fix a caption by typing."), say && sayHelp ? h("label", { className: "field" }, h("span", null, "Words on screen"), h("span", { className: "soft small" }, sayHelp), say) : null, say && v.styled !== "before" ? null : h("label", { className: "field" }, h("span", null, "Words on screen at the start"), hook), h("div", null, rows.map((x) => x.el)),
    v.scenes.length ? h("details", null, h("summary", null, `Scenes (${scenes.size})`), v.scenes.map((x, i) => h("label", { className: "row off tick" }, h("input", { type: "checkbox", checked: !x.off, onchange: (e) => { e.target.checked ? scenes.add(i) : scenes.delete(i); } }), h("span", { className: "grow" }, h("b", null, x.title || SCENE[x.kind]), h("span", { className: "soft small block" }, x.rows.length ? x.rows.map((y) => [y.text, y.value].filter(Boolean).join(": ")).join(", ") : v.items.find((y) => y.id === x.from)?.text ?? ""))))) : null,
    h("label", { className: "field" }, h("span", null, "Closing card"), ask), h("div", { className: "row" }, h("button", { className: "btn", disabled: busy, onclick: again }, "Save and update the video"))];
  const hand = [h("p", { className: "soft" }, "The full HyperFrames editor opens in a new tab. Move, restyle or retime any words, then come back and use your edit. Changing lines on this page afterwards replaces that work."), h("div", { className: "row" }, h("button", { className: "btn", disabled: busy, onclick: act(async () => { const w = window.open("", "_blank"); try { const { url } = await call(`/api/reels/${r.id}/video`, { open: true }); if (w) w.location = url; else location.href = url; } catch (e) { w?.close(); throw e; } }) }, "Open the editor"), h("button", { className: "btn", disabled: busy, onclick: act(to({ hand: true })) }, "Use my edit"))];
  return [h("section", { className: "card two" }, h("video", { className: "player", src: `/cut/${r.id}/video?${v.at}`, poster: `/cut/${r.id}/cover?${v.at}`, controls: true, playsInline: true, preload: "metadata" }),
      h("div", { className: "field" }, h("h2", null, `Your video, ${mmss(v.length)}`), r.spent.length ? h("details", null, h("summary", null, `Claude credit used: ${usd(r.spent.reduce((a, x) => a + x.usd, 0))}`), r.spent.map((x) => useLine(WORK[x.purpose] ?? x.purpose, x))) : null, v.note ? h("p", null, v.note) : null, v.warn ? h("p", { className: "warn" }, v.warn) : null, v.people ? h("p", { className: "soft" }, v.people) : null, v.stale ? h("p", { className: "warn" }, "The voice, clips or music changed after this video was made. Make it again.") : null,
        c.s.ai ? [h("label", { className: "field" }, h("span", null, "Ask for a change"), how), h("label", { className: "row tick" }, keep, h("span", { className: "grow" }, "Remember this for every video")), h("div", { className: "row" }, h("button", { className: "btn", disabled: busy || v.stale, onclick: act(async () => { if (!how.value.trim()) return how.focus(); how.blur(); await to({ how: how.value, remember: keep.checked })(); }) }, "Change it"))] : null)),
    reelChecks(c, r, busy, to), claims(c, r, busy), styleCard(c, r, busy), drawCard(c, r, busy),
    more(v.items.length ? inside(say ? "Words and clips" : "Lines, captions and scenes", lines) : null, r.way === "film" && r.found ? inside("Your folder", folderPart(c, r, true)) : null, inside(V0 ? "Your clips and music" : "Clips and music", clips), inside("Edit plan", planPart(c, r, save, busy)), v.styled ? null : inside("Edit by hand", hand),
      h("div", { className: "row off" }, h("a", { className: "btn", href: `/cut/${r.id}/video?dl` }, "Download"), h("button", { className: "btn link", disabled: busy, style: { marginBlock: "8px" }, onclick: () => c.sure("Start the edit again?", "Your changes to the lines and any work in the full editor are replaced.", "Start again", to({})) }, "Start the edit again")))];
}
function planPart(c, r, save, busy) {
  const make = maker(c, r);
  if (!r.edit) return [h("div", { className: "field" }, h("p", { className: "soft" }, r.script ? "Optional. Second by second: the clip, the words on screen, the cut and the sound. Your video follows it." : "Write the script first."), r.script ? h("div", { className: "row" }, h("button", { className: "btn", disabled: busy, onclick: act(make("edit")) }, "Plan the edit")) : null)];
  const area = h("textarea", { className: "script", value: r.edit, ariaLabel: "Edit plan", onchange: act2(async () => { await save({ edit: area.value }); await c.refresh(); }) });
  const kids = r.edit.split("\n").map((l) => { const x = l.split("|").map((y) => y.trim()); if (x.length >= 3) return h("div", { className: "beat" }, h("b", null, x[0]), h("div", null, h("strong", null, x[1]), x.slice(2).filter(Boolean).map((y) => h("p", { className: "small" }, y)))); const m = /^([A-Z][A-Z ]+?)(?::\s*(.*))?$/.exec(l); return m ? h("div", { className: "part" }, h("h3", null, m[1][0] + m[1].slice(1).toLowerCase()), m[2] ? h("p", null, m[2]) : null) : l.trim() ? h("p", null, l) : null; });
  return [h("div", { className: "field" }, kids, h("details", null, h("summary", null, "Change the plan"), area), h("div", { className: "row" }, h("button", { className: "btn", onclick: copy(() => area.value) }, "Copy"), h("button", { className: "btn link", disabled: busy, onclick: () => c.sure("Plan the edit again?", "The plan you see now is replaced.", "Plan again", make("edit")) }, "Plan it again")))];
}
const saver = (c, r, save) => (k, label, props, fix = (x) => x) => h("label", { className: "field" }, h("span", null, label), h(props.rows ? "textarea" : "input", { value: r[k] ?? "", ...props, onchange: act2(async (e) => { await save({ [k]: fix(e.target.value) }); await c.refresh(); toast("Saved."); }) }));
/** Once a video is made its words are spoken, so then only the person changes them. */
const claims = (c, r, busy) => claimsCard(c, `/api/reels/${r.id}`, r.claims, busy, c.s.ai && !r.video?.at && !r.video?.clips.length ? (how) => act(maker(c, r)("change", { how, script: r.script })) : null);
/** Watch it once more, and say when it goes out. */
function postPart(c, r, save) {
  const v = r.video, f = saver(c, r, save);
  return [r.stage === "posted" ? null : claims(c, r, !!c.s.jobs[`reel:${r.id}`]?.busy), h("section", { className: "card two" }, v?.at ? h("video", { className: "player", src: `/cut/${r.id}/video?${v.at}`, poster: `/cut/${r.id}/cover?${v.at}`, controls: true, playsInline: true, preload: "metadata" }) : null,
    h("div", { className: "field" }, h("h2", null, v?.at ? `Watch it, ${mmss(v.length)}` : r.ad ? "The ad" : "Post it"), v?.stale ? h("p", { className: "warn" }, "Something changed after this video was made. Make it again.") : isOpen(v?.report) ? h("p", { className: "warn" }, "The check found something in this video.") : null, aiOf(v) ? h("p", { className: "soft" }, (r.ad ? "Say in Ads Manager that it is made with AI, if it asks." : "Turn on Instagram's AI label when you post.")) : null, r.stage === "posted" ? f("url", "Link to the post", { type: "text" }) : f("date", r.ad ? "Start it on" : "Post it on", { type: "date" }),
      h("div", { className: "row" }, v?.at ? h("a", { className: "btn", href: `/cut/${r.id}/video?dl` }, "Download") : null, v?.at ? h("button", { className: "btn link", onclick: () => { part = "edit"; c.draw(); } }, "Change the video") : null)))];
}
function resultsPart(c, r, save) {
  const f = saver(c, r, save), n = (k, t) => f(k, t, { type: "text", inputMode: "numeric" }, (x) => x.replace(/[,\s]/g, ""));
  return [h("section", { className: "card" }, h("h2", null, "How did it do?"), h("p", { className: "soft" }, r.ad ? "The next ads learn from these numbers." : "Next scripts and the playbook learn from these numbers."), h("div", { className: "nums" }, r.ad ? [n("views", "Times shown"), spendField(c, "reels", r)] : [n("views", "Views"), n("saves", "Saves")], n("leads", "Enquiries")), costText(r) ? h("p", null, h("strong", null, costText(r))) : null, r.ad ? null : f("url", "Link to the post", { type: "text" }))];
}
function detailsPart(c, r, save) {
  const f = saver(c, r, save);
  return [f("topic", r.ad ? "Which problem does it start with?" : "What is it about?", { rows: 2 }), r.ad ? aboutAd(c, "reels", r, !!r.script) : null, f("date", r.ad ? "Start it on" : "Post it on", { type: "date" }), pagePick(c, r.page, act2(async (v) => { await save({ page: v }); await c.refresh(true); })),
    h("label", { className: "field" }, h("span", null, "Where it is"), h("select", { onchange: act2(async (e) => { try { await save({ stage: e.target.value }); } finally { await c.refresh(true); } }) }, KEYS.map((k) => h("option", { value: k, selected: k === r.stage }, nameOf(r, k))))),
    r.way && waySet(r) ? h("label", { className: "field" }, h("span", null, "How it is made"), h("select", { onchange: (e) => { const k = e.target.value; e.target.value = r.way; void setWay(c, r)(k); } }, Object.entries(WAY).map(([k, x]) => h("option", { value: k, selected: k === r.way }, x.t)))) : null,
    f("notes", "Notes", { rows: 3 }), h("label", { className: "row tick" }, h("input", { type: "checkbox", checked: !!r.buffer, onchange: act(async (e) => { await save({ buffer: e.target.checked }); await c.refresh(true); }) }), h("span", { className: "grow" }, "Spare Reel, for a day when nothing is ready"))];
}
