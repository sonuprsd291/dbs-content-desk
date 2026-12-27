// The way through the app: a menu by stage, and on every stage a list beside the item that is open. The same for all kinds of content.
import { act, call, h, toast, working } from "./common.js";
import { awayRow, erase, hideIdea, putAway } from "./archive.js";
import { TYPE, fill, newItem, planForm } from "./calendar.js";
import { day, editor, filmView, guide, hooksView, ideaRow, nameOf, plus, reelRow, today, total } from "./reels.js";

export const MENU = [
  ["Create", [["today", "Today"], ["plan", "Calendar"], ["ideas", "Ideas"], ["write", "Writing"]]],
  ["Produce", [["shots", "Pre-production"], ["edit", "Editing"], ["check", "Check"], ["publish", "Publish"]]],
  ["Learn", [["learn", "References"], ["book", "Playbook"], ["results", "Results"]]],
  ["Set up", [["brand", "Brand"], ["archive", "Archive"]]],
];
export const NAMES = Object.fromEntries(MENU.flatMap(([, a]) => a));
/** On the phone these four are always there; the rest is one tap further, under Menu. */
export const BAR = ["today", "plan", "write", "check"];
const LISTS = {
  write: "Topics and scripts, from the first idea until you approve them.", shots: "Plan every shot before you film. Reels show here once they have a script.",
  edit: "Add your clips or the AI voice, and the app makes the video.", check: "Look at what was made. Keep it, or change it.", publish: "Ready to go out. Give it a date and a time.",
};
export const isList = (tab) => Object.hasOwn(LISTS, tab);
export const isKey = (x) => /^[rp]\d+$/.test(x ?? "");
export const wide = () => matchMedia("(min-width: 900px)").matches;

// ---------- one list for everything ----------
/** The page where the next step happens. */
const reelStage = (r) => (["idea", "scripted"].includes(r.stage) || (r.stage === "approved" && !r.way) ? "write" : r.stage === "approved" ? (r.way === "voice" ? "edit" : "shots") : r.stage === "shot" ? "edit" : "publish");
const postStage = (p) => ({ plan: "write", check: "check" })[p.status] ?? "publish";
const reelState = (r, page) => {
  const left = r.shots - r.done, t = total(r.viral);
  if (page === "shots") return !r.shots ? ["No shot plan", "todo"] : !left ? ["All shots filmed", "ok"] : r.done ? [`${left} of ${r.shots} shots left`, "ok"] : [`${r.shots} shots planned`, "ok"];
  if (r.stage === "posted") return [r.views == null ? "Add the views" : "Posted", r.views == null ? "todo" : "ok"];
  if (page === "publish") return r.sent ? ["In Marketing Hub", "ok"] : r.stale ? ["Make the video again", "todo"] : ["Video ready", "ok"];
  if (page === "edit") return r.stage === "approved" ? ["Needs the voice", "todo"] : !r.clips ? ["Needs your clips", "todo"] : r.unclear ? ["Listen to the voice", "todo"] : ["Needs the video", "todo"];
  return !r.script ? ["Idea", ""] : r.blank ? ["Has blanks to fill", "todo"] : r.stage === "approved" ? ["Film or voice?", "todo"] : t && !r.viral.stale ? [`Score ${t.score} of ${t.max}`, "ok"] : [nameOf(r), "ok"];
};
const postState = (p) => (p.status === "plan" ? ["Planned", ""] : p.render === "failed" ? ["Could not be made", "bad"] : p.render !== "ready" ? ["Being made", ""] : p.status === "check" ? (p.warn.length ? ["Look closely", "todo"] : ["Check it", "ok"]) : p.status === "posted" ? ["Posted", "ok"] : p.sent ? ["In Marketing Hub", "ok"] : p.client_state === "change" ? ["Client asked for a change", "todo"] : ["Ready", "ok"]);
export function things(s) {
  return [
    ...s.reels.map((r) => ({ key: `r${r.id}`, type: "reel", title: r.topic, date: r.stage === "posted" ? "" : r.date, spare: !!r.buffer && r.stage !== "posted", page: r.page, stage: reelStage(r), done: r.stage === "posted", raw: r, state: (at) => reelState(r, at), job: `reel:${r.id}`,
      on: (at) => (at === "shots" ? r.script && r.way !== "voice" && ["scripted", "approved"].includes(r.stage) : at === reelStage(r) && !(r.stage === "posted" && r.views != null)) })),
    ...s.posts.map((p) => ({ key: `p${p.id}`, type: p.type, title: p.title, date: p.status === "posted" ? "" : p.due, spare: false, stage: postStage(p), done: p.status === "posted", raw: p, state: () => postState(p), job: `post:${p.id}`, on: (at) => at === postStage(p) && p.status !== "posted" })),
  ];
}
const listOf = (s, at) => things(s).filter((x) => x.on(at)).sort((a, b) => a.spare - b.spare || a.done - b.done || (a.date || "9").localeCompare(b.date || "9") || a.key.localeCompare(b.key, "en", { numeric: true }));
/** The numbers in the menu. */
export function counts(s) {
  const now = today(), n = Object.fromEntries(Object.keys(LISTS).map((k) => [k, listOf(s, k).filter((x) => !x.spare).length]));
  return { ...n, today: things(s).filter((x) => !x.done && !x.spare && x.date && x.date <= now).length, ideas: s.ideas.length + s.thoughts.length, learn: s.refs.length, book: s.skills.length };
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
  if (a === "answer") return ["ideas", "questions"];
  if (a === "learn" && ["playbook", "style", "results"].includes(b)) return b === "results" ? ["results"] : b === "style" ? ["book", "style"] : ["book"];
  if (a === "reels" && b === "hooks") return ["ideas", "hooks"]; if (a === "reels" && b === "film") return ["shots", "together"];
  const key = a === "reels" && /^\d+$/.test(b ?? "") ? `r${b}` : a === "open" ? b : null;
  if (key) { const x = things(s).find((y) => y.key === key); return x ? [x.stage, key] : ["write"]; }
  if (!Object.hasOwn(NAMES, a)) return a === "reels" ? land(s, ["write"]) : ["today"];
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
  return at === "shots" ? "shots" : at === "edit" ? (r.stage === "approved" && r.way === "voice" ? "voice" : "edit") : at === "publish" ? (r.stage === "posted" || !r.made ? "details" : "edit") : "script";
}

// ---------- list beside the open item ----------
const chip = (t, k) => h("span", { className: `pill ${k}` }, t);
/** The rows that are ticked, while several are being chosen. */
let chosen = null, chosenAt = "";
const asThing = (x) => ({ kind: x.key[0] === "r" ? "reel" : "post", id: x.raw.id, title: x.title, sent: x.raw.sent });
function chooseBar(c, list) {
  const at = c.route[0], stop = () => { chosen = null; }, on = chosen && list.filter((x) => chosen.has(x.key));
  if (!on) return list.length > 1 ? h("div", { className: "row choose" }, h("button", { className: "btn link", onclick: () => { chosen = new Set(); chosenAt = at; c.draw(); } }, "Select")) : null;
  const every = on.length === list.length;
  return h("div", { className: "row choose on" }, h("button", { className: "btn", disabled: !on.length, onclick: act(() => putAway(c, on.map(asThing), stop)) }, on.length ? `Archive ${on.length}` : "Archive"), h("button", { className: "btn", disabled: !on.length, onclick: () => erase(c, on.map(asThing), stop) }, "Delete"),
    h("button", { className: "btn link", onclick: () => { chosen = new Set(every ? [] : list.map((x) => x.key)); c.draw(); } }, every ? "None" : "All"), h("button", { className: "btn link", onclick: () => { stop(); c.draw(); } }, "Cancel"));
}
function item(c, x) {
  const at = c.route[0], [text, tone] = x.state(at), d = x.date && new Date(x.date + "T00:00"), late = x.date && x.date < today() && !x.done;
  const tick = () => { chosen.has(x.key) ? chosen.delete(x.key) : chosen.add(x.key); c.draw(); };
  return h("button", { className: "li", ...(chosen ? { role: "checkbox", ariaChecked: String(chosen.has(x.key)), onclick: tick } : { ariaCurrent: String(x.key === c.route[1]), onclick: () => c.go(`${at}/${x.key}`) }) },
    h("span", { className: `when${late ? " late" : ""}`, title: late ? "Late" : null }, d ? [h("b", null, d.toLocaleDateString("en-IN", { weekday: "short" })), h("span", null, d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }))] : h("span", null, x.spare ? "Spare" : x.done ? "Posted" : "No date")),
    h("span", { className: "what" }, h("b", null, x.title), h("span", { className: "pills" }, chip(TYPE[x.type], `k k-${x.type}`), x.page ? chip(x.page[0].toUpperCase() + x.page.slice(1), "") : null, c.s.jobs[x.job]?.busy ? chip("Working on it", "") : chip(text, tone))));
}
const kind = {};
/** The same steps for a post as for a Reel: where it is, and what to do now. */
function postGuide(c, x) {
  const p = x.raw, { s } = c, at = { plan: 1, check: 2, kept: 3 }[p.status] ?? (p.views == null ? 4 : 5), busy = s.jobs[x.job]?.busy, left = p.status === "kept" ? listOf(s, "check") : [];
  const short = p.status === "plan" && ["carousel", "picture", "story"].includes(p.type) ? s.brand.steps.filter((y) => !y.ok) : [];
  const text = busy ? "" : p.status === "plan" ? (short.length ? `This one needs your brand first: ${short.map((y) => y.need.toLowerCase()).join(", ")}. Or change the kind to a text post.` : s.ai ? "Check the topic below, then press Write it." : "Claude is off, so it starts with your topic for you to fill in.")
    : p.status === "check" ? (p.render === "ready" ? "Read every word. Press Keep if it is right, or Change." : "") : p.status === "kept" ? (p.sent && !p.sent.full ? "It is in Marketing Hub. Press I posted it when it is live." : "Choose a day and time, or post it yourself and press I posted it.") : p.views == null ? "Add the numbers after a few days. The next questions learn from them." : "";
  return guide(["Topic", "Writing", "Check", "Post", "Results"], at, null, text ? h("p", { className: short.length ? "warn" : "soft" }, text) : null, short.length ? h("div", { className: "row" }, h("button", { className: "btn", onclick: () => c.go("brand") }, "Open Brand")) : null,
    left.length ? h("div", { className: "row" }, h("button", { className: "btn link", onclick: () => c.go(`check/${left[0].key}`) }, `Check the next one (${left.length})`)) : null);
}
/** `one(x)` draws a post on the Check and Publish pages. */
export function listPage(c, one, top) {
  const at = c.route[0], { s } = c;
  if (c.route[1] === "together") return [h("div", null, h("button", { className: "btn link back", onclick: () => c.go("shots") }, "Pre-production")), h("h1", null, "Film several Reels together"), ...filmView(c)];
  if (chosenAt !== at) chosen = null;
  const all = listOf(s, at), types = [...new Set(all.map((x) => x.type))], only = types.includes(kind[at]) ? kind[at] : "", list = only ? all.filter((x) => x.type === only) : all;
  const x = isKey(c.route[1]) && things(s).find((y) => y.key === c.route[1]), rows = list.flatMap((y, i) => [y.spare && !list[i - 1]?.spare ? h("h3", { className: "soft" }, "Spare Reels") : null, item(c, y)]);
  const film = at === "shots" && list.filter((y) => y.raw.shots > y.raw.done).length > 1;
  const none = { write: ["Nothing to write", "Start with New, or pick one of the ideas from your references.", "Show ideas", "ideas"], shots: ["No Reel to plan", "Write a script first.", "Open Writing", "write"], edit: ["Nothing to edit", "Approved scripts with an AI voice, and filmed Reels, show here.", "Open Writing", "write"], check: ["Nothing to check", "New posts show here as soon as they are made.", "Open Writing", "write"], publish: ["Nothing is ready yet", "What you keep in Check, and finished videos, show here.", "Open Check", "check"] }[at];
  return [h("div", { className: "desk" + (x ? " open" : "") },
    h("header", { className: "desk-head" }, h("div", { className: "grow" }, h("h1", null, NAMES[at]), h("p", { className: "soft" }, LISTS[at])), film ? h("button", { className: "btn", onclick: () => c.go("shots/together") }, "Film several together") : null, at === "write" ? h("button", { className: "btn main", onclick: () => newItem(c) }, "New") : null),
    top,
    all.length ? h("div", { className: "desk-list" }, types.length > 1 ? h("select", { ariaLabel: "Show", onchange: (e) => { kind[at] = e.target.value; c.draw(); } }, h("option", { value: "" }, `Everything (${all.length})`), types.map((t) => h("option", { value: t, selected: t === only }, `${TYPE[t]} (${all.filter((y) => y.type === t).length})`))) : null, chooseBar(c, list), rows)
      : !x ? h("section", { className: "card empty desk-none" }, h("h2", null, none[0]), h("p", { className: "soft" }, none[1]), h("div", { className: "row" }, h("button", { className: "btn", onclick: () => c.go(none[3]) }, none[2]))) : null,
    x ? h("div", { className: "desk-detail" }, h("div", { className: "phoneonly" }, h("button", { className: "btn link back", onclick: () => c.go(at) }, NAMES[at])), x.key[0] === "r" ? editor(c, x.raw.id) : [postGuide(c, x), x.raw.status === "plan" ? planForm(c, x.raw) : one(x.raw)], awayRow(c, asThing(x))) : null)];
}

// ---------- today ----------
function line(c, x) {
  if (x.key[0] === "r") return reelRow(c, x.raw);
  const j = c.s.jobs[x.job], [text, tone] = x.state(), open = () => c.go("open/" + x.key), pic = x.raw.files.find((f) => /\.(png|jpg)$/.test(f));
  return h("article", { className: "item reel" }, pic ? h("img", { src: "/media/" + pic, alt: "" }) : h("span", { className: `nopic k-${x.type}` }, TYPE[x.type]), h("div", null, h("button", { className: "name", onclick: open }, x.title), h("p", { className: "soft small" }, [TYPE[x.type], text, x.date ? day(x.date) : "No date"].join(", ")),
    j ? working(c, x.job) : x.raw.status === "plan" ? h("div", { className: "row" }, h("button", { className: "btn", onclick: act(async () => { await call(`/api/posts/${x.raw.id}/write`, {}); await c.refresh(true); }) }, c.s.ai ? "Write it" : "Start it")) : h("div", { className: "row" }, h("button", { className: "btn", onclick: open }, x.raw.status === "check" ? "Check it" : x.raw.sent ? "Open it" : "Schedule and post"))));
}
export function todayView(c) {
  const { s } = c, now = today(), all = things(s), open = all.filter((x) => !x.done && !x.spare).sort((a, b) => (a.date || "9").localeCompare(b.date || "9"));
  const late = open.filter((x) => x.date && x.date < now), t = open.filter((x) => x.date === now), week = open.filter((x) => x.date > now && x.date <= plus(now, 7)), check = open.filter((x) => x.stage === "check" && !late.includes(x) && !t.includes(x) && !week.includes(x)), views = all.filter((x) => x.done && x.raw.views == null);
  const fest = s.plan.items.filter((x) => x.on && x.date >= now && x.date <= plus(now, 21)).slice(0, 3), spare = all.filter((x) => x.spare).length, lateReels = late.filter((x) => x.key[0] === "r").length;
  const film = all.filter((x) => x.on("shots") && x.raw.stage === "approved" && x.raw.shots > x.raw.done), left = film.reduce((a, x) => a + x.raw.shots - x.raw.done, 0);
  const group = (title, a, extra) => { if (!a.length) return null; const rows = (b) => b.flatMap((x, i) => [i ? h("hr") : null, line(c, x)]); return h("section", { className: "card" }, h("h2", null, title), extra, rows(a.slice(0, 4)), a.length > 4 ? h("details", null, h("summary", null, `${a.length - 4} more`), rows(a.slice(4))) : null); };
  const quiet = !late.length && !t.length && !week.length;
  return [h("div", { className: "row" }, h("div", { className: "grow" }, h("h1", null, "Today"), h("p", { className: "soft" }, new Date(now + "T00:00").toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }))), h("button", { className: "btn", onclick: () => fill(c) }, "Plan ahead"), h("button", { className: "btn main", onclick: () => newItem(c) }, "New")),
    !s.brand.ready ? h("section", { className: "card row" }, h("span", { className: "grow" }, h("b", null, "Finish the brand first"), h("span", { className: "soft small block" }, `Still needed: ${s.brand.steps.filter((x) => !x.ok).map((x) => x.need.toLowerCase()).join(", ")}.`)), h("button", { className: "btn", onclick: () => c.go("brand") }, "Open Brand")) : null,
    film.length > 1 && left ? h("section", { className: "card row" }, h("span", { className: "grow" }, h("b", null, "Film these together"), h("span", { className: "soft small block" }, `${left} shots left in ${film.length} Reels. One sitting saves setting up twice.`)), h("button", { className: "btn", onclick: () => c.go("shots/together") }, "Open the shoot list")) : null,
    group("Today", t), group(`Late (${late.length})`, late, lateReels > 1 ? h("div", { className: "row" }, h("span", { className: "soft grow" }, "One Reel a day from tomorrow, on free days."), h("button", { className: "btn", onclick: act(async () => { const x = await call(`/api/profiles/${s.profile.id}/late`, {}); await c.refresh(true); toast(`${x.moved} Reels have new dates.`); }) }, "Give Reels new dates")) : null),
    group("Waiting for your check", check), group("Next 7 days", week), group("Add the views", views.slice(0, 5)),
    fest.length ? h("section", { className: "card" }, h("h2", null, "Coming up"), fest.map((x) => h("div", { className: "row off" }, h("span", { className: "grow" }, x.name, h("span", { className: "soft small block" }, day(x.date))), h("button", { className: "btn", onclick: () => c.go("plan/days") }, "Open")))) : null,
    quiet ? h("section", { className: "card" }, h("h2", null, "Nothing is planned for the next 7 days"), h("p", { className: "soft" }, spare ? `You have ${spare} spare Reels for a day like this.` : "Pick an idea, or let the app plan the coming weeks."), h("div", { className: "row" }, h("button", { className: "btn", onclick: () => c.go(spare ? "write" : "ideas") }, spare ? "Show spare Reels" : "Show ideas"))) : null];
}

// ---------- ideas ----------
function ownIdea(c) {
  const { s } = c, box = h("textarea", { rows: 3, maxLength: 2000, placeholder: "Write it any way you like, in Hindi or English. Rough is fine.", ariaLabel: "Your own idea" });
  return h("section", { className: "card" }, h("h2", null, "Your own idea"), h("p", { className: "soft" }, s.ai ? "Claude works out what you mean and gives you three ways to make it." : "Claude is off. Your idea is saved, and Claude can think about it later."), box,
    h("div", { className: "row" }, h("button", { className: "btn", onclick: act(async () => { if (!box.value.trim()) return box.focus(); await call(`/api/profiles/${s.profile.id}/thoughts`, { text: box.value }); box.blur(); await c.refresh(true); }) }, s.ai ? "Think about it" : "Save it")));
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
  return [h("div", { className: "row" }, h("h1", { className: "grow" }, "Ideas"), h("button", { className: "btn", onclick: () => newItem(c) }, "New")),
    h("div", { className: "seg" }, [["refs", "Topics"], ["hooks", "Hooks"], ["questions", "Questions"]].map(([k, t]) => h("label", null, h("input", { type: "radio", name: "ideas", checked: v === k, onchange: () => c.go(k === "refs" ? "ideas" : "ideas/" + k) }), h("span", null, t)))),
    ...(v === "hooks" ? hooksView(c) : v === "questions" ? questions() : [ownIdea(c), ...s.thoughts.map((t) => thought(c, t)), ideaMaker(c), s.ideas.length ? h("section", { className: "card" }, h("h2", null, "Ideas to use"), h("p", { className: "soft" }, "Make each one a Reel, a carousel or anything else."), s.ideas.map((x) => ideaRow(c, x))) : null])];
}
