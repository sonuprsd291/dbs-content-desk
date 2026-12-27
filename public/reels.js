import { act, call, h, icon, mmss, send, toast, working } from "./common.js";
import { five } from "./learn.js";
import { schedule, sentLine } from "./calendar.js";
export const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const plus = (d, n) => { const x = new Date(d + "T12:00"); x.setDate(x.getDate() + n); return new Date(x - x.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const day = (d) => new Date(d + "T00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
const STAGE = { idea: "Idea", scripted: "Script written", approved: "Approved", shot: "Filmed", edited: "Edited", scheduled: "Scheduled", posted: "Posted" };
const KEYS = Object.keys(STAGE);
/** The same place has another name when an AI voice speaks. */
export const nameOf = (r, k = r.stage) => (k === "approved" ? (r.way === "voice" ? "Ready for the voice" : r.way === "film" ? "Ready to film" : "Script approved") : k === "shot" ? (r.way === "voice" ? "Voice ready" : "Filmed") : k === "edited" ? "Video ready" : STAGE[k]);
/** What a person sees as steps, and which one is now. */
const stepsOf = (r) => ["Script", r.way === "voice" ? "Voice" : r.way === "film" ? "Film" : "Film or voice", "Video", "Post", "Results"];
const stepAt = (r) => (r.stage === "posted" ? (r.views == null ? 4 : 5) : [0, 0, 1, 2, 3, 3][KEYS.indexOf(r.stage)]);
const total = (v) => (v?.gates?.length ? { score: v.total ?? v.gates.reduce((a, g) => a + g.score, 0), max: v.total ? 100 : v.gates.reduce((a, g) => a + g.max, 0) } : null);
const strong = (v) => { const t = total(v); return t && !v.stale && t.score / t.max >= 0.8; };
const page = (x) => (x ? x[0].toUpperCase() + x.slice(1) : "");

/** The one thing to do next. r can be a list row or the open Reel. */
function next(c, r) {
  const set = (b, text) => async () => { await call(`/api/reels/${r.id}`, b); await c.refresh(true); if (text) toast(text); };
  const make = (step) => async () => { await call(`/api/reels/${r.id}/make`, { step }); await c.refresh(true); };
  const at = (t) => async () => { part = t; await c.go(`reels/${r.id}`); };
  const shots = Array.isArray(r.shots?.shots) ? r.shots.shots.length : r.shots || 0, done = Array.isArray(r.shots?.shots) ? r.shots.shots.filter((x) => x.done).length : r.done || 0;
  if (!r.script) return { text: c.s.ai ? "Write the script" : "Start the script", tab: "script", run: make("script") };
  if (KEYS.indexOf(r.stage) < 2 && (r.blank ?? /\[ADD/i.test(r.script))) return { text: "Fill in the blanks", tab: "script", run: async () => { await at("script")(); const a = document.querySelector("textarea.script"), i = a?.value.search(/\[ADD/i); a?.focus(); a?.setSelectionRange(i, a.value.indexOf("]", i) + 1); } };
  if (KEYS.indexOf(r.stage) < 2) return !r.viral || r.viral.stale ? { text: "Score the script", tab: "score", run: c.s.ai ? make("check") : at("score") } : strong(r.viral) ? { text: "Approve the script", tab: "script", run: set({ stage: "approved" }) } : { text: "Fix the weak parts", tab: "score", run: c.s.ai ? make("fix") : at("script") };
  const clips = r.video?.clips.length ?? r.clips ?? 0, made = r.video ? !!r.video.at : !!r.made, stale = made && !!(r.video?.stale ?? r.stale);
  const video = { text: stale ? "Make the video again" : "Make my video", tab: "edit", run: async () => { await call(`/api/reels/${r.id}/video`, {}); part = "edit"; await c.refresh(true); } };
  if (r.stage === "approved" && !r.way) return { text: "Choose how to make it", tab: "script", run: at("script"), choose: [["film", "Film it myself", "You get a list of shots and add your clips."], ["voice", "Use an AI voice", "No filming. The app makes the whole video."]].map(([k, t, why]) => ({ t, why, run: async () => { await call(`/api/reels/${r.id}`, { way: k }); part = k === "voice" ? "voice" : "shots"; await c.refresh(true); } })) };
  if (r.stage === "approved" && r.way === "voice") return { text: "Make the voice", tab: "voice", run: async () => { if (part === "voice" && document.getElementById("voice")) return document.querySelector("#makevoice, #voice .addkey")?.click(); await at("voice")(); } };
  if (r.stage === "approved") { const also = clips ? video : null; return !shots ? { text: "Plan the shots", tab: "shots", run: make("shots"), also } : done < shots ? { text: done ? `Film the other ${shots - done} shots` : `Film ${shots} shots`, tab: "shots", run: at("shots"), also } : { text: "Filming is done", tab: "shots", run: async () => { part = "edit"; await set({ stage: "shot" }, "Next, the video.")(); }, also }; }
  if (r.stage === "shot") {
    if (!clips) return { text: "Add your clips", tab: "edit", run: async () => { const pick = () => document.querySelector("#clips .btn"); if (part === "edit" && pick()) return pick().click(); await at("edit")(); pick()?.focus(); } };
    const bad = r.video ? r.video.clips.find((x) => x.voice)?.voice.check?.unclear.length ?? 0 : r.unclear ?? 0;
    return bad && !(r.video && part === "voice") ? { text: bad === 1 ? "Listen to the unclear line" : `Listen to ${bad} unclear lines`, tab: "voice", run: at("voice"), also: video } : video;
  }
  if (r.stage === "edited" || r.stage === "scheduled") {
    const posted = { text: "I posted it", tab: "details", run: async () => { part = "details"; await set({ stage: "posted" }, "Posted. Add the views in a few days, so we learn from it.")(); } };
    if (!made) return posted;
    const plan = { text: r.sent ? "Send again" : "Schedule and post", tab: "edit", run: () => schedule(c, `/api/reels/${r.id}/hub`, { date: r.date, time: r.at_time, sent: r.sent }) };
    if (r.video && c.s.hub.on && !stale) return r.sent && !r.sent.full ? posted : r.sent ? { ...posted, also: plan } : { ...plan, also: posted };
    return r.video ? { text: "Download the video", tab: "edit", run: async () => { location.href = `/cut/${r.id}/video?dl`; }, also: posted } : { text: "Watch and post it", tab: "edit", run: at("edit") };
  }
  return r.views == null ? { text: "Add the views", tab: "details", run: at("details") } : null;
}

let part = "script", show = "todo", order = "film", lastOpen = 0;
export function reelsView(c) {
  if (/^\d+$/.test(c.route[1] ?? "")) return editor(c, Number(c.route[1]));
  const v = c.route[1] || "next";
  return [h("div", { className: "row" }, h("h1", { className: "grow" }, "Reels"), h("button", { className: "btn", onclick: () => planWeek(c) }, "Plan a week"), h("button", { className: "btn main", onclick: () => newReel(c) }, "New Reel")),
    h("div", { className: "seg" }, [["next", "What to do"], ["all", `All (${c.s.reels.length})`], ["hooks", "Hooks"]].map(([k, t]) => h("label", null, h("input", { type: "radio", name: "reels", checked: v === k, onchange: () => c.go("reels/" + k) }), h("span", null, t)))),
    ...(v === "all" ? allView(c) : v === "hooks" ? hooksView(c) : nextView(c))];
}
function row(c, r) {
  const n = next(c, r), j = c.s.jobs[`reel:${r.id}`], late = r.date && r.date < today() && r.stage !== "posted";
  const ref = c.s.refs.find((x) => x.id === r.ref_id);
  return h("article", { className: "item reel" }, ref?.pic ? h("img", { src: `/ref/${ref.id}/cover`, alt: "", title: `Built like: ${ref.title}` }) : h("span", { className: "nopic" }, icon("clip")),
    h("div", null, h("button", { className: "name", onclick: () => { part = n?.tab ?? "details"; void c.go(`reels/${r.id}`); } }, r.topic),
      h("p", { className: "soft small" }, [nameOf(r), page(r.page), r.buffer ? "Spare Reel" : r.date ? day(r.date) : "No date"].filter(Boolean).join(", "), late ? h("span", { className: "err" }, "  Late") : null),
      j ? working(c, `reel:${r.id}`) : n ? h("div", { className: "row" }, h("button", { className: "btn", onclick: act(n.run) }, n.text)) : null));
}
function nextView(c) {
  const { s } = c, now = today(), open = s.reels.filter((r) => r.stage !== "posted" && !r.buffer), late = open.filter((r) => r.date && r.date < now), t = open.filter((r) => r.date === now), week = open.filter((r) => r.date > now && r.date <= plus(now, 7)), views = s.reels.filter((r) => r.stage === "posted" && r.views == null);
  const spare = s.reels.filter((r) => r.buffer && r.stage !== "posted");
  const group = (title, a, extra) => (a.length ? h("section", { className: "card" }, h("h2", null, title), extra, a.flatMap((r, i) => [i ? h("hr") : null, row(c, r)])) : null);
  const film = open.filter((r) => r.stage === "approved" && r.way !== "voice" && r.shots), left = film.reduce((a, r) => a + r.shots - r.done, 0);
  return [film.length > 1 && left ? h("section", { className: "card" }, h("h2", null, "Film these together"), h("p", { className: "soft" }, `${left} shots left in ${film.length} Reels. One sitting saves setting up twice.`), h("div", { className: "row" }, h("button", { className: "btn", onclick: () => { show = "film"; void c.go("reels/all"); } }, "Show them"))) : null,
    group(`Late (${late.length})`, late, late.length > 1 ? h("div", { className: "row" }, h("span", { className: "soft grow" }, "One a day from tomorrow, on free days."), h("button", { className: "btn", onclick: act(async () => { const x = await call(`/api/profiles/${s.profile.id}/late`, {}); await c.refresh(true); toast(`${x.moved} Reels have new dates.`); }) }, "Give them new dates")) : null),
    group("Today", t), group("Next 7 days", week), group("Add the views", views.slice(0, 5)),
    !late.length && !t.length && !week.length ? h("section", { className: "card" }, h("h2", null, s.reels.length ? "Nothing is planned for the next 7 days" : "No Reels yet"), h("p", { className: "soft" }, spare.length ? `You have ${spare.length} spare Reels for a day like this.` : "Pick an idea below, or write your own."), spare.length ? h("div", { className: "row" }, h("button", { className: "btn", onclick: () => { show = "buffer"; void c.go("reels/all"); } }, "Show spare Reels")) : null) : null,
    s.ideas.length ? h("section", { className: "card" }, h("h2", null, "Ideas from your references"), h("p", { className: "soft" }, "Each is built like a Reel you saved, but about your business."), s.ideas.slice(0, 5).map((x) => idea(c, x)), s.ideas.length > 5 ? h("details", null, h("summary", null, "More ideas"), s.ideas.slice(5).map((x) => idea(c, x))) : null) : h("section", { className: "card" }, h("p", { className: "soft" }, "Study a few Reels you like and ideas for your business show up here."), h("div", { className: "row" }, h("button", { className: "btn", onclick: () => c.go("learn") }, "Add a reference")))];
}
const idea = (c, x) => h("div", { className: "row off" }, h("span", { className: "grow" }, x.topic, h("span", { className: "soft small block" }, x.why)), h("button", { className: "btn", onclick: () => newReel(c, x) }, "Use it"));
function allView(c) {
  const F = { todo: ["Not posted", (r) => r.stage !== "posted" && !r.buffer], write: ["To write", (r) => KEYS.indexOf(r.stage) < 2 && !r.buffer], film: ["To film", (r) => r.stage === "approved" && r.way !== "voice"], voice: ["Needs the voice", (r) => r.stage === "approved" && r.way === "voice"], edit: ["Needs the video", (r) => r.stage === "shot"], post: ["To post", (r) => ["edited", "scheduled"].includes(r.stage)], buffer: ["Spare Reels", (r) => r.buffer && r.stage !== "posted"], posted: ["Posted", (r) => r.stage === "posted"] };
  const a = c.s.reels.filter(F[show][1]);
  return [h("section", { className: "card" }, h("div", { className: "row" }, h("select", { ariaLabel: "Show", onchange: (e) => { show = e.target.value; c.draw(); } }, Object.entries(F).map(([k, [t, f]]) => h("option", { value: k, selected: k === show }, `${t} (${c.s.reels.filter(f).length})`)))), a.length ? a.flatMap((r, i) => [i ? h("hr") : null, row(c, r)]) : h("p", { className: "soft" }, "Nothing here."))];
}

// ---------- hooks ----------
const PATTERN = ["Name a pain", "Number, then the real number", "Give a task", "Attack a belief", "POV or before and after", "A question", "A character in a scene", "Real price or proof"];
function hooksView(c) {
  const { s } = c, id = s.profile.id, topic = h("input", { type: "text", maxLength: 300, placeholder: "What is the Reel about?", ariaLabel: "What is the Reel about?" }), kind = h("select", { ariaLabel: "Kind of hook" }, h("option", { value: "" }, "Mix of all kinds"), PATTERN.map((x) => h("option", { value: x }, x)));
  const groups = [...new Set(s.hooks.map((x) => x.topic))], openers = s.book?.voice.openers ?? [];
  return [h("section", { className: "card" }, h("h2", null, "Write 10 hooks"), topic, h("div", { className: "row" }, kind, h("button", { className: "btn", disabled: s.jobs[`hooks:${id}`]?.busy, onclick: act(async () => { if (!topic.value.trim()) return topic.focus(); if (!s.ai) return c.needClaude("Writing hooks"); await call(`/api/profiles/${id}/hooks`, { topic: topic.value, pattern: kind.value }); topic.blur(); await c.refresh(true); }) }, "Write hooks")), working(c, `hooks:${id}`)),
    ...groups.map((g) => h("section", { className: "card" }, h("h2", null, g), s.hooks.filter((x) => x.topic === g).map((x) => h("div", { className: "row off" }, h("span", { className: "grow" }, x.text, h("span", { className: "soft small block" }, [x.pattern, x.why].filter(Boolean).join(". "))), h("button", { className: "btn", onclick: () => newReel(c, { topic: g, notes: `Open with: ${x.text}`, ref_id: x.ref_id }) }, "Use it"), h("button", { className: "btn link", onclick: act(async () => { await call(`/api/hooks/${x.id}/remove`, {}); await c.refresh(true); }) }, "Remove"))))),
    s.skills.length ? h("section", { className: "card" }, h("h2", null, "Openings that worked"), h("p", { className: "soft" }, "From your formats. Put your own words in the brackets."), s.skills.map((k) => h("div", { className: "row off" }, h("span", { className: "grow" }, k.hook, h("span", { className: "soft small block" }, k.name)), h("button", { className: "btn", onclick: () => newReel(c, { skill_id: k.id, notes: `Open with: ${k.hook}` }) }, "Use it"))), openers.length ? h("details", null, h("summary", null, "More real examples"), h("ul", { className: "list" }, openers.map((x) => h("li", null, x)))) : null) : null];
}

// ---------- making new ones ----------
const formatPick = (c, v, on) => h("label", { className: "field" }, h("span", null, "Format"), h("select", { onchange: (e) => on(Number(e.target.value) || null) }, h("option", { value: "" }, "No format"), c.s.skills.map((k) => h("option", { value: k.id, selected: k.id === v }, k.name))));
const refPick = (c, v, on) => h("label", { className: "field" }, h("span", null, "Build it like"), h("select", { onchange: (e) => on(Number(e.target.value) || null) }, h("option", { value: "" }, "No reference"), c.s.refs.filter((r) => r.studied && r.verdict !== "skip").map((r) => h("option", { value: r.id, selected: r.id === v }, r.title))));
const pagePick = (c, v, on) => { const all = [...new Set([...c.s.reels, ...c.s.skills].map((x) => x.page).filter(Boolean))]; return all.length ? h("label", { className: "field" }, h("span", null, "Page"), h("select", { onchange: (e) => on(e.target.value) }, h("option", { value: "" }, "Any"), all.map((x) => h("option", { value: x, selected: x === v }, page(x))))) : null; };
export function newReel(c, from = {}) {
  const v = { topic: "", skill_id: null, ref_id: null, page: "", date: "", notes: "", ...from }, topic = h("textarea", { rows: 2, value: v.topic, maxLength: 300, placeholder: "One situation or one claim" });
  const go = (write) => act(async () => { if (!topic.value.trim()) return topic.focus(); const { ids } = await call(`/api/profiles/${c.s.profile.id}/reels`, { ...v, topic: topic.value, write }); c.dlg().close(); part = "script"; await c.go(`reels/${ids[0]}`); });
  c.openDialog(h("h2", null, "New Reel"), h("label", { className: "field" }, h("span", null, "What is it about?"), topic), formatPick(c, v.skill_id, (x) => { v.skill_id = x; }), refPick(c, v.ref_id, (x) => { v.ref_id = x; }), pagePick(c, v.page, (x) => { v.page = x; }), h("label", { className: "field" }, h("span", null, "Post it on"), h("input", { type: "date", min: today(), onchange: (e) => { v.date = e.target.value; } })), v.notes ? h("p", { className: "soft small" }, v.notes) : null,
    c.s.ai ? null : h("p", { className: "soft small" }, "Claude is off, so the script starts as the format's outline for you to fill in."),
    h("div", { className: "row" }, h("button", { className: "btn main", onclick: go(true) }, c.s.ai ? "Write the script" : "Start the script"), h("button", { className: "btn", onclick: go(false) }, "Save as an idea")));
}
function planWeek(c) {
  const { s } = c, focus = h("input", { type: "text", maxLength: 300, placeholder: "Example: clinic owners before New Year" }), n = h("input", { type: "number", min: 1, max: 12, value: s.profile.weekly }), from = h("input", { type: "date", value: plus(today(), 1), min: today() });
  const out = h("div", { className: "field" });
  const find = h("button", { className: "btn main", onclick: act(async () => {
    find.textContent = s.ai ? "Choosing topics, about a minute" : "Choosing topics";
    try {
      const { picks } = await call(`/api/profiles/${s.profile.id}/week`, { n: n.value, focus: focus.value }); if (!picks.length) { out.replaceChildren(h("p", { className: "soft" }, "No unused ideas are left. Study a new reference first.")); return; }
      const taken = new Set(s.reels.filter((r) => r.stage !== "posted").map((r) => r.date)); let d = plus(from.value || today(), -1);
      const rows = picks.map((x) => { do d = plus(d, 1); while (taken.has(d)); return { ...x, date: d, on: true }; });
      const add = h("button", { className: "btn main", onclick: act(async () => { const list = rows.filter((x) => x.on); if (!list.length) return toast("Tick at least one."); await call(`/api/profiles/${s.profile.id}/reels`, { list }); c.dlg().close(); await c.go("reels/next"); toast(`${list.length} added.`); }) }, "Add these");
      out.replaceChildren(...rows.map((x) => h("label", { className: "row off tick" }, h("input", { type: "checkbox", checked: true, onchange: (e) => { x.on = e.target.checked; } }), h("span", { className: "grow" }, x.topic, h("span", { className: "soft small block" }, [day(x.date), s.skills.find((k) => k.id === x.skill_id)?.name, x.why].filter(Boolean).join(". "))))), h("div", { className: "row" }, add)); find.hidden = true;
    } finally { find.textContent = "Find topics"; }
  }) }, "Find topics");
  c.openDialog(h("h2", null, "Plan a week"), s.ai ? h("label", { className: "field" }, h("span", null, "Anything special this week?"), focus) : h("p", { className: "soft" }, "Takes the best unused ideas from your references."), h("div", { className: "nums" }, h("label", { className: "field" }, h("span", null, "How many"), n), h("label", { className: "field wide2" }, h("span", null, "Starting"), from)), h("div", { className: "row" }, find), out);
}

// ---------- one Reel ----------
function editor(c, id) {
  const { s } = c, r = s.reel; if (!r || r.id !== id) return [h("p", { className: "soft" }, "This Reel is not there any more."), h("div", { className: "row" }, h("button", { className: "btn", onclick: () => c.go("reels") }, "All Reels"))];
  if (lastOpen !== id) lastOpen = id;
  const n = next(c, r), j = s.jobs[`reel:${id}`], t = total(r.viral), save = (b) => call(`/api/reels/${id}`, b);
  const V0 = r.video?.clips.some((x) => x.voice), T = [["script", "Script"], ["score", "Score"], r.way === "film" || (!r.way && r.shots) ? ["shots", "Shots"] : null, r.way === "voice" || V0 ? ["voice", "Voice"] : null, r.way || r.video ? ["edit", "Video"] : null, ["details", "Details"]].filter(Boolean), at = stepAt(r);
  if (!T.some(([k]) => k === part)) part = "script";
  return [h("div", null, h("button", { className: "btn link back", onclick: () => c.go("reels") }, "All Reels")), h("h1", null, r.topic),
    h("section", { className: "card" }, h("ol", { className: "stages", ariaLabel: "Steps" }, stepsOf(r).map((k, i) => h("li", { className: i < at ? "done" : i === at ? "now" : "", ariaCurrent: i === at ? "step" : null }, h("span", null, k)))),
      j ? working(c, `reel:${id}`) : null, n?.choose && !j?.busy ? [h("h2", null, "How will you make it?"), h("div", { className: "ways" }, n.choose.map((x) => h("button", { className: "btn", onclick: act(x.run) }, h("b", null, x.t), h("span", { className: "soft small block" }, x.why))))] : n && !j?.busy ? h("div", { className: "row" }, h("button", { className: "btn main", onclick: act(n.run) }, n.text), n.also ? h("button", { className: "btn", onclick: act(n.also.run) }, n.also.text) : null, h("span", { className: "soft small" }, [page(r.page), r.buffer ? "Spare Reel" : r.date ? day(r.date) : "", t ? `${t.score} of ${t.max}${r.viral.stale ? " before the last change" : ""}` : ""].filter(Boolean).join(", "))) : null,
      sentLine(r.sent), !s.ai && at < 1 ? h("p", { className: "soft small" }, "Claude is off. Turn it on in Settings to get full scripts, checks and plans written from everything learned.") : null),
    h("div", { className: "seg" }, T.map(([k, x]) => h("label", null, h("input", { type: "radio", name: "part", checked: part === k, onchange: () => { part = k; c.draw(); } }), h("span", null, x)))),
    ...({ script: scriptPart, score: scorePart, shots: shotsPart, voice: voicePart, edit: videoPart, details: detailsPart })[part](c, r, save, !!j?.busy)];
}
const copy = (text) => act(async () => { await navigator.clipboard.writeText(text()); toast("Copied."); });
const maker = (c, r) => (step, more = {}) => async () => { await call(`/api/reels/${r.id}/make`, { step, ...more }); await c.refresh(true); };
const built = (c, r, save) => {
  const ref = c.s.refs.find((x) => x.id === r.ref_id), k = c.s.skills.find((x) => x.id === r.skill_id), box = h("div", { className: "field" });
  const change = (key) => act2(async (v) => { await save({ [key]: v }); await c.refresh(true); });
  return h("section", { className: "card" }, h("h2", null, "Built from"), formatPick(c, r.skill_id, change("skill_id")), k ? h("p", { className: "soft small" }, `Opening: ${k.hook}`) : null, refPick(c, r.ref_id, change("ref_id")),
    ref ? h("details", { ontoggle: act(async (e) => { if (!e.target.open || box.firstChild) return; const x = (await call(`/api/state?profile=${c.s.profile.id}&ref=${ref.id}`)).ref; box.replaceChildren(...(x?.study ? five(x.study) : [])); }) }, h("summary", null, icon("clip"), "How the reference does it"), box) : null, ref ? h("div", null, h("button", { className: "btn", onclick: () => c.go("learn/ref/" + ref.id) }, "Watch the reference")) : null);
};
const act2 = (fn) => async (v) => { try { await fn(v); } catch (e) { toast(e.message); } };

function scriptPart(c, r, save, busy) {
  const area = h("textarea", { className: "script", value: r.script, ariaLabel: "Script", disabled: busy, placeholder: "The script will be here. You can also write it yourself.", onchange: act2(async () => { await save({ script: area.value }); await c.refresh(); }) });
  const how = h("input", { type: "text", maxLength: 1000, placeholder: "Example: make the opening shorter", ariaLabel: "What should change?" }), keep = h("input", { type: "checkbox" });
  return [h("section", { className: "card" }, area, h("div", { className: "row" }, r.script ? h("button", { className: "btn", onclick: copy(() => area.value) }, "Copy") : null, r.script && c.s.ai ? h("button", { className: "btn link", disabled: busy, onclick: () => c.sure("Write it again?", "The script you see now is replaced.", "Write it again", maker(c, r)("script")) }, "Write it again") : null),
    r.script && c.s.ai ? [h("hr"), h("label", { className: "field" }, h("span", null, "Ask for a change"), how), h("label", { className: "row tick" }, keep, h("span", { className: "grow" }, "Remember this for every script")), h("div", { className: "row" }, h("button", { className: "btn", disabled: busy, onclick: act(async () => { if (!how.value.trim()) return how.focus(); how.blur(); await maker(c, r)("change", { how: how.value, remember: keep.checked, script: area.value })(); }) }, "Change it"))] : null), built(c, r, save)];
}
function scorePart(c, r, save, busy) {
  const v = r.viral, t = total(v), gates = c.s.book?.viral.gates ?? [], make = maker(c, r), yes = new Set(v?.by === "you" ? v.gates.filter((g) => g.score).map((g) => g.name) : []);
  const own = gates.length ? h("details", { open: !c.s.ai && !v }, h("summary", null, icon("check"), "Score it yourself"), h("div", { className: "field" }, h("p", { className: "soft small" }, "Tick only what is really true."), gates.map((g) => h("label", { className: "row off tick" }, h("input", { type: "checkbox", checked: yes.has(g.name), onchange: (e) => { e.target.checked ? yes.add(g.name) : yes.delete(g.name); } }), h("span", { className: "grow" }, h("b", null, `${g.name} (${g.max})`), h("span", { className: "soft small block" }, g.test)))), h("div", { className: "row" }, h("button", { className: "btn", disabled: !r.script, onclick: act(async () => { await call(`/api/reels/${r.id}/scores`, { yes: [...yes] }); await c.refresh(true); }) }, "Save my score")))) : null;
  return [h("section", { className: "card" }, t ? [h("p", null, h("span", { className: "big" }, t.score), h("span", { className: "soft" }, ` of ${t.max}. ${t.score / t.max >= 0.8 ? "Ready to make." : "Make it at 80 or more."}`)), v.stale ? h("p", { className: "warn" }, "The script changed after this score. Score it again.") : null,
    v.gates.map((g) => h("div", { className: "gate" }, h("div", { className: "row" }, h("b", { className: "grow" }, g.name), h("span", { className: "soft small" }, `${g.score} of ${g.max}`)), h("div", { className: "bar" }, h("i", { style: { width: `${(g.score / g.max) * 100}%` } })), g.fix ? h("p", { className: "small" }, g.fix) : null)),
    v.total && v.gates.length < 8 ? h("p", { className: "soft small" }, "Checks with full points were not saved in Content Desk.") : null, h("p", { className: "soft small" }, v.by === "you" ? "Your own score." : "This is Claude's judgement, not a promise of views.")] : h("p", { className: "soft" }, r.script ? "No score yet. It takes a minute and saves wasted work." : "Write the script first."),
    c.s.ai && r.script ? h("div", { className: "row" }, t && !v.stale && v.gates.some((g) => g.fix) ? h("button", { className: "btn", disabled: busy, onclick: act(make("fix")) }, "Fix the weak parts") : null, h("button", { className: "btn", disabled: busy, onclick: act(make("check")) }, t ? "Score again" : "Score the script")) : null), own ? h("section", { className: "card" }, own) : null];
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
const SIZE = { ECU: "Detail", CU: "Close", MCU: "Medium close", MS: "Medium", MWS: "Medium wide", MLS: "Medium wide", WS: "Wide", FS: "Full", LS: "Wide", EWS: "Very wide" };
function shotsPart(c, r, save, busy) {
  const p = r.shots, make = maker(c, r);
  if (!p) return [h("section", { className: "card" }, h("p", { className: "soft" }, r.script ? "Every shot with its size, light, words and place, in the order that films fastest." : "Write the script first."), r.script ? h("div", { className: "row" }, h("button", { className: "btn", disabled: busy, onclick: act(make("shots")) }, "Plan the shots")) : null)];
  const shot = (x) => {
    const f = {}, inp = (k, t) => h("label", { className: "field" }, h("span", null, t), (f[k] = h(k === "action" || k === "comp" ? "textarea" : "input", { ...(k === "action" || k === "comp" ? { rows: 2 } : { type: "text" }), value: x[k] ?? "" })));
    const line = (t, v) => (v ? h("p", { className: "small" }, h("b", null, `${t}: `), v) : null);
    return h("article", { className: "item shot" + (x.done ? " did" : "") }, frame(x), h("div", null, h("label", { className: "row tick" }, h("input", { type: "checkbox", checked: !!x.done, onchange: act(async (e) => { await call(`/api/reels/${r.id}/shot`, { n: x.n, done: e.target.checked }); await c.refresh(true); }) }), h("b", { className: "grow" }, `${x.n}. ${x.clip}`), h("span", { className: "soft small" }, x.time ? `${x.time}s` : "")),
      h("p", { className: "soft small" }, [SIZE[x.size] ?? x.size, x.angle && `${x.angle}`, x.move].filter(Boolean).join(", ")), h("p", null, x.action), line("Say", x.line), line("On screen", x.text),
      h("details", null, h("summary", null, "Framing, light and changes"), h("div", { className: "field" }, line("Framing", x.comp), line("Light", x.light), line("Place", x.scene), line("Props", x.props), h("details", null, h("summary", null, "Change this shot"), h("div", { className: "field" }, inp("action", "What happens"), inp("line", "Say"), inp("text", "On screen"), inp("size", "Size"), inp("angle", "Angle"), inp("move", "Camera move"), inp("comp", "Framing"), inp("light", "Light"), h("div", { className: "row" }, h("button", { className: "btn", onclick: act(async () => { await call(`/api/reels/${r.id}/shot`, { n: x.n, ...Object.fromEntries(Object.entries(f).map(([k, e]) => [k, e.value])) }); document.activeElement?.blur(); await c.refresh(true); toast("Saved."); }) }, "Save")))))))); };
  const get = (n) => p.shots.find((x) => x.n === n), done = p.shots.filter((x) => x.done).length;
  const need = [["Props", p.props], ["Clothes", p.wardrobe], ["Kit", p.kit]].filter(([, a]) => a?.length);
  return [h("section", { className: "card" }, h("h2", null, `${done} of ${p.shots.length} shots filmed`), p.summary ? h("p", null, p.summary) : null,
    p.shots.length > 1 ? h("div", { className: "seg" }, [["film", "Filming order"], ["video", "Video order"]].map(([k, t]) => h("label", null, h("input", { type: "radio", name: "order", checked: order === k, onchange: () => { order = k; c.draw(); } }), h("span", null, t)))) : null,
    need.length ? h("details", null, h("summary", null, icon("check"), "What to bring"), h("div", { className: "field" }, need.map(([t, a]) => h("div", null, h("b", null, t), h("ul", { className: "list" }, a.map((x) => h("li", null, x))))))) : null),
    ...(order === "film" ? p.setups.map((u) => h("section", { className: "card" }, h("h2", null, u.name), [u.location, u.look].filter(Boolean).map((x) => h("p", { className: "soft" }, x)), u.notes ? h("details", null, h("summary", null, "Notes for this setup"), h("p", null, u.notes)) : null, u.shots.map(get).filter(Boolean).flatMap((x, i) => [i ? h("hr") : null, shot(x)]))) : [h("section", { className: "card" }, p.shots.flatMap((x, i) => [i ? h("hr") : null, shot(x)]))]),
    h("div", { className: "row" }, h("button", { className: "btn link", disabled: busy, onclick: () => c.sure("Plan the shots again?", "Your changes and ticks on this plan are replaced.", "Plan again", make("shots")) }, "Plan the shots again"))];
}
/** What each voice service costs, in one line. */
export const NOTE = { google: "Free within Google's limits, no card needed.", sarvam: "Made for Indian languages. ₹100 free credit, then ₹20 for 10,000 letters.", eleven: "Needs a paid plan. The free plan does not work here." };
const SCENE = { words: "Big words", draw: "Drawing", chat: "Messages", list: "List", compare: "Two things compared", dots: "Dots", count: "Number" };
const sender = (c, r) => (b) => async () => { await call(`/api/reels/${r.id}/video`, b); await c.refresh(true); };
/** The AI voice: listen, speed, words. */
function voicePart(c, r, save, busy) {
  const v = r.video, to = sender(c, r), V0 = v?.clips.find((x) => x.voice), words = h("textarea", { rows: 7, maxLength: 3000 }, V0?.voice.text ?? r.voiceStart.text), all = c.s.voices;
  const api = h("select", { onchange: () => { pick2.replaceChildren(...choice()); } }, all.map((x) => h("option", { value: x.id, selected: x.id === (V0?.voice.api ?? r.voiceStart.api) }, x.key ? x.name : `${x.name} (no key yet)`)));
  const choice = () => {
    const x = all.find((y) => y.id === api.value), last = (V0?.voice.api === x.id && V0.voice.name) || r.voiceStart.last[x.id];
    if (!x.key) return [h("p", { className: "soft" }, NOTE[x.id]), h("div", { className: "row" }, h("button", { className: "btn addkey", onclick: act(async () => { await call("/api/settings/key", { voice: true, api: x.id, use: true }); await c.settings(); }) }, `Add a ${x.name} key`))];
    const who = h("select", null, x.voices.map(([id, t]) => h("option", { value: id, selected: id === last }, t)));
    return [h("label", { className: "field" }, h("span", null, "Voice"), who), h("div", { className: "row", hidden: !V0 && r.stage === "approved" }, h("button", { className: "btn", id: "makevoice", disabled: busy, onclick: act(async () => { if (!words.value.trim()) return words.focus(); document.activeElement?.blur(); await to({ voice: { text: words.value, api: x.id, name: who.value } })(); }) }, V0 ? "Make the voice again" : "Make the voice"))];
  };
  const pick2 = h("div", { className: "field" }); pick2.append(...choice());
  const maker2 = [h("label", { className: "field" }, h("span", null, "Voice service"), api), h("label", { className: "field" }, h("span", null, "Words to speak"), words), pick2];
  const player = V0 && h("audio", { src: `/cut/${r.id}/voice?${V0.voice.file}`, controls: true, preload: "metadata", style: { width: "100%" } }), ck = V0?.voice.check;
  const listen = (t) => h("div", { className: "row" }, h("button", { className: "btn link", disabled: busy, onclick: act(to({ hear: true })) }, t));
  const checked = !V0 ? [] : !ck ? [listen("Check every word")] : ck.note ? [h("p", { className: "warn" }, ck.note), listen("Check again")] : !ck.unclear.length ? [h("p", { className: "soft" }, "Every line was heard clearly. The feeling is yours to judge.")]
    : [h("p", { className: "warn" }, ck.unclear.length === 1 ? "One line may be unclear. Listen to it:" : `${ck.unclear.length} lines may be unclear. Listen to them:`), ...ck.unclear.map((x) => h("div", { className: "row off" }, h("span", { className: "grow", style: { overflowWrap: "anywhere" } }, x.text, h("span", { className: "soft small block" }, x.tried ? "Said again twice, still unclear. Change the word." : `Heard: ${x.heard}`)), h("button", { className: "btn", ariaLabel: `Play: ${x.text}`, onclick: () => { player.currentTime = Math.max(0, x.at - 0.1); player.play(); } }, "Play"), h("button", { className: "btn", disabled: busy, ariaLabel: `Say again: ${x.text}`, onclick: act(to({ again: x.n })) }, "Say it again"))), h("p", { className: "soft small" }, "Say it again replaces only that line. If the voice is too fast, choose Calmer.")];
  const voice = h("section", { className: "card", id: "voice" }, h("h2", null, "AI voice"),
    V0 ? [player, ...checked, h("label", { className: "field" }, h("span", null, "Speed"), h("select", { disabled: busy, onchange: (e) => to({ pace: e.target.value })() }, [V0.voice.pace ? null : h("option", { value: "", selected: true }, "As it was recorded"), ...[["calm", "Calmer"], ["auto", "Like your references"], ["quick", "Quicker"]].map(([k, t]) => h("option", { value: k, selected: V0.voice.pace === k }, t))].filter(Boolean))), h("p", { className: "soft" }, "Turn on Instagram's AI label when you post."), h("div", { className: "row" }, h("button", { className: "btn link", disabled: busy, onclick: () => c.sure("Film it yourself instead?", "The AI voice is deleted, and the video has to be made again.", "Take it out", async () => { part = "shots"; await to({ dropClip: V0.id })(); }) }, "Film it myself instead")), h("details", null, h("summary", null, "Change the words or voice"), h("div", { className: "field" }, maker2))]
      : maker2);
  return [voice];
}
/** The filmed clips, the finished video, and what is in it. */
function videoPart(c, r, save, busy) {
  const v = r.video, V0 = v?.clips.find((x) => x.voice), to = sender(c, r);
  const pick = (label, kind, cls = "") => {
    const input = h("input", { type: "file", accept: kind === "music" ? ".mp3,.m4a,.wav,.aac" : ".mp4,.mov,.m4v,.webm", multiple: kind !== "music", hidden: true, onchange: async () => {
      const files = [...input.files]; b.disabled = true;
      try { for (const [i, f] of files.entries()) await send(`/api/clip?reel=${r.id}&kind=${kind}&name=${encodeURIComponent(f.name)}`, f, (x) => { b.textContent = `Adding ${files.length > 1 ? `${i + 1} of ${files.length}, ` : ""}${Math.round(x * 100)}%`; }); }
      catch (e) { toast(e.message); } finally { await c.refresh(true); }
    } }), b = h("button", { className: "btn " + cls, disabled: busy, onclick: () => input.click() }, label);
    return h("span", { style: { display: "contents" } }, input, b);
  };
  const file = (name, soft, drop) => h("div", { className: "row off" }, h("span", { className: "grow", style: { overflowWrap: "anywhere" } }, name, soft ? h("span", { className: "soft small block" }, soft) : null), h("button", { className: "btn link", disabled: busy, ariaLabel: `Remove ${name}`, onclick: act(to(drop)) }, "Remove"));
  const clips = h("div", { className: "field", id: "clips" }, h("h2", null, V0 ? "Your clips (optional)" : "Your clips"), v?.clips.some((x) => !x.voice) ? v.clips.filter((x) => !x.voice).map((x) => file(x.name, x.ready ? `${mmss(x.length)}, ${x.talks ? "with speech" : "no speech"}` : "", { dropClip: x.id })) : h("p", { className: "soft" }, V0 ? "Clips you add are shown over the voice, with their own sound off." : "Add everything you filmed, in any order. Mistakes and repeated takes are fine."),
    v?.music ? file(v.music.name, "Music, quieter while you speak", { dropMusic: true }) : null,
    h("div", { className: "row" }, pick(v?.clips.length ? "Add more clips" : "Choose clips", "clip"), v?.clips.length && !v.music ? pick("Add music", "music", "link") : null),
    v?.clips.length && !v.at && !V0 ? h("p", { className: "soft small" }, c.s.ai ? "The app keeps your best takes, cuts pauses, and adds the hook, captions, zooms and your closing card." : "Claude is off, so every line you said stays in. Pauses are cut and captions are added.") : null);
  const more = (...kids) => h("section", { className: "card" }, h("details", null, h("summary", null, icon("clip"), "More"), h("div", { className: "field" }, kids)));
  const inside = (title, ...kids) => h("details", null, h("summary", null, title), h("div", { className: "field" }, kids));
  if (!v?.at) return V0 ? [h("section", { className: "card" }, h("p", null, "The voice is ready. Press Make my video above. It takes about a minute.")), more(clips, inside("Edit plan (optional)", planPart(c, r, save, busy)))]
    : [h("section", { className: "card" }, r.way === "voice" ? h("p", null, "Make the voice first. Then the video is made from it.") : clips), more(inside("Edit plan (optional)", planPart(c, r, save, busy)))];
  const hook = h("input", { type: "text", value: v.hook, maxLength: 90 }), ask = h("input", { type: "text", value: v.ask, maxLength: 120 }), scenes = new Set(v.scenes.flatMap((x, i) => (x.off ? [] : [i])));
  const rows = v.items.map((x) => { const on = h("input", { type: "checkbox", checked: !x.off, ariaLabel: `Keep: ${x.text || x.from}` }), t = x.text ? h("input", { type: "text", value: x.text, maxLength: 300, ariaLabel: "Caption" }) : h("span", { className: "grow soft" }, `${x.from}, no speech`); return { x, on, t, el: h("div", { className: "cutline" }, on, t, h("span", { className: "soft small" }, `${x.secs.toFixed(1)}s`)) }; });
  const again = act(async () => { const items = rows.map(({ x, on, t }) => ({ id: x.id, off: !on.checked, text: x.text ? t.value.trim() : "" })); if (items.every((x) => x.off)) return toast("Keep at least one line."); document.activeElement?.blur(); await to({ save: true, hook: hook.value, ask: ask.value, items, scenes: [...scenes] })(); });
  const how = h("input", { type: "text", maxLength: 1000, placeholder: "Example: start with the envelope line", ariaLabel: "What should change?" }), keep = h("input", { type: "checkbox" });
  const lines = [h("p", { className: "soft" }, "Untick a line to cut it. Fix a caption by typing."), h("label", { className: "field" }, h("span", null, "Words on screen at the start"), hook), h("div", null, rows.map((x) => x.el)),
    v.scenes.length ? h("details", null, h("summary", null, `Scenes (${scenes.size})`), v.scenes.map((x, i) => h("label", { className: "row off tick" }, h("input", { type: "checkbox", checked: !x.off, onchange: (e) => { e.target.checked ? scenes.add(i) : scenes.delete(i); } }), h("span", { className: "grow" }, h("b", null, x.title || SCENE[x.kind]), h("span", { className: "soft small block" }, x.rows.length ? x.rows.map((y) => [y.text, y.value].filter(Boolean).join(": ")).join(", ") : v.items.find((y) => y.id === x.from)?.text ?? ""))))) : null,
    h("label", { className: "field" }, h("span", null, "Closing card"), ask), h("div", { className: "row" }, h("button", { className: "btn", disabled: busy, onclick: again }, "Save and update the video"))];
  const hand = [h("p", { className: "soft" }, "The full HyperFrames editor opens in a new tab. Move, restyle or retime any words, then come back and use your edit. Changing lines on this page afterwards replaces that work."), h("div", { className: "row" }, h("button", { className: "btn", disabled: busy, onclick: act(async () => { const w = window.open("", "_blank"); try { const { url } = await call(`/api/reels/${r.id}/video`, { open: true }); if (w) w.location = url; else location.href = url; } catch (e) { w?.close(); throw e; } }) }, "Open the editor"), h("button", { className: "btn", disabled: busy, onclick: act(to({ hand: true })) }, "Use my edit"))];
  return [h("section", { className: "card two" }, h("video", { className: "player", src: `/cut/${r.id}/video?${v.at}`, poster: `/cut/${r.id}/cover?${v.at}`, controls: true, playsInline: true, preload: "metadata" }),
      h("div", { className: "field" }, h("h2", null, `Your video, ${mmss(v.length)}`), v.note ? h("p", null, v.note) : null, v.warn ? h("p", { className: "warn" }, v.warn) : null, v.stale ? h("p", { className: "warn" }, "The voice, clips or music changed after this video was made. Make it again.") : null,
        c.s.ai ? [h("label", { className: "field" }, h("span", null, "Ask for a change"), how), h("label", { className: "row tick" }, keep, h("span", { className: "grow" }, "Remember this for every video")), h("div", { className: "row" }, h("button", { className: "btn", disabled: busy || v.stale, onclick: act(async () => { if (!how.value.trim()) return how.focus(); how.blur(); await to({ how: how.value, remember: keep.checked })(); }) }, "Change it"))] : null)),
    more(v.items.length ? inside("Lines, captions and scenes", lines) : null, inside(V0 ? "Your clips and music" : "Clips and music", clips), inside("Edit plan", planPart(c, r, save, busy)), inside("Edit by hand", hand),
      h("div", { className: "row" }, (r.stage === "edited" || r.stage === "scheduled") && !c.s.hub.on ? null : h("a", { className: "btn", href: `/cut/${r.id}/video?dl` }, "Download"), h("button", { className: "btn link", disabled: busy, onclick: () => c.sure("Start the edit again?", "Your changes to the lines and any work in the full editor are replaced.", "Start again", to({})) }, "Start the edit again")))];
}
function planPart(c, r, save, busy) {
  const make = maker(c, r);
  if (!r.edit) return [h("div", { className: "field" }, h("p", { className: "soft" }, r.script ? "Optional. Second by second: the clip, the words on screen, the cut and the sound. Your video follows it." : "Write the script first."), r.script ? h("div", { className: "row" }, h("button", { className: "btn", disabled: busy, onclick: act(make("edit")) }, "Plan the edit")) : null)];
  const area = h("textarea", { className: "script", value: r.edit, ariaLabel: "Edit plan", onchange: act2(async () => { await save({ edit: area.value }); await c.refresh(); }) });
  const kids = r.edit.split("\n").map((l) => { const x = l.split("|").map((y) => y.trim()); if (x.length >= 3) return h("div", { className: "beat" }, h("b", null, x[0]), h("div", null, h("strong", null, x[1]), x.slice(2).filter(Boolean).map((y) => h("p", { className: "small" }, y)))); const m = /^([A-Z][A-Z ]+?)(?::\s*(.*))?$/.exec(l); return m ? h("div", { className: "part" }, h("h3", null, m[1][0] + m[1].slice(1).toLowerCase()), m[2] ? h("p", null, m[2]) : null) : l.trim() ? h("p", null, l) : null; });
  return [h("div", { className: "field" }, kids, h("details", null, h("summary", null, "Change the plan"), area), h("div", { className: "row" }, h("button", { className: "btn", onclick: copy(() => area.value) }, "Copy"), h("button", { className: "btn link", disabled: busy, onclick: () => c.sure("Plan the edit again?", "The plan you see now is replaced.", "Plan again", make("edit")) }, "Plan it again")))];
}
function detailsPart(c, r, save) {
  const f = (k, label, props, fix = (x) => x) => h("label", { className: "field" }, h("span", null, label), h(props.rows ? "textarea" : "input", { value: r[k] ?? "", ...props, onchange: act2(async (e) => { await save({ [k]: fix(e.target.value) }); await c.refresh(); toast("Saved."); }) }));
  const n = (k, t) => f(k, t, { type: "text", inputMode: "numeric" }, (x) => x.replace(/[,\s]/g, ""));
  return [h("section", { className: "card" }, f("topic", "What is it about?", { rows: 2 }), f("date", "Post it on", { type: "date" }), pagePick(c, r.page, act2(async (v) => { await save({ page: v }); await c.refresh(true); })),
    h("label", { className: "field" }, h("span", null, "Where it is"), h("select", { onchange: act2(async (e) => { try { await save({ stage: e.target.value }); } finally { await c.refresh(true); } }) }, KEYS.map((k) => h("option", { value: k, selected: k === r.stage }, nameOf(r, k))))),
    r.way ? h("label", { className: "field" }, h("span", null, "How it is made"), h("select", { onchange: act2(async (e) => { try { await save({ way: e.target.value }); } finally { await c.refresh(true); } }) }, [["film", "I film it"], ["voice", "AI voice"]].map(([k, t]) => h("option", { value: k, selected: k === r.way }, t)))) : null,
    f("notes", "Notes", { rows: 3 }), h("label", { className: "row tick" }, h("input", { type: "checkbox", checked: !!r.buffer, onchange: act(async (e) => { await save({ buffer: e.target.checked }); await c.refresh(true); }) }), h("span", { className: "grow" }, "Spare Reel, for a day when nothing is ready"))),
    r.stage === "posted" ? h("section", { className: "card" }, h("h2", null, "How did it do?"), h("p", { className: "soft" }, "Next scripts and the playbook learn from these numbers."), f("url", "Link to the post", { type: "text" }), h("div", { className: "nums" }, n("views", "Views"), n("saves", "Saves"), n("leads", "Enquiries"))) : null,
    h("div", { className: "row" }, h("button", { className: "btn link", onclick: () => c.sure("Delete this Reel?", "Its script, shots, edit plan and the copies of your clips are deleted too.", "Delete", async () => { await call(`/api/reels/${r.id}/remove`, {}); await c.go("reels"); }) }, "Delete this Reel"))];
}
