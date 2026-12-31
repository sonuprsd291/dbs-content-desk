import { backupCard, claimsCard, postChecks } from "./checks.js";
import { costText, named, openingsCard, runCard, spendField, wordsCard } from "./ads.js";
import { archiveView, putAway } from "./archive.js";
import { designStep, isDrawn, slideFiles, slidePic, toStep as postStep, wordsStep } from "./posts.js";
import { brandView, brandSteps, pickFile, toStep, thumbUrl } from "./brand.js";
import { TYPE, calendarView, hubCard, newItem, schedule, sentLine } from "./calendar.js";
import { BAR, MENU, SETUP, contentHead, counts, follow, ideasView, isKey, isList, land, listPage, pages, partFor, sectionOf, things, homeView } from "./desk.js";
import { learnView } from "./learn.js";
import { NOTE, newReel, next, setPart, toNext } from "./reels.js";
import { starting, startBrand, startView } from "./start.js";
import { act, call, calm, h, icon, inMac, mac, mark, mmss, recorder, send, split, toast, working as working1, WORK, usd, uses, useLine } from "./common.js";
const app = document.getElementById("app");
const enc = encodeURIComponent;
const read = () => { const r = location.hash.slice(1).split("/"); return r[0] ? r : ["today"]; };
let s = null, shown = null, route = read(), tab = route[0];
let rec = null, editing = null, dlg = null, drawn = "", seen = "";

const ink = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)); const l = .2126 * r + .7152 * g + .0722 * b; return 1.05 / (l + .05) >= (l + .05) / .05 ? "#fff" : "#0E131A"; };
const dot = (p) => h("span", { className: "dot", ariaHidden: "true", style: { background: p.color, color: ink(p.color) } }, [...p.name][0].toUpperCase());

const load = () => call(`/api/state?profile=${localStorage.profile || 0}${/^r\d+$/.test(route[1] ?? "") ? `&reel=${route[1].slice(1)}` : route[1] === "ref" ? `&ref=${route[2]}` : ""}`);
const place = (r) => { route = r; tab = r[0]; if (location.hash.slice(1) !== r.join("/")) history.replaceState(null, "", "#" + r.join("/")); };
async function refresh(force) {
  const at = route.join("/"), next = await load();
  if (at !== route.join("/")) return force ? refresh(true) : undefined; // another page was opened meanwhile
  const key = JSON.stringify(next);
  if (!force && key === drawn) return;
  const busy = rec?.busy() || editing || dlg?.open || (tab === "settings" && document.querySelector("main details[open]")) || [...document.querySelectorAll("input[type=password]")].some((x) => x.value) || [...document.querySelectorAll("video")].some((v) => !v.paused) || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
  const ended = s?.jobs ? Object.keys(s.jobs).filter((k) => s.jobs[k].busy && !next.jobs?.[k]?.busy) : [], was = s, before = shown; s = next; drawn = key;
  // Never redraw under someone who is recording, typing or watching.
  if (!force && busy) { badge(); drawn = ""; ended.forEach((k) => tell(k, was)); return; } // drawn as soon as the person is free
  if (s.profile) {
    const to = before?.profile?.id === s.profile.id ? follow(before, s, route) : land(s, isKey(route[1]) && before ? [route[0]] : route);
    if (to.join("/") !== route.join("/")) { const other = to[1] !== route[1]; place(to); if (other) { setPart(partFor(s, route) ?? "script"); if (route[1]?.[0] === "r") { s = await load(); drawn = JSON.stringify(s); } } }
  }
  const up = ended.map((k) => tell(k, was, true)).some(Boolean);
  shown = s; draw(); if (up) scrollTo(0, 0);
}
/** Says that something is finished and what comes next. Returns true when the open item now shows that next step. */
function tell(key, was, show) {
  const [what, id] = key.split(":"), bad = s.jobs[key]?.error, x = what === "reel" ? s.reels.find((r) => r.id === +id) : what === "post" ? s.posts.find((p) => p.id === +id) : null, k = `${what[0]}${id}`, here = route[1] === k;
  if (what === "think" || what === "ideas") { if (what === "ideas" ? +id === s.profile?.id : s.thoughts?.some((t) => t.id === +id)) mac("done", { text: bad || (what === "ideas" ? "10 new ideas are ready." : "Claude has thought about your idea."), go: "ideas" }), toast(bad || (what === "ideas" ? "10 new ideas are ready." : "Claude has thought about your idea."), tab === "ideas" ? null : "Open", () => go("ideas")); return false; }
  if (!x) return false;
  const old = (what === "reel" ? was.reels : was.posts).find((y) => y.id === +id), n = what === "reel" ? (here && show && !bad ? toNext(ctx(), x) : next(ctx(), x)) : null;
  const say = bad ? `It stopped: ${bad}` : x.sent && !old?.sent ? "It is in Marketing Hub." : n ? `Done. Next: ${n.text}.` : x.status === "check" ? "Written. Check it now." : "Done.";
  mac("done", { text: `${x.title}. ${say}`, go: `open/${k}` }); toast(say, here ? null : "Open", () => go(`open/${k}`));
  return here && show && !bad;
}
const toCheck = () => s.posts.filter((p) => p.status === "check");
/** `part`: which part of a Reel to show. Without it, the part that belongs to the page. */
const go = async (t, part) => {
  const want = t.split("/"), key = want[0] === "reels" && /^\d+$/.test(want[1] ?? "") ? `r${want[1]}` : isKey(want[1]) ? want[1] : null;
  if (key && !things(s).some((x) => x.key === key)) s = await load(); // it was made a moment ago
  const was = route.join("/"), to = land(s, want), same = to.join("/") === was; editing = null;
  if (part || !same) setPart(part ?? partFor(s, to) ?? "script");
  if (to[0] === "settings") await loadSettings();
  route = to; tab = to[0]; if (location.hash.slice(1) !== to.join("/")) location.hash = to.join("/");
  // One Reel or reference is fetched when it is opened. Everything else is already here.
  if (/^r\d+$/.test(to[1] ?? "") || to[1] === "ref") await refresh(true); else draw();
  if (!same) scrollTo(0, 0);
};
const post = async (id, b) => { await call(`/api/posts/${id}`, b); await refresh(true); };
function badge() { const n = counts(s); for (const e of document.querySelectorAll("nav [data-n]")) { e.textContent = n[e.dataset.n]; e.hidden = !n[e.dataset.n]; } }

const isDark = () => document.documentElement.dataset.theme === "dark";
const turn = () => { const t = isDark() ? "light" : "dark"; document.documentElement.dataset.theme = localStorage.theme = t; document.querySelector("meta[name=theme-color]").content = t === "dark" ? "#171A21" : "#FFFFFF"; for (const b of document.querySelectorAll(".mode")) b.ariaPressed = String(t === "dark"); mac("theme", { text: t }); if (tab === "settings" && route[1] === "look") draw(); };
function draw() {
  rec?.stop(); rec = null;
  if (starting(s)) return app.replaceChildren(startView(ctx()));
  const n = counts(s), here = sectionOf(tab), link = ([k, t], after) => h("button", { className: k === "settings" && s.tips ? "new" : "", ariaCurrent: here === k ? "page" : null, onclick: () => { after?.(); void act(() => go(k))(); } }, icon(k === "today" ? "home" : k), h("span", null, t), n[k] == null || k === "ideas" ? null : (() => { const e = h("span", { className: "n", hidden: !n[k] }, n[k]); e.dataset.n = k; return e; })());
  const menus = (after) => [MENU, SETUP].map((a) => h("div", { className: "navs" }, a.map((x) => link(x, after))));
  const nav = h("nav", { ariaLabel: "Main" }, menus());
  const bar = h("nav", { className: "tabs", ariaLabel: "Main" }, MENU.filter(([k]) => BAR.includes(k)).map((x) => link(x)), h("button", { ariaCurrent: BAR.includes(here) ? null : "page", ariaHasPopup: "dialog", onclick: () => openDialog(h("h2", null, "More"), h("nav", { ariaLabel: "More pages" }, h("div", { className: "navs" }, [...MENU, ...SETUP].filter(([k]) => !BAR.includes(k)).map((x) => link(x, () => dlg.close())))), h("div", { className: "row" }, closer())) }, icon("more"), h("span", null, "More")));
  const who = () => h("button", { className: "who", onclick: chooseProfile, title: "Change profile" }, dot(s.profile), h("span", { className: "nm" }, s.profile.name), icon("down")), fresh2 = () => newItem(ctx());
  // Only colours change, so nothing is redrawn and a recording or a half-written text is safe.
  const mode = () => h("button", { className: "iconbtn mode", title: "Light or dark", ariaLabel: "Dark mode", ariaPressed: String(isDark()), onclick: turn }, ["moon", "sun"].map((k) => h("span", { className: k }, icon(k))));
  const done = s.weeks.at(-1).count;
  // Movement only when the person gets something new to look at, not on every background update.
  const key = [s.profile.id, route.join("/"), editing, route[1] === "questions" ? s.questions[0]?.id : done].join(), fresh = key !== seen; seen = key;
  const scroll = document.querySelector(".desk-list")?.scrollTop, had = app.dataset.tab === tab; app.dataset.tab = tab;
  app.replaceChildren(
    h("header", { className: "top phone" }, h("div", null, who(), h("span", { className: "spacer" }), mode(), h("button", { className: "iconbtn plus", ariaLabel: "New content", onclick: fresh2 }, icon("plus")))),
    h("aside", { className: "side" }, who(), h("button", { className: "btn new", onclick: fresh2 }, icon("plus"), "New content"), nav, bar, h("div", { className: "foot" }, brand(), mode())),
    h("main", { className: fresh && !document.hidden ? "enter" : "" }, tab === "brand" ? brandView(ctx()) : tab === "plan" ? calendarView(ctx()) : tab === "ideas" ? ideasView(ctx(), answerView) : isList(tab) ? listPage(ctx(), postView, tab === "check" ? working() : null) : tab === "archive" ? [contentHead(ctx()), archiveView(ctx())].flat() : tab === "results" ? [h("h1", null, "Results"), ...resultsView()] : tab === "today" ? homeView(ctx()) : tab === "settings" ? settingsView() : learnView(ctx())));
  const list = document.querySelector(".desk-list"); if (list && had) list.scrollTop = scroll ?? 0;
  const on = document.querySelector("main :is(.tabline, .parts) [aria-current=page]"); if (on) on.parentElement.scrollLeft = on.offsetLeft - on.parentElement.clientWidth / 2 + on.offsetWidth / 2;
  const at = list?.querySelector("[aria-current=true]"); // the open item stays in sight
  if (at && list.scrollHeight > list.clientHeight) { const a = at.getBoundingClientRect(), b = list.getBoundingClientRect(); if (a.top < b.top || a.bottom > b.bottom) list.scrollTop += a.top - b.top - 60; }
}
const brand = () => h("div", { className: "brand" }, h("span", { className: "mark" }, mark()), h("span", null, h("b", null, "Content Desk"), h("small", null, "by Marketing With DBS")));
const goalBar = (n, goal) => h("div", { className: "goal" + (n >= goal ? " full" : ""), ariaHidden: "true" }, Array.from({ length: goal }, (_, i) => h("i", { className: i < n ? "on" : "" })));
/** Moves a card away after its choice is saved. Never waits on a hidden page. */
const leave = (el, x, y) => (calm() ? null : Promise.race([el.animate([{}, { opacity: 0, transform: `translate(${x}px, ${y}px) scale(.96)` }], { duration: 220, easing: "cubic-bezier(.4,0,1,1)", fill: "forwards" }).finished, new Promise((r) => setTimeout(r, 300))]));

// ---------- Answer ----------
const ctx = () => ({ s, route, refresh, go, draw, openDialog, closer, dlg: () => dlg, results: resultsView, settings: () => settings(), newReel: (x) => newReel(ctx(), x), newItem: (x) => newItem(ctx(), "", x), goalBar,
  sure: (title, text, yes, fn) => openDialog(h("h2", null, title), h("p", null, text), h("div", { className: "row" }, h("button", { className: "btn main", onclick: act(async () => { await fn(); dlg?.close(); }) }, yes), h("button", { className: "btn", onclick: () => dlg.close() }, "Cancel"))),
  needClaude: (what) => openDialog(h("h2", null, `${what} needs Claude`), h("p", null, "Everything already learned still works without it. Turn Claude on in Settings when you want new writing."), h("div", { className: "row" }, h("button", { className: "btn main", onclick: act(settings) }, "Open Settings"), closer())) });
function answerView() {
  if (!s.brand.ready) return [h("section", { className: "card ask" }, h("h1", { className: "q" }, "First, let us know this brand"), h("p", { className: "soft" }, "Without these five things every post would look like anyone's. So no post is made until they are here."), brandSteps(ctx(), (k) => toStep(ctx(), k)), h("button", { className: "btn main", onclick: () => go("brand") }, "Set up the brand"))];
  const q = s.questions[0], left = s.questions.length;
  const out = [working("busy")];
  if (q) {
    rec = recorder({ uploadUrl: (n) => `/api/upload?profile=${s.profile.id}&question=${q.id}&name=${enc(n)}`, done: async () => { toast(left > 1 ? "Saved. Here is the next question." : "Saved. Your posts are being made."); await refresh(true); } });
    out.push(h("section", { className: "card ask" },
      h("div", { className: "row" }, h("p", { className: "soft grow" }, left === 1 ? "Last question" : `${left} questions`), h("button", { className: "btn link", onclick: act(async () => { await call(`/api/questions/${q.id}/skip`, {}); await refresh(true); }) }, "Ask me something else")),
      h("h1", { className: "q" }, q.text), h("p", { className: "soft" }, "Talk like you are on a call, for about a minute. You get a reel with captions, and slides in your design."), rec.el, likeCard()));
  } else out.push(h("section", { className: "card empty" }, h("span", { className: "glyph" }, icon("check")), h("h1", null, s.questions.length || s.posts.length || s.answers.length ? "You have answered everything" : "No questions yet"), h("p", { className: "soft" }, "Check your posts, or answer more questions now."),
    h("div", { className: "row" }, h("button", { className: "btn main grow", onclick: () => go("check") }, "Check posts"), h("button", { className: "btn", onclick: act(async () => { const r = await call(`/api/profiles/${s.profile.id}/questions`, {}); if (r.problem) toast(r.problem); await refresh(true); }) }, "More questions"), h("button", { className: "btn link", onclick: act(async () => { await call(`/api/profiles/${s.profile.id}/questions`, { ready: true }); await refresh(true); }) }, "Use general questions"))));
  out.push(working("failed"));
  const own = h("input", { type: "text", maxLength: 300, placeholder: "A question a customer or follower asked you", ariaLabel: "Your own question" });
  const note = h("input", { type: "text", maxLength: 200, placeholder: "What is the clip about?", ariaLabel: "What is the clip about?" });
  const file = h("input", { type: "file", accept: "video/*", hidden: true, onchange: async () => {
    const f = file.files[0]; if (!f) return; const label = pickBtn.textContent; pickBtn.disabled = true;
    try { await send(`/api/upload?profile=${s.profile.id}&kind=clip&note=${enc(note.value)}&name=${enc(f.name)}`, f, (x) => { pickBtn.textContent = `Saving ${Math.round(x * 100)}%`; }); note.value = ""; toast("Saved. Your post is being made."); await refresh(true); }
    catch (e) { toast(e.message); } finally { pickBtn.disabled = false; pickBtn.textContent = label; file.value = ""; }
  } });
  const pickBtn = h("button", { className: "btn", onclick: () => { if (!note.value.trim()) { note.focus(); return toast("First say in a few words what the clip is about."); } file.click(); } }, "Choose the clip");
  out.push(h("section", { className: "card" },
    h("details", null, h("summary", null, icon("clip"), "I already have a clip"), h("div", { className: "field" }, h("p", { className: "soft small" }, "For skits, products, travel and fashion. The clip stays whole; it gets the right size, even sound and captions."), note, h("div", { className: "row" }, pickBtn, s.brand.clips ? h("button", { className: "btn", onclick: act(async () => { if (!note.value.trim()) { note.focus(); return toast("First say in a few words what the clip is about."); } const path = await pickFile(ctx(), "clip"); if (!path) return; await call(`/api/profiles/${s.profile.id}/clip`, { path, note: note.value }); note.value = ""; toast("Saved. Your post is being made."); await refresh(true); }) }, "From your folder") : null, file))),
    h("hr"), h("details", null, h("summary", null, icon("ask"), "Use my own question"), h("div", { className: "field" }, own, h("div", { className: "row" }, h("button", { className: "btn", onclick: act(async () => { if (!own.value.trim()) return own.focus(); await call(`/api/profiles/${s.profile.id}/questions`, { text: own.value }); own.value = ""; own.blur(); toast("Added to your questions."); await refresh(true); }) }, "Add question"))))));
  if (s.profile.is_client) out.push(clientCard());
  return out;
}
/** One saved reference that fits this question, as a reminder of how to say it. */
function likeCard() {
  const r = s.like; if (!r) return null;
  return h("details", null, h("summary", null, icon("clip"), "How a post you like did it"), h("div", { className: "field" }, h("p", null, h("strong", null, r.title)), r.hook ? h("p", { className: "soft" }, `Opening: ${r.hook}`) : null, h("p", { className: "soft" }, r.learn), r.link ? h("div", null, h("a", { className: "btn", href: r.link, target: "_blank", rel: "noreferrer" }, "Watch it")) : null));
}
function working(only) {
  const a = s.answers.filter((x) => !only || (x.status === "failed") === (only === "failed")); if (!a.length) return null;
  const busy = a.filter((x) => x.status !== "failed"), bad = a.filter((x) => x.status === "failed");
  return h("section", { className: "card" }, busy.length ? making(busy) : null,
    bad.map((x) => h("div", { className: "field" }, h("p", null, h("strong", null, x.title || x.note)), h("p", { className: "err" }, x.error), h("div", { className: "row" }, h("button", { className: "btn", onclick: act(async () => { await call(`/api/answers/${x.id}/retry`, {}); await refresh(true); }) }, "Try again"), h("button", { className: "btn link", onclick: act(async () => { await call(`/api/answers/${x.id}/remove`, {}); await refresh(true); }) }, "Record it again")))));
}
const STEPS = ["Reading the recording", "Writing down what you said", "Choosing the best parts"];
function making(busy) {
  const at = STEPS.indexOf((busy.find((x) => x.step) ?? busy[0]).step), more = busy.length - 1;
  return h("div", { className: "field", role: "status" }, h("h2", null, "Making your posts"), h("ul", { className: "steps" }, STEPS.map((t, i) => h("li", { className: i < at ? "done" : i === at ? "now" : "" }, t))), at < 0 ? h("p", { className: "soft small" }, "Waiting its turn.") : null, more ? h("p", { className: "soft small" }, `${more} more ${more === 1 ? "recording" : "recordings"} after this.`) : null);
}
function clientCard() {
  const url = s.share.on && s.share.host ? `http://${s.share.host}:${s.share.port}/c/${s.profile.token}` : "";
  return h("section", { className: "card" }, h("h2", null, `Let ${s.profile.name} do it on their phone`),
    h("p", { className: "soft" }, url ? "They can answer questions and approve posts without a login. This works for phones on the same Wi-Fi as this Mac." : "Turn on phone links in Settings first. Then they can answer and approve without a login."),
    h("div", { className: "row" }, url ? [h("button", { className: "btn", onclick: act(async () => { await navigator.clipboard.writeText(url); toast("Link copied."); }) }, "Copy link"), h("a", { className: "btn link", href: `/c/${s.profile.token}`, target: "_blank" }, "See what they see")] : h("button", { className: "btn", onclick: act(settings) }, "Open Settings")));
}

// ---------- Check ----------
const dayText = (d) => new Date(d + "T00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const media = (p) => {
  if (p.render === "failed") return h("div", { className: "field" }, h("p", { className: "err" }, `This post could not be made. ${p.error}`), h("div", { className: "row" }, h("button", { className: "btn", onclick: act(async () => { await call(`/api/posts/${p.id}/render`, {}); await refresh(true); }) }, "Try again")));
  if (p.type === "text") return null;
  if (p.type === "video") return h("details", { open: true }, h("summary", null, "Script"), h("p", { className: "caption" }, p.body));
  if (p.render !== "ready") return h("p", { className: "busy", role: "status" }, p.files.length ? "Making it again with your changes" : "Making the post");
  return p.type === "reel" ? h("video", { className: "player", src: "/media/" + p.files[0], poster: "/media/" + p.files[1], controls: true, playsInline: true, preload: "metadata" })
    : h("div", { className: "slides", tabIndex: 0, role: "group", ariaLabel: "Slides" }, slideFiles(p).map((f, i) => slidePic(f, `Slide ${i + 1}: ${p.slides[i] ?? ""}`)));
};
const now = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
/** One post, on the Check or the Publish page. */
function postView(p) {
  if (p.status === "check" && p.step === "words") return wordsStep(ctx(), p); if (p.status === "check" && p.step === "design") return designStep(ctx(), p);
  if (editing === p.id) return editView(p);
  const ad = p.ad && ["check", "kept", "posted"].includes(p.status) ? h("div", { className: "pair" }, h("div", null, p.status === "kept" ? runCard(ctx(), p) : null, openingsCard(ctx(), "posts", p, p.slides[0])), h("div", null, wordsCard(ctx(), "posts", p))) : null;
  if (p.status === "posted") return [h("section", { className: "card" }, resultRow(p)), ad];
  if (p.status === "kept") return [h("article", { className: "card" }, media(p), p.ad ? null : h("p", { className: "caption" }, p.caption), h("hr"), ready(p, true)), proof(p), ad];
  if (s.jobs[`post:${p.id}`]?.busy) return h("section", { className: "card" }, h("h2", null, p.title), working2(p));
  const decide = (status, text, x, y) => act(async () => { await call(`/api/posts/${p.id}`, { status }); await leave(card, x, y); await refresh(true); toast(text, "Undo", async () => { await post(p.id, { status: "check" }); await go(`open/p${p.id}`); }); });
  const card = h("article", { className: "card review" + (p.type === "reel" && p.render === "ready" ? "" : " wide") }, media(p),
    h("div", { className: "body" }, h("span", { className: "tag" }, `${named(TYPE[p.type], p.ad)}${p.length ? `, ${mmss(p.length)}` : ""}`), p.due ? h("p", { className: "soft" }, `${p.day_name ? `For ${p.day_name}. ` : ""}${p.ad ? "Start" : "Post"} it on ${dayText(p.due)}.`) : null, p.type === "video" ? h("h2", null, p.title) : null, postChecks(ctx(), p), p.warn.map((w) => h("p", { className: "warn" }, w)), p.ad ? null : h("p", { className: "caption" }, p.caption), p.type === "story" && p.body ? h("p", { className: "soft caption" }, `Stickers\n${p.body}`) : null, working2(p),
      h("div", { className: "row actions" }, h("button", { className: "btn main grow", disabled: p.render !== "ready", onclick: decide("kept", p.ad ? "Kept. Next: run it in Ads Manager." : "Kept. Next: schedule it, or post it.", 0, 60) }, "Keep"),
        h("button", { className: "btn", onclick: isDrawn(p) ? postStep(ctx(), p, "design") : () => { editing = p.id; draw(); scrollTo(0, 0); } }, "Change"))));
  return [card, proof(p), ad];
}
const proof = (p) => claimsCard(ctx(), `/api/posts/${p.id}`, p.claims, !!s.jobs[`post:${p.id}`]?.busy, s.ai && p.status === "check" && !p.answer_id ? (how) => act(async () => { await call(`/api/posts/${p.id}/write`, { how }); await refresh(true); }) : null);
const working2 = (p) => (s.jobs[`post:${p.id}`] ? working1(ctx(), `post:${p.id}`) : null);
function ready(p, main) {
  const thumb = null, dl = p.type === "reel" || p.type === "picture" ? p.files[0] : p.files.at(-1);
  return h("div", { className: thumb ? "item" : "" }, thumb ? h("img", { src: "/media/" + thumb, alt: "" }) : null, h("div", null, h("div", null, h("strong", null, p.title), h("p", { className: "soft small" }, `${named(TYPE[p.type], p.ad)}${p.day_name ? ` for ${p.day_name}` : ""}${p.due ? `. ${p.ad ? "Start" : "Post"} it on ${dayText(p.due)}` : ""}`)),
    p.render !== "ready" ? h("p", { className: "busy small" }, "Making it again") : null, sentLine(p.sent), working2(p),
    s.profile.is_client ? h("p", { className: p.client_state === "approved" ? "ok small" : p.client_state === "change" ? "warn" : "soft small" }, p.client_state === "approved" ? "Client approved" : p.client_state === "change" ? `Client asked: ${p.client_note}` : "Waiting for the client") : null,
    h("div", { className: "row" }, p.type !== "video" && !p.ad && (!p.sent || p.sent.full || p.sent.again) ? h("button", { className: "btn" + (main ? " main" : ""), disabled: p.render !== "ready" || !!s.jobs[`post:${p.id}`]?.busy, onclick: () => schedule(ctx(), `/api/posts/${p.id}/hub`, { date: p.due, time: p.at_time, sent: p.sent }) }, p.sent ? "Send again" : "Schedule and post") : null, dl ? h("a", { className: "btn" + (p.ad && main ? " main" : ""), href: `/media/${dl}?dl`, download: "" }, p.type === "reel" ? "Download video" : p.type === "picture" ? "Download picture" : "Download slides") : null,
      p.type === "video" ? h("button", { className: "btn", onclick: act(async () => { await navigator.clipboard.writeText(p.body); toast("Script copied."); }) }, "Copy script") : null,
      p.ad ? null : h("button", { className: "btn", onclick: act(async () => { await navigator.clipboard.writeText(p.caption); toast("Caption copied."); }) }, "Copy caption")),
    h("div", { className: "row", style: { marginTop: "8px" } }, h("button", { className: "btn", onclick: act(async () => { await post(p.id, { status: "posted" }); toast(p.ad ? "Good. Add what it cost in a few days." : "Marked as posted.", "Undo", () => post(p.id, { status: "kept" })); }) }, p.ad ? "It is running" : "I posted it"),
      h("button", { className: "btn link", onclick: () => { editing = p.id; draw(); scrollTo(0, 0); } }, "Change"))));
}
function editView(p) {
  const title = h("input", { type: "text", value: p.title, maxLength: 120 }), caption = h("textarea", { value: p.caption, rows: p.type === "text" ? 14 : 7, maxLength: p.type === "text" || p.type === "video" ? 5000 : 2200 }), words = h("textarea", { value: p.body, rows: 16, maxLength: 20000 }), how = h("input", { type: "text", maxLength: 1000, placeholder: "Example: make the first line sharper" });
  const lines = p.lines.map((l) => ({ ...l }));
  const rows = lines.map((l, i) => {
    const input = h("input", { type: "text", value: l.text, ariaLabel: `Line ${i + 1}`, oninput: () => { l.text = input.value; } });
    const b = h("button", { className: "btn", type: "button", onclick: () => { l.off = !l.off; paint(); } });
    const row = h("div", { className: "editline" }, input, b);
    const paint = () => { row.classList.toggle("off", !!l.off); b.textContent = l.off ? "Put back" : "Cut"; };
    paint(); return row;
  });
  const photos = { ...p.photos };
  const slides = p.slides.map((t, i) => h("textarea", { value: t, rows: 2, maxLength: 400, ariaLabel: `Slide ${i + 1}` }));
  const photoRow = (i) => {
    const row = h("div", { className: "row" });
    const paint = () => row.replaceChildren(...(photos[i] ? [h("img", { className: "pic", src: thumbUrl(s.profile.id, photos[i]), alt: "" }), h("button", { className: "btn link", type: "button", onclick: () => { delete photos[i]; paint(); } }, "Remove photo")] : [h("button", { className: "btn", type: "button", onclick: act(async () => { const f = await pickFile(ctx(), "photo"); if (f) { photos[i] = f; paint(); } }) }, "Add your photo")]));
    paint(); return row;
  };
  return [h("h2", { className: "open-title" }, "Change this post"), p.client_note ? h("p", { className: "warn" }, `Client asked: ${p.client_note}`) : null,
    h("section", { className: "card" },
      s.ai && p.topic && p.status === "check" ? h("div", { className: "field" }, h("label", { className: "field" }, h("span", null, "Ask for a change"), how), h("div", { className: "row" }, h("button", { className: "btn", onclick: act(async () => { if (!how.value.trim()) return how.focus(); await call(`/api/posts/${p.id}/write`, { how: how.value }); editing = null; await refresh(true); }) }, "Change it"))) : null,
      p.type === "reel" || p.type === "video" ? h("label", { className: "field" }, h("span", null, p.type === "video" ? "Title" : "Words at the start of the video"), title) : null,
      p.ad ? null : h("label", { className: "field" }, h("span", null, p.type === "text" ? "The post" : p.type === "video" ? "Description" : "Caption"), caption),
      p.type === "video" || p.type === "story" ? h("label", { className: "field" }, h("span", null, p.type === "video" ? "Script" : "Stickers"), words) : null,
      rows.length ? h("div", { className: "field" }, h("span", null, "What is said"), h("p", { className: "soft small" }, "Fix a wrong word, or press Cut to take that part out of the video."), rows) : null,
      slides.length ? h("div", { className: "field" }, h("span", null, "Slides"), h("p", { className: "soft small" }, "Empty a slide to remove it."), slides.map((x, i) => h("div", { className: "field" }, x, photoRow(i)))) : null,
      h("div", { className: "row" }, h("button", { className: "btn main grow", onclick: act(async () => { await call(`/api/posts/${p.id}`, { ...(p.type === "reel" ? { title: title.value, lines } : p.type === "text" ? {} : p.type === "video" ? { title: title.value, body: words.value } : { ...(p.type === "story" ? { body: words.value } : {}), slides: slides.map((x) => x.value), photos, title: slides[0].value }), ...(p.ad ? {} : { caption: caption.value }) }); editing = null; await refresh(true); toast("Saved."); }) }, "Save changes"), h("button", { className: "btn", onclick: () => { editing = null; draw(); } }, "Cancel")))];
}

// ---------- Results ----------
function resultsView() {
  const w = s.weeks, now = w.at(-1).count, goal = s.profile.weekly, max = Math.max(goal, ...w.map((x) => x.count)), posted = s.posts.filter((x) => x.status === "posted").sort((a, b) => (b.posted_at > a.posted_at ? 1 : b.posted_at < a.posted_at ? -1 : b.id - a.id));
  const withViews = posted.filter((x) => x.views != null).length, live = s.reels.some((r) => r.stage === "posted");
  if (!posted.length && !live && !w.some((x) => x.count)) return [h("section", { className: "card empty" }, h("span", { className: "glyph" }, icon("results")), h("h2", null, "Nothing posted yet"), h("p", { className: "soft" }, "Post something and press I posted it. A few days later add the views, and this page shows what to make more of."), h("div", { className: "row" }, h("button", { className: "btn main", onclick: () => go("publish") }, "See what is ready")))];
  const [week, more, forms, list] = [
    h("section", { className: "card" }, h("p", { className: "soft" }, "Posted this week"), h("p", null, h("span", { className: "big" }, now), h("span", { className: "soft" }, ` of ${goal}`), now >= goal ? h("span", { className: "ok" }, "  Goal reached") : null), goalBar(now, goal), pages(s).length ? h("p", { className: "soft small" }, `Reels live: ${pages(s).map((p) => `${p.name} ${p.posted}/${p.all}`).join(", ")}`) : null,
      h("div", { className: "weeks", role: "img", ariaLabel: "Posts in each of the last 8 weeks: " + w.map((x) => x.count).join(", ") }, w.map((x, i) => h("div", { className: i === 7 ? "now" : "" }, h("span", null, x.count), h("i", { style: { height: `${(x.count / max) * 72}px` } })))), h("p", { className: "soft small" }, "Last 8 weeks. This week is on the right.")),
    h("section", { className: "card" }, h("h2", null, "What to do more of"), s.themes.length ? [s.themes.slice(0, 3).map((t) => h("p", null, h("strong", null, THEME[t.theme] ?? t.theme), ` get ${t.times.toFixed(1)}x your usual views (${t.count} ${t.count === 1 ? "post" : "posts"}).`)), h("p", { className: "soft" }, "Your next questions will ask more about these. Small numbers can change quickly.")]
      : h("p", { className: "soft" }, withViews < 4 ? `Add views for ${4 - withViews} more ${4 - withViews === 1 ? "post" : "posts"} and this will show which questions work best for you.` : "No kind of question stands out yet.")),
    s.results.skills.length ? h("section", { className: "card" }, h("h2", null, "Formats that work for you"), s.results.skills.map((t) => h("p", null, h("strong", null, t.name), ` gets ${t.times.toFixed(1)}x your usual views (${t.count} ${t.count === 1 ? "Reel" : "Reels"}).`)), h("p", { className: "soft small" }, "New scripts use this. Small numbers can change quickly.")) : s.reels.length ? h("section", { className: "card" }, h("h2", null, "Formats that work for you"), h("p", { className: "soft" }, `Add views to ${4 - s.results.count} more posted ${4 - s.results.count === 1 ? "Reel" : "Reels"} to see this.`)) : null,
    h("section", { className: "card" }, h("h2", null, "Posted"), posted.length ? posted.flatMap((p, i) => [i ? h("hr") : null, resultRow(p)]) : h("p", { className: "soft" }, "Posts you mark as posted will show here.")),
  ];
  return [h("div", { className: "home" }, h("div", null, week, list), h("div", null, more, forms))];
}
const THEME = { day: "Festivals and special days", mistake: "Mistakes", faq: "Common questions", myth: "Myths", story: "Customer stories", howto: "How-to tips", opinion: "Your opinions", price: "Prices", behind: "Behind the scenes", choose: "How to choose", sign: "Warning signs", lesson: "Lessons", list: "Lists", start: "Starting out" };
function resultRow(p) {
  const f = {}, field = (k, t) => h("label", { className: "field" }, h("span", null, t), f[k] = h("input", { type: "text", inputMode: "numeric", value: p[k] ?? "", onchange: async () => { try { await call(`/api/posts/${p.id}`, { [k]: f[k].value.replace(/[,\s]/g, "") }); toast("Saved."); await refresh(); } catch (e) { toast(e.message); } } }));
  const pic = p.type === "reel" ? p.files[1] : p.files[0];
  return h("div", { className: pic ? "item" : "" }, pic ? h("img", { src: "/media/" + pic, alt: "" }) : null, h("div", null, h("strong", null, p.title), h("p", { className: "soft small" }, `${p.ad ? "Running since" : "Posted"} ${new Date(p.posted_at + "T00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`), h("div", { className: "nums" }, p.ad ? [field("views", "Times shown"), spendField(ctx(), "posts", p)] : [field("views", "Views"), field("saves", "Saves")], field("leads", "Enquiries")), costText(p) ? h("p", null, h("strong", null, costText(p))) : null));
}

// ---------- Profiles and settings ----------
function openDialog(...kids) {
  const still = !!dlg?.open; dlg?.remove(); // another part of an open window does not fade in again
  const me = dlg = h("dialog", { className: still ? "still" : "", onclose: () => me.remove(), onclick: (e) => e.target === me && me.close() }, h("div", null, ...kids));
  me.tabIndex = -1; document.body.append(dlg); dlg.showModal();
  if (document.activeElement?.tagName === "BUTTON") me.focus(); // no ring around Close before a key is used
}
const closer = () => h("button", { className: "btn", onclick: () => dlg.close() }, "Close");
function chooseProfile() {
  openDialog(h("h2", null, "Profiles"), s.profiles.map((p) => h("button", { className: "pick", ariaCurrent: String(p.id === s.profile.id), onclick: act(async () => { localStorage.profile = p.id; dlg.close(); editing = null; await refresh(true); }) }, dot(p), h("span", null, p.name))),
    h("div", { className: "row" }, h("button", { className: "btn main", onclick: act(async () => { dlg.close(); startBrand(); await refresh(true); }) }, "Add a profile"), h("button", { className: "btn", onclick: () => openDialog(h("h2", null, `Edit ${s.profile.name}`), profileForm(s.profile, saved)) }, `Edit ${s.profile.name}`), s.profiles.length > 1 ? h("button", { className: "btn link", onclick: act(async () => { const x = { kind: "profile", id: s.profile.id, title: s.profile.name }; dlg.close(); await putAway(ctx(), [x]); }) }, `Archive ${s.profile.name}`) : null));
}
const saved = async (id) => { localStorage.profile = id; dlg?.close(); await refresh(true); toast("Saved."); if (!s.brand.ready) go("brand"); };
function profileForm(p, done) {
  const v = { name: "", kind: "service", language: "hinglish", goal: "leads", weekly: 3, is_client: 0, ...p };
  const text = (k, label) => h("label", { className: "field" }, h("span", null, label), h("input", { type: "text", value: v[k], oninput: (e) => { v[k] = e.target.value; } }));
  const choice = (k, label, opts) => h("fieldset", { className: "field" }, h("legend", null, label), h("div", { className: "seg" }, opts.map(([x, t]) => h("label", null, h("input", { type: "radio", name: "f-" + k, checked: v[k] === x, onchange: () => { v[k] = x; } }), h("span", null, t)))));
  const err = h("p", { className: "err", role: "alert" });
  return h("form", { style: { display: "grid", gap: "18px" }, onsubmit: async (e) => { e.preventDefault(); const b = e.submitter; b.disabled = true; err.textContent = ""; try { await done((await call("/api/profiles" + (p ? "/" + p.id : ""), v)).id); } catch (x) { err.textContent = x.message; } finally { b.disabled = false; } } },
    text("name", "Name"), choice("kind", "What are they?", [["service", "Service business"], ["shop", "Shop or brand"], ["creator", "Creator"]]), choice("language", "Language they speak", [["hinglish", "Hinglish"], ["hindi", "Hindi"], ["english", "English"]]), choice("goal", "What should posts bring?", [["leads", "Enquiries"], ["sales", "Sales"], ["reach", "New people"]]),
    h("label", { className: "field" }, h("span", null, "Posts a week"), h("input", { type: "number", min: 1, max: 21, value: v.weekly, oninput: (e) => { v.weekly = e.target.value; } })),
    h("label", { className: "row" }, h("input", { type: "checkbox", checked: !!v.is_client, onchange: (e) => { v.is_client = e.target.checked; }, style: { width: "22px", height: "22px" } }), h("span", { className: "grow" }, "This is a client who answers or approves on their phone")),
    err, h("button", { className: "btn main" }, "Save profile"));
}
function claudeCard(c, redo) {
  const key = h("input", { type: "password", autocomplete: "off", spellcheck: false, placeholder: "sk-ant-...", ariaLabel: "API key" });
  const save = h("button", { className: "btn main" }, "Save and turn on"), bad = h("p", { className: "err", role: "alert", hidden: true });
  const say = (t) => { bad.textContent = t; bad.hidden = !t; };
  const form = h("form", { className: "field", onsubmit: act(async (e) => {
    e.preventDefault(); if (!key.value.trim()) { say("Paste your key in the box first."); return key.focus(); }
    say(""); save.textContent = "Checking the key"; save.disabled = true;
    try { await call("/api/settings/key", { key: key.value.trim() }); } catch (x) { return say(`Not saved. ${x.message}`); } finally { save.textContent = "Save and turn on"; save.disabled = false; }
    key.value = ""; toast("The key works. Claude is on."); await refresh(); await redo();
  }) }, h("label", { className: "field" }, h("span", null, c.key ? "New API key" : "Your API key"), key), bad, h("div", { className: "row" }, save, h("a", { className: "btn link", href: "https://platform.claude.com/settings/keys", target: "_blank", rel: "noreferrer" }, "Get a key")),
    h("p", { className: "soft small" }, "Kept in a private file on this Mac. Checking it is free."));
  return h("section", { className: "card" }, h("h2", null, "Claude"),
    h("p", null, c.ai ? h("span", { className: "ok" }, "On. ") : "Off. ", c.ai ? "It writes from everything the app has learned." : "Scripts start as outlines for you to fill in."),
    c.key ? [h("p", { className: "soft" }, `API key ending in ${c.key}`), h("div", { className: "row" }, h("button", { className: "btn", onclick: act(async () => { await call("/api/settings/ai", { on: !c.ai }); await refresh(); await redo(); }) }, c.ai ? "Turn off" : "Turn on"),
      h("button", { className: "btn link", onclick: act(async () => { if (!confirm("Remove the API key from this Mac? Claude is turned off.")) return; await call("/api/settings/key", { remove: true }); await refresh(); await redo(); }) }, "Remove key")), h("details", null, h("summary", null, "Use another key"), form)]
      : c.ai ? [h("div", { className: "row" }, h("button", { className: "btn", onclick: act(async () => { await call("/api/settings/ai", { on: false }); await refresh(); await redo(); }) }, "Turn off")), form] : form,
    h("details", null, h("summary", null, "What is sent to Claude"), h("p", { className: "soft" }, "Your words, including what is said in your clips, the Brand page, the playbook, and frames of the references you study. Never your own photos or videos. Each use is charged to your Claude Console account, which keeps what is sent for 30 days.")));
}
function modelCard(c, redo) {
  const m = c.models; if (!m) return null;
  const to = (b) => act(async (e) => { const x = e.currentTarget; if (x?.tagName === "BUTTON") x.disabled = true; try { await call("/api/settings/models", b); } finally { if (x) x.disabled = false; } await refresh(); await redo(); });
  const name = (id) => m.list.find((x) => x.id === id)?.name.replace("Claude ", "") ?? id, all = m.jobs.filter((j) => j.pick).every((j) => j.now === j.pick);
  return h("section", { className: "card" }, h("h2", null, "Claude models"),
    m.tips.length ? h("div", { className: "tip" }, h("b", null, "Suggested"), m.tips.map((t) => h("p", null, t.text)), h("div", { className: "row" }, h("button", { className: "btn", onclick: to({ tips: true }) }, m.tips.length > 1 ? "Use these" : "Use it"), h("button", { className: "btn link", onclick: to({ no: true }) }, "Not now"))) : null,
    m.jobs.map((j) => h("label", { className: "field" }, h("span", null, j.name), h("select", { onchange: (e) => to({ job: j.id, id: e.target.value })(e) }, m.list.map((x) => h("option", { value: x.id, selected: x.id === j.now }, `${name(x.id)}${j.each[x.id] == null ? "" : j.each[x.id] < 0.01 ? ", under $0.01" : `, $${j.each[x.id].toFixed(2)}`}${x.id === j.pick ? " ★" : ""}`))))),
    h("div", { className: "row" }, all ? h("span", { className: "ok grow" }, "Best value is on.") : m.tips.length ? null : h("button", { className: "btn", onclick: to({ value: true }) }, "Use best value for all"), h("button", { className: "btn link", onclick: to({ check: true }) }, "Check for new models")),
    h("p", { className: "soft small" }, `★ is the best value in our test. Prices are about what one use costs, at Claude's list prices. ${m.at ? `Models and prices last checked ${new Date(m.at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}, and again every day the app is open.` : "Models and prices are checked every day the app is open."} Nothing changes unless you choose it.`));
}
const VOICE = {
  google: ["https://aistudio.google.com/apikey", "On the free plan Google may read and learn from the words you send, so leave out private client details."],
  sarvam: ["https://dashboard.sarvam.ai", "Sarvam may learn from the words you send unless you turn that off in your Sarvam account. With Claude on, Hinglish is changed to Hindi letters first, because Sarvam reads it better. Captions stay as you wrote them."],
  eleven: ["https://elevenlabs.io/app/settings/api-keys", "The key needs Text to Speech and Voices. ElevenLabs charges your plan for each voice."],
};
function voiceCard(c, redo) {
  const body = h("div", { className: "field" }), list = c.voice.list;
  const api = h("select", { onchange: act(async () => { show(); await call("/api/settings/key", { voice: true, api: api.value, use: true }); await refresh(); }) }, list.map((x) => h("option", { value: x.id, selected: x.id === c.voice.use }, x.key ? `${x.name} (ready)` : x.name)));
  const show = () => {
    const x = list.find((y) => y.id === api.value), key = h("input", { type: "password", autocomplete: "off", spellcheck: false }), bad = h("p", { className: "err", role: "alert", hidden: true }), save = h("button", { className: "btn" }, "Save key");
    const say = (t) => { bad.textContent = t; bad.hidden = !t; };
    const form = h("form", { className: "field", onsubmit: act(async (e) => {
      e.preventDefault(); if (!key.value.trim()) { say("Paste your key in the box first."); return key.focus(); }
      say(""); save.disabled = true; save.textContent = "Checking the key";
      try { await call("/api/settings/key", { voice: true, api: x.id, key: key.value.trim() }); } catch (err) { return say(`Not saved. ${err.message}`); } finally { save.disabled = false; save.textContent = "Save key"; }
      key.value = ""; toast(`The key works. ${x.name} is ready.`); await refresh(); await redo();
    }) }, h("label", { className: "field" }, h("span", null, `Your ${x.name} key`), key), bad, h("div", { className: "row" }, save, h("a", { className: "btn link", href: VOICE[x.id][0], target: "_blank", rel: "noreferrer" }, "Get a key")));
    body.replaceChildren(h("p", null, x.key ? h("span", { className: "ok" }, "Ready. ") : "", NOTE[x.id]), ...(x.key ? [h("div", { className: "row" }, h("span", { className: "soft grow" }, `Key ending in ${x.key}`), h("button", { className: "btn link", onclick: act(async () => { if (!confirm(`Remove the ${x.name} key from this Mac?`)) return; await call("/api/settings/key", { voice: true, api: x.id, remove: true }); await refresh(); await redo(); }) }, "Remove key")), h("details", null, h("summary", null, "Use another key"), form)] : [form]), h("p", { className: "soft small" }, VOICE[x.id][1]));
  };
  show();
  return h("section", { className: "card" }, h("h2", null, "AI voice"), h("label", { className: "field" }, h("span", null, "Voice service"), api), body);
}
function usageCard(u) {
  const when = (d) => new Date(d.replace(" ", "T")).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  if (!u.last.length) return h("section", { className: "card" }, h("h2", null, "Usage"), h("p", { className: "soft" }, "Nothing used yet. Every use will be listed here with its cost."));
  return h("section", { className: "card" }, h("h2", null, "Usage this month"), h("p", null, h("span", { className: "big" }, usd(u.month.usd)), h("span", { className: "soft" }, ` for ${uses(u.month.n)}`)),
    u.work.map((x) => useLine(WORK[x.purpose] ?? x.purpose, x)),
    u.videos.length ? h("details", { open: true }, h("summary", null, "By video"), u.videos.map((x) => useLine(x.hook || x.topic, x, u.profiles.length > 1 ? `${x.name}, ${uses(x.n)}` : null))) : null,
    u.profiles.length > 1 ? h("details", null, h("summary", null, "By profile"), u.profiles.map((x) => useLine(x.name, x))) : null,
    h("details", null, h("summary", null, u.last.length === 50 ? "Last 50 uses" : "Every use"), u.last.map((x) => useLine(WORK[x.purpose] ?? x.purpose, x, `${x.name}, ${when(x.at)}, ${(x.input + x.output).toLocaleString("en-IN")} ${x.purpose === "voice" ? "letters" : "tokens"}`))),
    u.months.length > 1 ? h("details", null, h("summary", null, "By month"), u.months.map((x) => useLine(new Date(x.month + "-15").toLocaleDateString("en-IN", { month: "long", year: "numeric" }), x))) : null,
    h("p", { className: "soft small" }, "Worked out from list prices. The exact bill is in your Claude Console."));
}
// The Mac app updates itself. In a browser there is nothing to ask, so nothing is shown.
const macApp = (what) => window.webkit?.messageHandlers?.updates?.postMessage(what);
function updateCard(u, redo) {
  const send = (what) => act(async () => { upd = await macApp(what); await redo(); });
  const now = u.ready ? `Version ${u.ready} is ready. It starts when you restart the app.` : u.out ? `Version ${u.out} is out.` : u.problem ? `Could not look for a new version. ${u.problem}` : u.checked ? "You have the newest version." : "Not looked for a new version yet.";
  return h("section", { className: "card" }, h("h2", null, `Version ${u.version}`), h("p", { className: "soft" }, now),
    h("div", { className: "row" }, u.ready || u.out ? h("button", { className: "btn main", onclick: send("go") }, u.ready ? "Restart now" : "Get it") : h("button", { className: "btn", onclick: act(async (e) => { const b = e.currentTarget; b.disabled = true; b.textContent = "Looking..."; upd = await macApp("check"); await redo(); }) }, "Look for updates")),
    h("p", { className: "soft small" }, u.byItself ? "New versions are fetched by themselves and start the next time you open the app. Your work is not touched." : "Updates are off. You only get a new version when you look for one."),
    h("div", { className: "row" }, h("button", { className: "btn link", onclick: send(u.byItself ? "off" : "on") }, u.byItself ? "Turn automatic updates off" : "Turn automatic updates on")));
}
let upd = null;
let conf = null; // what is set, read again each time Settings opens or something in it changes
async function loadSettings() { conf = await call("/api/settings"); upd = (await macApp("state")) ?? null; }
const settings = async (part) => { dlg?.close(); await go(typeof part === "string" ? `settings/${part}` : "settings"); };
const seg = (name, on, opts, pick) => h("div", { className: "seg" }, opts.map(([k, t]) => h("label", null, h("input", { type: "radio", name, checked: on === k, onchange: () => pick(k) }), h("span", null, t))));
function settingsView() {
  const c = conf; if (!c) return [h("h1", null, "Settings")];
  const redo = act(async () => { await loadSettings(); if (tab === "settings") draw(); }), has = (x) => c.locales.installed.includes(x), voice = c.voice.list.find((x) => x.id === c.voice.use), langs = ["en_IN", "hi_IN", "mul_IN"].filter(has).length;
  const speech = (id, name) => h("div", { className: "row off" }, h("span", { className: "grow" }, name), has(id) ? h("span", { className: "ok" }, "Ready") : c.locales.supported.includes(id) ? h("button", { className: "btn", onclick: act(async (e) => { e.currentTarget.textContent = "Getting it from Apple..."; try { await call("/api/settings/speech", { locale: id }); } finally { await redo(); } }) }, "Add") : h("span", { className: "soft" }, "Not on this Mac"));
  const parts = [["claude", "Claude", "ai", c.ai ? "On" : "Off", c.ai ? "good" : ""], ["voice", "AI voice", "voice", voice?.key ? voice.name : "No key yet", voice?.key ? "good" : ""], ["cost", "Cost", "cost", c.usage.last.length ? `${usd(c.usage.month.usd)} this month` : "Nothing used yet"], ["posting", "Marketing Hub", "publish", s.hub.on ? (s.hub.look ? "Connect again" : "Connected") : "Not connected", s.hub.on ? (s.hub.look ? "todo" : "good") : ""],
    ["captions", "Captions", "captions", `${langs} of 3 languages`], ["phones", "Phone links", "phones", c.share ? "On" : "Off", c.share ? "good" : ""], ["backup", "Backup", "folder", s.backup.folder ? (s.backup.late || s.backup.error ? "Needs you" : "On") : "Off", s.backup.folder && !s.backup.late && !s.backup.error ? "good" : "todo"], ["look", "Appearance", "sun", isDark() ? "Dark" : "Light"], ...(upd ? [["app", "App", "app", upd.ready || upd.out ? "New version" : `Version ${upd.version}`, upd.ready || upd.out ? "todo" : ""]] : [])];
  const at = parts.some(([k]) => k === route[1]) ? route[1] : "claude";
  const show = { claude: () => [claudeCard(c, redo), modelCard(c, redo)], voice: () => [voiceCard(c, redo)], cost: () => [usageCard(c.usage)], backup: () => [backupCard(s, async () => { await refresh(); draw(); })], app: () => [updateCard(upd, redo)], posting: () => [hubCard(ctx(), () => {})],
    captions: () => [h("section", { className: "card" }, h("h2", null, "Captions"), h("p", { className: "soft" }, "Speech is turned into words on this Mac, free. Adding a language gets it from Apple."), h("div", null, speech("en_IN", "English (India)"), speech("hi_IN", "Hindi"), speech("mul_IN", "Hinglish (mixed Indian languages)")))],
    phones: () => [h("section", { className: "card" }, h("h2", null, "Phone links"), h("p", { className: "soft" }, "Lets phones on the same Wi-Fi open a profile's private link to answer and approve. Anyone who has a link can use it. Use only on Wi-Fi you trust."),
      h("div", { className: "row" }, h("button", { className: "btn", onclick: act(async () => { await call("/api/settings/share", { on: !c.share }); await refresh(); await redo(); }) }, c.share ? "Turn off" : "Turn on"), c.share && s.profile ? h("button", { className: "btn link", onclick: act(async () => { await call(`/api/profiles/${s.profile.id}/newlink`, {}); await refresh(); toast(`${s.profile.name} has a new link. The old one stopped working.`); }) }, `New link for ${s.profile.name}`) : null))],
    look: () => [h("section", { className: "card" }, h("h2", null, "Appearance"), h("p", { className: "soft" }, "Only the app changes. Your videos and posts keep the colours of the brand."), seg("theme", isDark() ? "dark" : "light", [["light", "Light"], ["dark", "Dark"]], () => turn()))] };
  return [h("h1", null, "Settings"), split("Settings", parts, at, (k) => void act(() => go(`settings/${k}`))(), ...show[at]())];
}

addEventListener("beforeunload", (e) => { if (rec?.busy()) e.preventDefault(); });
addEventListener("hashchange", () => { if (s?.profile && read().join("/") !== route.join("/")) void go(read().join("/")); });
const first = () => refresh(true).catch((e) => app.replaceChildren(h("main", null, h("h1", null, "Content Desk is not running"), h("p", null, e.message), h("button", { className: "btn main", onclick: first }, "Try again"))));
await first(); if (s?.profile) { setPart(partFor(s, route) ?? "script"); await go(route.join("/")); }
// In the Mac app work that is being made is followed behind other windows too, so a notice can say that it is ready.
let awake = false;
const inWork = () => Object.values(s?.jobs ?? {}).some((j) => j.busy);
setInterval(() => { if (s && (!document.hidden || (inMac && inWork()))) refresh().then(() => { if (awake !== inWork()) { awake = inWork(); mac("busy", { on: awake }); } }).catch(() => {}); }, 2500);
// The menu of the Mac app
addEventListener("desk", ({ detail: { what, to } }) => {
  if (what === "theme") return turn();
  if (!s?.profile || starting(s) || rec?.busy()) return;
  if (what === "settings") return void act(settings)();
  dlg?.close(); if (what === "new") newItem(ctx()); else if (what === "go") void go(to);
});
