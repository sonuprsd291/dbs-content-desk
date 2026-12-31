// The way through the app: five places, and one Content page where everything moves from Write to Post. The same for all kinds of content.
import { backupHome } from "./checks.js";
import { named } from "./ads.js";
import { kindTag, act, call, h, icon, plain, tabline, toast, working } from "./common.js";
import { isDrawn, toStep } from "./posts.js";
import { awayRow, erase, hideIdea, putAway } from "./archive.js";
import { TYPE, fill, newItem, planForm } from "./calendar.js";
import { canEdit, day, editor, filmView, guide, hooksView, ideaRow, nameOf, next, plus, stateOf, today, total } from "./reels.js";

export const MENU = [["today", "Home"], ["ideas", "Ideas"], ["content", "Content"], ["plan", "Calendar"], ["results", "Results"]];
export const SETUP = [["learn", "Learn"], ["brand", "Brand"], ["settings", "Settings"]];
/** On the phone these four are always there; the rest is one tap further, under More. */
export const BAR = ["today", "ideas", "content", "plan"];
/** The stages of the Content page, in the order the work goes. */
const STAGES = [["write", "Write"], ["shots", "Film"], ["edit", "Edit"], ["check", "Check"], ["publish", "Post"], ["archive", "Archive"]];
const LISTS = Object.fromEntries(STAGES.slice(0, 5));
const PAGES = new Set(["today", "plan", "ideas", "learn", "book", "results", "brand", "settings", ...STAGES.map(([k]) => k)]);
/** Which place in the menu a page belongs to. */
export const sectionOf = (tab) => (tab === "archive" || isList(tab) ? "content" : tab === "book" ? "learn" : tab);
export const isList = (tab) => Object.hasOwn(LISTS, tab);
export const isKey = (x) => /^[rp]\d+$/.test(x ?? "");
export const wide = () => matchMedia("(min-width: 900px)").matches;

// ---------- one list for everything ----------
/** The page where the next step happens. */
/** A shot plan costs credit, so it is offered only when the script is approved and the person chose to film. When their clips are in the folder, it goes on to Edit. */
const toFilm = (r) => r.stage === "approved" && r.way === "film" && !canEdit(r);
const reelStage = (r) => (["idea", "scripted"].includes(r.stage) || (r.stage === "approved" && !r.way) ? "write" : r.stage === "approved" ? (toFilm(r) ? "shots" : "edit") : r.stage === "shot" ? "edit" : "publish");
const postStage = (p) => (p.status === "check" ? ({ words: "write", design: "edit" })[p.step] ?? "check" : p.status === "plan" ? "write" : "publish");
const reelState = (r, page) => {
  const left = r.shots - r.done, t = total(r.viral);
  if (r.found?.copying || canEdit(r)) return [stateOf(r), r.found.copying ? "ok" : "todo"];
  if (page === "shots") return !r.shots ? ["No shot plan", "todo"] : !left ? ["All shots filmed", "ok"] : r.done ? [`${left} of ${r.shots} shots left`, "ok"] : [`${r.shots} shots planned`, "ok"];
  if (r.stage === "posted") return [r.views == null ? (r.ad ? "Add the results" : "Add the views") : r.ad ? "Running" : "Posted", r.views == null ? "todo" : "ok"];
  if (page === "publish") return r.sent ? ["In Marketing Hub", "ok"] : r.stale ? ["Make the video again", "todo"] : ["Video ready", "ok"];
  if (page === "edit") return r.stage === "approved" ? ["Needs the voice", "todo"] : !r.clips ? [stateOf(r), "todo"] : r.way === "voice" ? ["Listen to the voice", "todo"] : ["Needs the video", "todo"];
  return !r.script ? ["Idea", ""] : r.blank ? ["Has blanks to fill", "todo"] : r.stage === "approved" ? ["AI or shoot?", "todo"] : t && !r.viral.stale ? [`Score ${t.score} of ${t.max}`, t.score / t.max >= 0.8 ? "ok" : "todo"] : [nameOf(r), "ok"];
};
const postState = (p) => (p.status === "plan" ? ["Planned", ""] : p.status === "check" && p.step === "words" ? (/\[add\b/i.test(JSON.stringify([p.slides, p.caption, p.body, p.design])) ? ["Has blanks to fill", "todo"] : ["Read the words", "todo"]) : p.render === "failed" ? ["Could not be made", "bad"] : p.render !== "ready" ? ["Being made", ""] : p.step === "design" ? ["Look at the design", "todo"] : p.status === "check" ? (p.warn.length ? ["Look closely", "todo"] : ["Check it", "ok"]) : p.status === "posted" ? [p.ad ? "Running" : "Posted", "ok"] : p.sent ? ["In Marketing Hub", "ok"] : p.client_state === "change" ? ["Client asked for a change", "todo"] : ["Ready", "ok"]);
export function things(s) {
  return [
    ...s.reels.map((r) => ({ key: `r${r.id}`, type: "reel", ad: r.ad, title: plain(r.topic), date: r.stage === "posted" ? "" : r.date, spare: !!r.buffer && r.stage !== "posted", page: r.page, stage: reelStage(r), done: r.stage === "posted", raw: r, state: (at) => reelState(r, at), job: `reel:${r.id}`,
      on: (at) => (at === "shots" ? r.script && r.way !== "voice" && !canEdit(r) && ["scripted", "approved"].includes(r.stage) && (r.shots || toFilm(r)) : at === reelStage(r) && !(r.stage === "posted" && r.views != null)) })),
    ...s.posts.map((p) => ({ key: `p${p.id}`, type: p.type, ad: p.ad, title: plain(p.title), date: p.status === "posted" ? "" : p.due, spare: false, stage: postStage(p), done: p.status === "posted", raw: p, state: () => postState(p), job: `post:${p.id}`, on: (at) => at === postStage(p) && p.status !== "posted" })),
  ];
}
const listOf = (s, at) => things(s).filter((x) => x.on(at)).sort((a, b) => a.spare - b.spare || a.done - b.done || (a.date || "9").localeCompare(b.date || "9") || a.key.localeCompare(b.key, "en", { numeric: true }));
/** The numbers in the menu. */
export function counts(s) {
  const now = today(), n = Object.fromEntries(Object.keys(LISTS).map((k) => [k, listOf(s, k).filter((x) => !x.spare).length]));
  return { ...n, today: things(s).filter((x) => !x.done && !x.spare && x.date && x.date <= now).length, ideas: s.ideas.length + s.thoughts.length, content: things(s).filter((x) => !x.done && !x.spare).length };
}

/** How far each page of the profile is, when there is more than one. */
export function pages(s) {
  const all = [...new Set(s.reels.map((r) => r.page).filter(Boolean))].sort();
  return all.length < 2 ? [] : all.map((p) => { const a = s.reels.filter((r) => r.page === p); return { name: p[0].toUpperCase() + p.slice(1), posted: a.filter((r) => r.stage === "posted").length, all: a.length }; });
}

// ---------- where a link leads ----------
/** Turns any address, old ones too, into [page, item]. On a wide screen the first item opens by itself. */
export function land(s, r) {
  const [a, b] = r;
  if (a === "content") return land(s, [Object.keys(LISTS).find((k) => listOf(s, k).length) ?? "write"]);
  if (a === "answer") return ["ideas", "questions"];
  if (a === "learn" && ["playbook", "style", "results"].includes(b)) return b === "results" ? ["results"] : b === "style" ? ["book", "style"] : ["book"];
  if (a === "reels" && b === "hooks") return ["ideas", "hooks"]; if (a === "reels" && b === "film") return ["shots", "together"];
  const key = a === "reels" && /^\d+$/.test(b ?? "") ? `r${b}` : a === "open" ? b : null;
  if (key) { const x = things(s).find((y) => y.key === key); return x ? [x.stage, key] : ["write"]; }
  if (!PAGES.has(a)) return a === "reels" ? land(s, ["write"]) : ["today"];
  if (isList(a) && b !== "together" && !things(s).some((x) => x.key === b)) { const first = wide() && listOf(s, a)[0]; return first ? [a, first.key] : [a]; }
  return r;
}
/** When a step is done, the open item goes on to its next page. After the last one the next item opens instead. */
export function follow(before, after, r) {
  if (!isList(r[0]) || !isKey(r[1])) return r;
  const a = things(before).find((x) => x.key === r[1]), b = things(after).find((x) => x.key === r[1]);
  if (!b) return land(after, [r[0]]);
  if (!a || a.stage !== r[0]) return r;
  if (b.key[0] === "p" && b.done && !a.done) return land(after, [r[0]]);
  return b.stage !== a.stage ? [b.stage, r[1]] : r;
}
/** Which part of a Reel belongs to a page. */
export function partFor(s, [at, key]) {
  const r = key?.[0] === "r" && s.reels.find((x) => `r${x.id}` === key); if (!r) return null;
  return at === "shots" ? "shots" : at === "edit" ? (r.stage === "approved" && r.way === "voice" ? "voice" : "edit") : at === "publish" ? (r.stage === "posted" ? "results" : "post") : "script";
}

// ---------- list beside the open item ----------
/** A small upright picture: the real cover when there is one, else what kind it is. */
export function thumb(x) {
  const r = x.raw, src = x.key[0] === "r" ? (r.made ? `/cut/${r.id}/cover?${r.made}` : "") : r.render === "ready" ? (r.files.find((f) => /\.(png|jpg)$/.test(f)) ?? "") : "";
  return h("span", { className: "thumb" }, icon(x.type), src ? h("img", { src: x.key[0] === "r" ? src : "/media/" + src, alt: "", loading: "lazy", onerror: (e) => e.currentTarget.remove() }) : null);
}
/** What state it is in, and when it goes out. */
const status = (c, x, at) => { const [text, tone] = x.state(at), late = x.date && x.date < today() && !x.done; return h("span", { className: "st" }, h("span", { className: tone }, h("i"), c.s.jobs[x.job]?.busy ? "Working on it" : text), x.done ? null : x.spare ? ", spare" : x.date ? [", ", h("span", { className: late ? "late" : "" }, `${day(x.date)}${late ? ", late" : ""}`)] : null); };
/** The rows that are ticked, while several are being chosen. */
let chosen = null, chosenAt = "";
const asThing = (x) => ({ kind: x.key[0] === "r" ? "reel" : "post", id: x.raw.id, title: x.title, sent: x.raw.sent });
function chooseBar(c, list) {
  const at = c.route[0], stop = () => { chosen = null; }, on = chosen && list.filter((x) => chosen.has(x.key));
  if (!on) return list.length > 1 ? h("div", { className: "row choose" }, h("span", { className: "soft small grow" }, `${list.length} here`), h("button", { className: "btn link", onclick: () => { chosen = new Set(); chosenAt = at; c.draw(); } }, "Select")) : null;
  const every = on.length === list.length;
  return h("div", { className: "row choose on" }, h("button", { className: "btn", disabled: !on.length, onclick: act(() => putAway(c, on.map(asThing), stop)) }, on.length ? `Archive ${on.length}` : "Archive"), h("button", { className: "btn", disabled: !on.length, onclick: () => erase(c, on.map(asThing), stop) }, "Delete"),
    h("button", { className: "btn link", onclick: () => { chosen = new Set(every ? [] : list.map((x) => x.key)); c.draw(); } }, every ? "None" : "All"), h("button", { className: "btn link", onclick: () => { stop(); c.draw(); } }, "Cancel"));
}
function item(c, x) {
  const at = c.route[0], tick = () => { chosen.has(x.key) ? chosen.delete(x.key) : chosen.add(x.key); c.draw(); };
  return h("button", { className: "li", ...(chosen ? { role: "checkbox", ariaChecked: String(chosen.has(x.key)), onclick: tick } : { ariaCurrent: String(x.key === c.route[1]), onclick: () => c.go(`${at}/${x.key}`) }) },
    thumb(x), h("span", null, h("b", null, x.title), h("span", { className: "soft small" }, kindTag(x.ad), " ", [TYPE[x.type], x.ad?.of ? `opening “${x.ad.opening}”` : "", x.page ? x.page[0].toUpperCase() + x.page.slice(1) : ""].filter(Boolean).join(", ")), status(c, x, at)));
}
const kind = {};
/** The same steps for a post as for a Reel: where it is, and what to do now. */
function postGuide(c, x) {
  const p = x.raw, { s } = c, drawn = isDrawn(p), last = p.views == null ? 0 : 1, words = ["text", "video"].includes(p.type), names = drawn ? ["Topic", "Words", "Design", "Check", p.ad ? "Run" : "Post", "Results"] : words ? ["Topic", "Words", "Post", "Results"] : ["Topic", "Writing", "Check", p.ad ? "Run" : "Post", "Results"];
  const at = drawn ? ({ plan: 0, check: { words: 1, design: 2 }[p.step] ?? 3, kept: 4 })[p.status] ?? 5 + last : words ? ({ plan: 0, check: 1, kept: 2 })[p.status] ?? 3 + last : ({ plan: 1, check: 2, kept: 3 })[p.status] ?? 4 + last, busy = s.jobs[x.job]?.busy, left = p.status === "kept" ? listOf(s, "check") : [];
  const short = p.status === "plan" && ["carousel", "picture", "story"].includes(p.type) ? s.brand.steps.filter((y) => !y.ok) : [];
  const text = busy ? "" : p.status === "plan" ? (short.length ? `This one needs your brand first: ${short.map((y) => y.need.toLowerCase()).join(", ")}. Or change the kind to a text post.` : s.ai ? "Check the topic below, then press Write it." : "Claude is off, so it starts with your topic for you to fill in.")
    : p.status === "check" ? (p.step === "words" ? "Read the words and change what you like. The design comes next." : p.step === "design" ? "See how it looks. You can change the style, and add your own photos and clips." : p.render === "ready" ? "Read every word. Press Keep if it is right, or Change." : "") : p.ad && p.status === "kept" ? "Download it, and add it with the words below in Meta Ads Manager. Press It is running when it is live." : p.ad && p.status === "posted" ? (p.views == null ? "Add the numbers from Ads Manager after a few days. The next ads learn from them." : "") : p.status === "kept" ? (p.sent && !p.sent.full && !p.sent.again ? "It is in Marketing Hub. Press I posted it when it is live." : "Choose a day and time, or post it yourself and press I posted it.") : p.views == null ? "Add the numbers after a few days. The next questions learn from them." : "";
  return guide(names, at, (i) => (drawn && p.status === "check" && !busy && i !== at && (i === 1 || (i === 2 && at === 3)) ? toStep(c, p, i === 1 ? "words" : "design") : null), at, text ? h("p", { className: short.length ? "warn" : "" }, text) : null, short.length ? h("div", { className: "row" }, h("button", { className: "btn", onclick: () => c.go("brand") }, "Open Brand")) : null,
    left.length ? h("div", { className: "row" }, h("button", { className: "btn link", onclick: () => c.go(`check/${left[0].key}`) }, `Check the next one (${left.length})`)) : null);
}
/** The title and the stages, on top of every list. */
export const contentHead = (c) => [h("div", { className: "head" }, h("h1", { className: "grow" }, "Content"), h("button", { className: "btn", onclick: () => fill(c) }, "Plan ahead")),
  tabline("Stages", STAGES.map(([k, t]) => [k, t, counts(c.s)[k]]), c.route[0], (k) => c.go(k), true)];
/** `one(x)` draws a post on the Check and Post stages. */
export function listPage(c, one, top) {
  const at = c.route[0], { s } = c;
  if (c.route[1] === "together") return [h("div", null, h("button", { className: "btn link back", onclick: () => c.go("shots") }, "Back to Film")), h("h1", null, "Film several Reels together"), ...filmView(c)];
  if (chosenAt !== at) chosen = null;
  const all = listOf(s, at), types = [...new Set(all.map((x) => x.type))], only = types.includes(kind[at]) ? kind[at] : "", list = only ? all.filter((x) => x.type === only) : all;
  const x = isKey(c.route[1]) && things(s).find((y) => y.key === c.route[1]), rows = list.flatMap((y, i) => [y.spare && !list[i - 1]?.spare ? h("h3", { className: "soft" }, "Spare Reels") : null, item(c, y)]);
  const film = at === "shots" && list.filter((y) => y.raw.shots > y.raw.done).length > 1;
  const none = { write: ["Nothing to write", "Start something new, or pick one of your ideas.", "Show ideas", "ideas"], shots: ["Nothing to film", "A Reel you shoot yourself comes here when its script is approved.", "Open Write", "write"], edit: ["Nothing to edit", "Posts that get their design, and Reels that become a video, come here.", "Open Write", "write"], check: ["Nothing to check", "New posts come here as soon as they are made.", "Open Write", "write"], publish: ["Nothing is ready yet", "What you keep in Check, and finished videos, come here.", "Open Check", "check"] }[at];
  return [h("div", { className: "desk" + (x ? " open" : "") }, contentHead(c), top,
    all.length ? h("div", { className: "desk-list" }, film ? h("button", { className: "btn", onclick: () => c.go("shots/together") }, "Film several together") : null, types.length > 1 ? h("select", { ariaLabel: "Show", onchange: (e) => { kind[at] = e.target.value; c.draw(); } }, h("option", { value: "" }, `Everything (${all.length})`), types.map((t) => h("option", { value: t, selected: t === only }, `${TYPE[t]} (${all.filter((y) => y.type === t).length})`))) : null, chooseBar(c, list), rows)
      : !x ? h("section", { className: "card empty" }, h("span", { className: "glyph" }, icon("content")), h("h2", null, none[0]), h("p", { className: "soft" }, none[1]), h("div", { className: "row" }, h("button", { className: "btn", onclick: () => c.go(none[3]) }, none[2]))) : null,
    x ? h("div", { className: "desk-detail" }, h("div", { className: "phoneonly" }, h("button", { className: "btn link back", onclick: () => c.go(at) }, `Back to ${LISTS[at]}`)), x.key[0] === "r" ? editor(c, x.raw.id) : [h("div", { className: "titled" }, h("h2", { className: "open-title" }, x.title), h("p", { className: "soft small" }, [named(TYPE[x.type], x.ad), x.date ? day(x.date) : ""].filter(Boolean).join(", "))), postGuide(c, x), x.raw.status === "plan" ? planForm(c, x.raw) : one(x.raw)], h("div", { className: "bottom" }, awayRow(c, asThing(x)))) : null)];
}

// ---------- home ----------
/** The one thing to do for an item: what it says, what it does, and why. */
function step(c, x) {
  if (x.key[0] === "r") { const n = next(c, x.raw); return n && { text: n.text, hint: n.wait || n.title ? `${n.wait ?? n.title}.` : n.hint, run: n.choose ? () => c.go("open/" + x.key) : n.run }; }
  const p = x.raw, open = () => c.go("open/" + x.key);
  return p.status === "plan" ? { text: c.s.ai ? "Write it" : "Start it", hint: "It is planned. Next, the words.", run: async () => { await call(`/api/posts/${p.id}/write`, {}); await c.refresh(true); } }
    : p.status === "check" && p.step === "words" ? { text: "Read the words", hint: "Then the app draws it in your design.", run: open } : p.status === "check" && p.step === "design" ? { text: "See the design", hint: "Change a style or a photo, or go on.", run: open } : p.status === "check" ? { text: "Check it", hint: "Read it once. Keep it if it is right.", run: open } : p.status === "posted" ? { text: p.ad ? "Add the results" : "Add the views", hint: "The next ideas learn from them.", run: open } : p.ad ? { text: "Open it", hint: "It is ready for Ads Manager.", run: open } : { text: p.sent ? "Open it" : "Schedule and post", hint: "It is ready to go out.", run: open };
}
const AHEAD = ["check", "publish", "edit", "shots", "write"];
export function homeView(c) {
  const { s } = c, now = today(), all = things(s), due = (x) => (x.date && x.date <= now ? 0 : 1), sent = (x) => (x.raw.sent && x.stage === "publish" ? 1 : 0);
  const open = all.filter((x) => !x.done && !x.spare).sort((a, b) => sent(a) - sent(b) || due(a) - due(b) || AHEAD.indexOf(a.stage) - AHEAD.indexOf(b.stage) || (a.date || "9").localeCompare(b.date || "9"));
  const [top, ...rest] = open, n = top && step(c, top), busy = top && s.jobs[top.job], spare = all.filter((x) => x.spare).length, views = all.filter((x) => x.done && x.raw.views == null), late = open.filter((x) => x.key[0] === "r" && x.date && x.date < now).length;
  const film = all.filter((x) => x.on("shots") && x.raw.stage === "approved" && x.raw.shots > x.raw.done), left = film.reduce((a, x) => a + x.raw.shots - x.raw.done, 0), fest = s.plan.items.filter((x) => x.on && x.date >= now && x.date <= plus(now, 21)).slice(0, 3), posted = s.weeks.at(-1).count;
  const mine = rest.filter((x) => x.raw.way === "film"), cut = mine.filter((x) => canEdit(x.raw) && !rest.slice(0, 5).includes(x)), shoot = film.length > 1 ? [] : mine.filter((x) => x.stage === "shots"), first = (a) => (a.length > 1 ? "" : a[0].title);
  const note = (b, text, label, run) => h("div", { className: "note" }, h("span", null, h("b", null, b), text ? h("span", { className: "soft small block" }, text) : null), label ? h("button", { className: "btn", onclick: act(run) }, label) : null);
  const line = (x) => { const m = step(c, x), j = s.jobs[x.job]; return h("article", { className: "line" }, thumb(x), h("div", { className: "field" }, h("button", { className: "name", onclick: () => c.go("open/" + x.key) }, x.title), h("span", { className: "kinds" }, kindTag(x.ad), status(c, x, x.stage))), !j?.busy && m ? h("button", { className: "btn", onclick: act(m.run) }, m.text) : null, j ? h("div", { className: "full" }, working(c, x.job)) : null); };
  const slot = (d, i) => {
    const on = all.filter((x) => x.date === d), t = new Date(d + "T00:00"), name = i ? day(d) : "today";
    return h("div", { className: i ? "" : "now" }, h("span", null, h("b", null, i ? t.toLocaleDateString("en-IN", { weekday: "short" }) : "Today"), t.getDate()), on.length ? h("button", { className: "slot full", ariaLabel: `${on[0].title}, ${name}${on.length > 1 ? `, and ${on.length - 1} more` : ""}`, title: on.map((x) => x.title).join("\n"), onclick: () => (on.length > 1 ? c.go("plan") : c.go("open/" + on[0].key)) }, thumb(on[0]), on.length > 1 ? h("span", { className: "n" }, on.length) : null)
      : h("button", { className: "slot", ariaLabel: `Add something for ${name}`, onclick: () => newItem(c, d) }, icon("plus")));
  };
  const hero = top ? h("section", { className: "hero" }, thumb(top), h("div", null, h("p", { className: "withkind" }, "Do this next", kindTag(top.ad)), h("h2", null, top.title), n?.hint && !busy?.busy ? h("p", null, n.hint) : null, busy ? working(c, top.job) : null, busy?.busy || !n ? null : h("div", { className: "row" }, h("button", { className: "btn main", onclick: act(n.run) }, n.text), h("button", { className: "btn", onclick: () => c.go("open/" + top.key) }, "Open it"))))
    : h("section", { className: "hero plain" }, h("div", null, h("h2", null, "What do you want to post?"), h("p", null, spare ? `Nothing is in progress. You have ${spare} spare Reels for a day like this.` : "Nothing is in progress. Start with an idea, or plan the coming weeks."), h("div", { className: "row" }, h("button", { className: "btn main", onclick: () => c.go(spare ? "write" : "ideas") }, spare ? "Show spare Reels" : "Find an idea"), h("button", { className: "btn", onclick: () => fill(c) }, "Plan ahead"))));
  return [h("h1", null, new Date(now + "T00:00").toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })),
    h("div", { className: "home" }, h("div", null, hero,
      h("section", { className: "week" }, h("div", { className: "head" }, h("h2", { className: "grow" }, "Next 7 days"), h("button", { className: "btn link", onclick: () => c.go("plan") }, "Open calendar")), h("div", { className: "strip" }, Array.from({ length: 7 }, (_, i) => slot(plus(now, i), i)))),
      rest.length ? h("section", { className: "rows" }, h("h2", null, "After that"), rest.slice(0, 5).map(line), rest.length > 5 ? h("div", { className: "row" }, h("button", { className: "btn link", onclick: () => c.go("content") }, `See all ${open.length}`)) : null) : null),
    h("div", null, quickIdea(c), h("section", { className: "card" }, h("h2", null, `${posted} of ${s.profile.weekly} posted this week`), c.goalBar(posted, s.profile.weekly)),
      !s.brand.ready || cut.length || shoot.length || film.length > 1 || late > 1 || views.length ? h("section", { className: "card" }, h("h2", null, "Also waiting"),
        s.brand.ready ? null : note("Finish the brand", `Still needed: ${s.brand.steps.filter((x) => !x.ok).map((x) => x.need.toLowerCase()).join(", ")}.`, "Open", () => c.go("brand")),
        cut.length ? note(cut.length > 1 ? `${cut.length} videos have clips ready to edit` : "Clips are ready to edit", first(cut), "Open", () => c.go(cut.length > 1 ? "edit" : "open/" + cut[0].key)) : null,
        shoot.length ? note(shoot.length > 1 ? `${shoot.length} videos wait for you to shoot` : "One video waits for you to shoot", first(shoot), "Open", () => c.go(shoot.length > 1 ? "shots" : "open/" + shoot[0].key)) : null,
        film.length > 1 ? note("Film these together", `${left} shots left in ${film.length} Reels.`, "Open", () => c.go("shots/together")) : null,
        late > 1 ? note(`${late} Reels are late`, "Give them one free day each, from tomorrow.", "Move", async () => { const x = await call(`/api/profiles/${s.profile.id}/late`, {}); await c.refresh(true); toast(`${x.moved} Reels have new dates.`); }) : null,
        views.length ? note("Add the views", `${views.length} posted ${views.length === 1 ? "item has" : "items have"} no numbers yet.`, "Add", () => c.go("open/" + views[0].key)) : null) : null,
      fest.length ? h("section", { className: "card" }, h("h2", null, "Special days"), fest.map((x) => note(x.name, day(x.date))), h("div", { className: "row" }, h("button", { className: "btn", onclick: () => c.go("plan/days") }, "Plan them"))) : null, backupHome(c)))];
}

// ---------- ideas ----------
function ownIdea(c) {
  const { s } = c, box = h("textarea", { rows: 3, maxLength: 2000, placeholder: "Write it any way you like, in Hindi or English. Rough is fine.", ariaLabel: "Your own idea" });
  return h("section", { className: "card" }, h("h2", null, "Your own idea"), h("p", { className: "soft" }, s.ai ? "Claude works out what you mean and gives you three ways to make it." : "Claude is off. Your idea is saved, and Claude can think about it later."), box,
    h("div", { className: "row" }, h("button", { className: "btn", onclick: act(async () => { if (!box.value.trim()) return box.focus(); await call(`/api/profiles/${s.profile.id}/thoughts`, { text: box.value }); box.blur(); await c.refresh(true); }) }, s.ai ? "Think about it" : "Save it")));
}
/** An idea is worth writing down the moment it comes, so Home has a place for it too. */
function quickIdea(c) {
  const { s } = c, box = h("textarea", { rows: 2, maxLength: 2000, placeholder: "One rough line is enough, Hindi or English", ariaLabel: "Your idea" });
  return h("section", { className: "card" }, h("h2", null, "Got an idea?"), box, h("div", { className: "row" }, h("button", { className: "btn", onclick: act(async () => { if (!box.value.trim()) return box.focus(); await call(`/api/profiles/${s.profile.id}/thoughts`, { text: box.value }); box.value = ""; box.blur(); toast(s.ai ? "Saved. Claude is thinking about it." : "Saved in Ideas."); await c.go("ideas"); await c.refresh(true); }) }, s.ai ? "Think about it" : "Save it")));
}
/** One own idea, with what Claude made of it. */
function thought(c, t) {
  const key = `think:${t.id}`, x = t.result, busy = c.s.jobs[key]?.busy, more = h("input", { type: "text", maxLength: 2000, placeholder: x?.ask ? "Your answer" : "Add something, or say what is wrong", ariaLabel: x?.ask || "Add something to this idea" });
  const again = act(async () => { if (!c.s.ai) return c.needClaude("Thinking about an idea"); if (x && !more.value.trim()) return more.focus(); await call(`/api/thoughts/${t.id}`, { more: more.value }); more.blur(); await c.refresh(true); });
  return h("section", { className: "card thought" }, h("h2", null, t.text), t.more ? h("p", { className: "soft small caption" }, `You added: ${t.more}`) : null,
    x ? [h("p", null, x.understood), x.worry ? h("p", { className: "soft small" }, `For: ${x.worry}`) : null, x.ways.map((w) => h("div", { className: "row off away" }, h("span", { className: "grow" }, h("span", { className: `pill k k-${w.type}` }, TYPE[w.type]), h("span", { className: "block" }, w.topic), w.opening ? h("span", { className: "small block" }, `Opens with: ${w.opening}`) : null, h("span", { className: "soft small block" }, w.why)), h("button", { className: "btn", disabled: busy, onclick: () => newItem(c, "", { type: w.type, topic: w.topic, skill_id: w.skill_id, ref_id: w.ref_id, notes: `My idea: ${t.text}${w.opening ? `\nOpen with: ${w.opening}` : ""}`.slice(0, 2000) }) }, "Use it")))] : null,
    working(c, key), busy ? null : [x ? h("label", { className: "field" }, x.ask ? h("span", null, x.ask) : null, more) : null, h("div", { className: "row" }, h("button", { className: "btn", onclick: again }, x ? "Think again" : "Think about it"), h("button", { className: "btn link", onclick: () => c.sure("Delete this idea?", "What you wrote and the three ways are deleted. Anything you already made from it stays. This cannot be undone.", "Delete", async () => { await call(`/api/thoughts/${t.id}/remove`, {}); await c.refresh(true); }) }, "Delete"))]);
}
function ideaMaker(c) {
  const { s } = c, key = `ideas:${s.profile.id}`, about = h("input", { type: "text", maxLength: 300, placeholder: "Optional: a service, an offer or a worry", ariaLabel: "What should the ideas be about?" });
  return h("section", { className: "card" }, h("h2", null, "Get new ideas"), h("p", { className: "soft" }, "From your customers' worries and your services. References only show how to build the Reel."), about,
    h("div", { className: "row" }, h("button", { className: "btn main", disabled: !!s.jobs[key]?.busy, onclick: act(async () => { if (!s.ai) return c.needClaude("Finding ideas"); await call(`/api/profiles/${s.profile.id}/ideas`, { focus: about.value }); about.blur(); await c.refresh(true); }) }, "Get 10 ideas")), working(c, key));
}
export function ideasView(c, questions) {
  const { s } = c, v = c.route[1] ?? "refs";
  return [h("h1", null, "Ideas"), tabline("Ideas", [["refs", "Topics", s.ideas.length + s.thoughts.length], ["hooks", "Hooks"], ["questions", "Questions"]], v, (k) => c.go(k === "refs" ? "ideas" : "ideas/" + k)),
    ...(v === "hooks" ? hooksView(c) : v === "questions" ? questions() : s.ideas.length || s.thoughts.length ? [h("div", { className: "home" }, h("div", null, ...s.thoughts.map((t) => thought(c, t)), s.ideas.length ? h("section", { className: "rows" }, h("h2", null, "Ideas to use"), s.ideas.map((x) => ideaRow(c, x))) : null), h("div", null, ownIdea(c), ideaMaker(c)))] : [ownIdea(c), ideaMaker(c)])];
}
