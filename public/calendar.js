import { drawnTypes, lookTiles } from "./posts.js";
import { act, call, h, tabline, toast, working, plain } from "./common.js";
import { aboutAd, named, purpose } from "./ads.js";
import { planView } from "./plan.js";
import { drawField } from "./looks.js";
import { canEdit, formName, newReel, ownBox, stateOf, sums, today, wayField, wayMark, wayPick } from "./reels.js";

export const TYPE = { reel: "Reel", carousel: "Carousel", picture: "Picture", story: "Story", text: "Text post", video: "Long video" };
const WHAT = { reel: "Script, voice or filming, video", carousel: "Slides to swipe, in your design", picture: "One picture in your design", story: "3 to 5 frames for one day", text: "Words only: LinkedIn, Facebook, Threads", video: "YouTube title, script and description" };
const plus = (d, n) => { const x = new Date(d + "T12:00"); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
const long = (d) => new Date(d + "T00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
let month = today().slice(0, 7);
const move = (n) => { const d = new Date(month + "-15T12:00"); d.setMonth(d.getMonth() + n); month = d.toISOString().slice(0, 7); };

// ---------- Marketing Hub: shared with the Reel and Check pages ----------
const STATE = { draft: "waiting for approval there", needs_approval: "waiting for approval there", approved: "approved, it goes out by itself", scheduled: "approved, it goes out by itself", publishing: "being posted now", published: "posted", failed: "not posted", rejected: "sent back" };
export function sentLine(x) {
  if (!x) return null;
  return h("p", { className: ["failed", "rejected"].includes(x.status) ? "warn" : "ok small" }, `In Marketing Hub, ${STATE[x.status] ?? x.status}${x.error ? `: ${x.error}` : ""}.`, x.full ? "" : " Only the words were sent: add the picture or video there.");
}
const LOOK = "Marketing Hub lets this app look, but not send.", TICK = "On the Hub page, first tick the yellow box “Also let Claude make changes”, then allow.";
/** Asks for the date and time, then sends it. */
export function schedule(c, url, x) {
  const { s } = c;
  if (s.hub.on && s.hub.look) return c.openDialog(h("h2", null, "Connect once more"), h("p", null, LOOK), h("p", null, TICK), h("div", { className: "row" }, h("button", { className: "btn main", onclick: act(connect) }, "Connect again"), h("button", { className: "btn", onclick: () => c.dlg().close() }, "Cancel")));
  if (!s.hub.on || !s.hub.linked) return c.openDialog(h("h2", null, !s.hub.on && s.hub.linked ? "Connect once more" : "Schedule and post"), h("p", null, s.hub.on ? `Link ${s.profile.name} to its Marketing Hub client first.` : s.hub.linked ? "Marketing Hub asks you to connect again. Then you come back here and choose the day and the time." : "Marketing Hub posts to Facebook and Instagram for you. Connect it once."), s.hub.on ? null : h("p", null, TICK), h("div", { className: "row" }, h("button", { className: "btn main", onclick: act(async () => { if (s.hub.on) { c.dlg().close(); return c.go("plan/clients"); } await signIn(location.hash.slice(1)); }) }, s.hub.on ? "Choose the client" : "Connect Marketing Hub"), h("button", { className: "btn", onclick: () => c.dlg().close() }, "Cancel")));
  const d = h("input", { type: "date", min: today(), value: x.date && x.date >= today() ? x.date : plus(today(), 1) }), t = h("input", { type: "time", value: x.time || "19:00" });
  c.openDialog(h("h2", null, "Schedule and post"), h("div", { className: "two-in" }, h("label", { className: "field" }, h("span", null, "Date"), d), h("label", { className: "field" }, h("span", null, "Time (India)"), t)),
    h("p", { className: "soft" }, s.hub.media ? "It goes to Marketing Hub with its files. After you approve it there, it is posted at this time." : "For now only the words, date and time go to Marketing Hub. Add the picture or video there, then approve it."),
    h("div", { className: "row" }, h("button", { className: "btn main", onclick: act(async () => { await call(url, { date: d.value, time: t.value }); c.dlg().close(); await c.refresh(true); }) }, x.sent ? "Send again" : "Send to Marketing Hub"), h("button", { className: "btn", onclick: () => c.dlg().close() }, "Cancel")));
}
/** `from`: the page to come back to, so the person can go on where they were. */
const signIn = async (from) => { location.href = (await call("/api/hub/connect", { from })).url; };
export const connect = () => signIn("");
export function hubCard(c, close) {
  const { hub } = c.s;
  return h("section", { className: "card" }, h("h2", null, "Marketing Hub"), h("p", null, hub.on ? hub.look ? h("span", { className: "warn" }, `${LOOK} ${TICK}`) : h("span", { className: "ok" }, "Connected.") : "Schedules and posts to Facebook and Instagram, and brings in your clients."),
    h("div", { className: "row" }, hub.on ? [hub.look ? h("button", { className: "btn main", onclick: act(connect) }, "Connect again") : null, h("button", { className: "btn", onclick: () => { close(); c.go("plan/clients"); } }, "Choose clients"), h("button", { className: "btn link", onclick: act(async () => { if (!confirm("Disconnect Marketing Hub? Nothing is deleted there.")) return; await call("/api/hub/leave", {}); close(); await c.refresh(true); }) }, "Disconnect")] : h("button", { className: "btn main", onclick: act(connect) }, "Connect Marketing Hub")));
}
let clients = null;
function clientsView(c) {
  const { s } = c, back = h("div", null, h("button", { className: "btn link back", onclick: () => { clients = null; c.go("plan"); } }, "Calendar"));
  if (!s.hub.on) return [back, h("h1", null, "Marketing Hub"), hubCard(c, () => {})];
  if (!clients) { clients = { busy: true }; call("/api/hub/clients", {}).then((x) => { clients = { list: x.clients }; }, (e) => { clients = { error: e.message }; }).then(() => c.route[1] === "clients" && c.draw()); }
  const again = async () => { clients = null; await c.refresh(true); };
  const take = (x, profile) => act(async () => { const r = await call("/api/hub/take", { client: x.id, profile }); localStorage.profile = r.id; await again(); toast(r.linked ? `${x.name} is linked.` : `${x.name} is added. Finish its Brand page next.`); });
  const free = !s.hub.linked && !clients.list?.some((x) => x.name.toLowerCase() === s.profile.name.toLowerCase());
  return [back, h("h1", null, "Your Marketing Hub clients"), h("p", { className: "soft" }, "An added client gets its own profile here, filled with what the Hub knows."),
    clients.busy ? h("p", { className: "busy", role: "status" }, "Getting your clients") : clients.error ? h("section", { className: "card" }, h("p", { className: "err" }, clients.error), h("div", { className: "row" }, h("button", { className: "btn", onclick: act(again) }, "Try again"))) :
      h("section", { className: "card" }, clients.list.length ? clients.list.map((x) => h("div", { className: "row off" }, h("span", { className: "grow" }, h("b", null, x.name), x.about ? h("span", { className: "soft small block" }, x.about) : null),
        x.profile ? [h("span", { className: "ok small" }, "Linked"), h("button", { className: "btn link", onclick: act(async () => { await call("/api/hub/unlink", { profile: x.profile }); await again(); toast("Unlinked. The profile stays."); }) }, "Unlink")]
          : [free ? h("button", { className: "btn link", onclick: take(x, s.profile.id) }, `Link to ${s.profile.name}`) : null, h("button", { className: "btn", onclick: take(x) }, s.profiles.some((p) => p.name.toLowerCase() === x.name.toLowerCase()) ? "Link" : "Add")])) : h("p", { className: "soft" }, "No clients there yet."))];
}

// ---------- the calendar ----------
/** Everything with a date, whatever it is made of. */
function items(c) {
  const { s } = c;
  return [
    ...s.reels.filter((r) => !r.buffer || r.stage === "posted").map((r) => ({ type: "reel", ad: r.ad, reel: r, title: plain(r.topic), date: r.stage === "posted" ? r.posted_at : r.date, state: stateOf(r), done: r.stage === "posted", ready: ["edited", "scheduled"].includes(r.stage), sent: r.sent, open: () => c.go(`open/r${r.id}`), move: (date) => call(`/api/reels/${r.id}`, { date }) })),
    ...s.posts.map((p) => ({ type: p.type, ad: p.ad, title: p.title, date: p.status === "posted" ? p.posted_at : p.due, state: { plan: s.jobs[`post:${p.id}`]?.busy ? "Being written" : "Planned", check: p.render === "ready" ? "Check it" : p.render === "failed" ? "Could not be made" : "Being made", kept: "Ready", posted: "Posted" }[p.status], done: p.status === "posted", ready: p.status === "kept", sent: p.sent, open: () => c.go(`open/p${p.id}`), move: (due) => call(`/api/posts/${p.id}`, { due }) })),
    ...s.hub.posts.map((x) => ({ type: "hub", title: x.text || "Post in Marketing Hub", date: x.date, state: `Marketing Hub${x.status ? `, ${x.status.replace(/_/g, " ")}` : ""}`, done: x.status === "published", open: () => c.openDialog(h("h2", null, long(x.date)), h("p", { className: "caption" }, x.text), h("p", { className: "soft" }, "This post lives in Marketing Hub. Change it there."), h("div", { className: "row" }, h("button", { className: "btn", onclick: () => c.dlg().close() }, "Close"))) })),
  ];
}
export function calendarView(c) {
  if (c.route[1] === "clients") return clientsView(c);
  const { s } = c, days = c.route[1] === "days", now = today(), n = s.plan.items.filter((x) => x.on).length;
  const head = [h("div", { className: "head" }, h("h1", { className: "grow" }, "Calendar"), h("button", { className: "btn main", onclick: () => fill(c) }, "Plan ahead")), tabline("Calendar", [["plan", "Month"], ["plan/days", "Festivals", n]], days ? "plan/days" : "plan", (k) => c.go(k))];
  if (days) return [...head, ...planView(c)];
  const all = items(c), by = Map.groupBy(all.filter((x) => x.date), (x) => x.date), loose = all.filter((x) => !x.date && !x.done);
  const fest = Map.groupBy(s.plan.items.filter((x) => x.on), (x) => x.date);
  const late = (x) => x.date && x.date < now && !x.done && x.type !== "hub";
  const mark = (x) => (x.done ? "done" : late(x) ? "late" : x.sent || x.ready ? "ready" : "");
  const start = month + "-01", first = plus(start, -((new Date(start + "T12:00").getDay() + 6) % 7)), cells = Array.from({ length: 42 }, (_, i) => plus(first, i)).filter((d, i, a) => i < 35 || a[35].slice(0, 7) === month);
  const boxed = (cls, x, open) => (x.reel ? h("div", { className: cls }, open("open"), wayMark(c, x.reel)) : open(cls)); // a video also says how it is made
  const chip = (x) => boxed(`chip k-${x.type} ${mark(x)}`, x, (cls) => h("button", { className: cls, title: `${x.ad ? named(TYPE[x.type], x.ad) : TYPE[x.type] ?? "Marketing Hub"}: ${x.title}. ${late(x) ? "Late. " : ""}${x.state}`, draggable: !!x.move && !x.done && !x.sent, ondragstart: (e) => { held = x; e.dataTransfer.effectAllowed = "move"; }, onclick: act(x.open) }, h("b", null, named(TYPE[x.type] ?? "Hub", x.ad)), h("span", null, x.title)));
  const cell = (d) => {
    const el = h("div", { className: `cell${d.slice(0, 7) !== month ? " out" : ""}${d === now ? " today" : ""}`, ondragover: (e) => { if (held && d >= now) { e.preventDefault(); el.classList.add("drop"); } }, ondragleave: () => el.classList.remove("drop"), ondrop: act(async (e) => { e.preventDefault(); const x = held; held = null; if (!x || x.date === d) return c.draw(); await x.move(d); await c.refresh(true); toast(`Moved to ${long(d)}.`, "Undo", act(async () => { await x.move(x.date); await c.refresh(true); })); }) },
      h("button", { className: "num", ariaLabel: `Add something on ${long(d)}`, disabled: d < now, onclick: () => newItem(c, d) }, Number(d.slice(8))), fest.get(d)?.map((x) => h("button", { className: "fest", onclick: () => c.go("plan/days") }, x.name)), (by.get(d) ?? []).map(chip));
    return el;
  };
  const line = (x) => boxed(`agenda k-${x.type}`, x, (cls) => h("button", { className: cls, onclick: act(x.open) }, h("span", { className: "tag" }, named(TYPE[x.type] ?? "Hub", x.ad)), h("span", { className: "grow" }, h("b", null, x.title), h("span", { className: `small block ${late(x) ? "err" : x.done || x.sent || x.ready || (x.reel && canEdit(x.reel)) ? "ok" : "soft"}` }, late(x) ? `Late. ${x.state}` : x.sent && !x.done ? "In Marketing Hub" : x.state))));
  const list = [...new Set([...by.keys(), ...fest.keys()])].filter((d) => d.slice(0, 7) === month).sort();
  const jobs = s.posts.filter((p) => s.jobs[`post:${p.id}`]), made = sums(all.filter((x) => x.reel && !x.done && x.date?.slice(0, 7) === month).map((x) => x.reel));
  return [...head,
    !s.hub.on ? h("section", { className: "card row" }, h("span", { className: "grow" }, h("b", null, "Schedule and post by itself"), h("span", { className: "soft small block" }, "Connect Marketing Hub once. It posts to Facebook and Instagram.")), h("button", { className: "btn", onclick: act(connect) }, "Connect")) : !s.hub.linked ? h("section", { className: "card row" }, h("span", { className: "grow" }, `${s.profile.name} is not linked to a Marketing Hub client.`), h("button", { className: "btn", onclick: () => c.go("plan/clients") }, "Choose the client")) : s.hub.look ? h("section", { className: "card row" }, h("span", { className: "grow" }, h("b", null, LOOK), h("span", { className: "soft small block" }, TICK)), h("button", { className: "btn", onclick: act(connect) }, "Connect again")) : s.hub.error ? h("p", { className: "warn" }, s.hub.error) : null,
    ...jobs.map((p) => h("section", { className: "card" }, h("b", null, p.title), working(c, `post:${p.id}`))),
    h("section", { className: "card cal" }, h("div", { className: "row" }, h("h2", { className: "grow" }, new Date(start + "T00:00").toLocaleDateString("en-IN", { month: "long", year: "numeric" })), month !== now.slice(0, 7) ? h("button", { className: "btn link", onclick: () => { month = now.slice(0, 7); c.draw(); } }, "Today") : null, h("button", { className: "btn", ariaLabel: "Month before", onclick: () => { move(-1); c.draw(); } }, "‹"), h("button", { className: "btn", ariaLabel: "Next month", onclick: () => { move(1); c.draw(); } }, "›")),
      made.length ? h("p", { className: "sums" }, made) : null,
      h("div", { className: "month" }, ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => h("span", { className: "wd" }, d)), cells.map(cell)),
      h("div", { className: "days" }, list.length ? list.map((d) => h("div", { className: "field" }, h("h3", { className: d === now ? "accent" : "" }, d === now ? `Today, ${long(d)}` : long(d)), fest.get(d)?.map((x) => h("button", { className: "fest", onclick: () => c.go("plan/days") }, x.name)), (by.get(d) ?? []).map(line))) : h("p", { className: "soft" }, "Nothing planned this month."))),
    loose.length ? h("section", { className: "card" }, h("h2", null, `No date yet (${loose.length})`), loose.slice(0, 12).map(line), loose.length > 12 ? h("p", { className: "soft small" }, `And ${loose.length - 12} more.`) : null) : null];
}
let held = null;

const ADS = ["reel", "picture", "carousel"];
/** Pick the kind, say what it is about, give it a day. */
export function newItem(c, date = "", from = {}) {
  let type = from.type ?? (from.topic ? "reel" : "carousel"), way = from.way ?? (from.form === "talk" ? "film" : c.s.profile.way); const how = wayField("newitem", way, (k) => { way = k; fit(); }), topic = h("textarea", { rows: 2, value: from.topic ?? "", maxLength: 300, placeholder: "One situation or one question your customer has" }), d = h("input", { type: "date", min: today(), value: date });
  const kinds = Object.entries(TYPE).map(([k, t]) => [k, h("label", null, h("input", { type: "radio", name: "kind", checked: k === type, onchange: () => { type = k; fit(); } }), h("span", null, h("b", null, t), h("span", { className: "soft small block" }, WHAT[k])))]);
  // Only a Reel, a picture and a carousel can be an ad.
  const goal = purpose(c.s, from.ad, (ad) => { for (const [k, e] of kinds) e.hidden = ad && !ADS.includes(k); if (ad && !ADS.includes(type)) { type = "reel"; kinds[0][1].querySelector("input").checked = true; } fit(); dated.textContent = ad ? "Start it on" : "Post it on"; }), about = h("span", null, from.ad ? "Which problem does it start with?" : "What is it about?"), dated = h("span", null, from.ad ? "Start it on" : "Post it on");
  if (from.ad) for (const [k, e] of kinds) e.hidden = !ADS.includes(k);
  // A script that is written already goes in here, for a Reel and for an ad. It becomes the Reel at once, on its date.
  let draw = c.s.draw; const drawn = drawField("itemdraw", draw, (k) => { draw = k; }), { mine, own } = ownBox(() => fit()), has = () => type === "reel" && own.open;
  const main = h("button", { className: "btn main", onclick: (e) => (has() ? take : save(true))(e) }), later = h("button", { className: "btn", onclick: (e) => save(false)(e) }, "Only plan it");
  let look = ""; const looks = h("details", null, h("summary", null, "Element style"), h("p", { className: "soft small" }, "One style for the whole post. Leave it to the app, or choose."), lookTiles(c, "", (k) => { look = k; }, true));
  const fit = () => { looks.hidden = !drawnTypes.includes(type); how.hidden = own.hidden = type !== "reel"; drawn.hidden = !has() || way !== "voice"; later.hidden = has(); main.textContent = has() ? "Use my script" : c.s.ai ? "Write it" : "Start it"; topic.placeholder = has() ? "Empty: the first line of your script" : "One situation or one question your customer has"; about.textContent = has() ? "A name for it, if you like" : goal.ad() ? "Which problem does it start with?" : "What is it about?"; };
  const take = act(async () => { if (!mine.value.trim()) return mine.focus(); const { ids } = await call(`/api/profiles/${c.s.profile.id}/reels`, { ...from, topic: topic.value, date: d.value, way, draw, ad: goal.ad(), script: mine.value }); if (d.value) month = d.value.slice(0, 7); c.dlg().close(); await c.go(`reels/${ids[0]}`, "script"); });
  const save = (write) => act(async () => {
    if (!topic.value.trim()) return topic.focus();
    const ad = goal.ad();
    if (type === "reel" && ad && write) { const { ids } = await call(`/api/profiles/${c.s.profile.id}/reels`, { ...from, topic: topic.value, date: d.value, way, ad, write }); if (d.value) month = d.value.slice(0, 7); c.dlg().close(); return c.go(`open/r${ids[0]}`); }
    if (type === "reel" && write) { c.dlg().close(); return newReel(c, { ...from, topic: topic.value, date: d.value, way }); }
    if (type === "reel") { await call(`/api/profiles/${c.s.profile.id}/reels`, { ...from, topic: topic.value, date: d.value, way, ad }); if (d.value) month = d.value.slice(0, 7); c.dlg().close(); await c.refresh(true); return toast(d.value ? "Added to your calendar." : "Saved in Write. It has no date yet."); }
    const { items: [x] } = await call(`/api/profiles/${c.s.profile.id}/items`, { list: [{ type, topic: topic.value, date: d.value, ad, look }] });
    if (d.value) month = d.value.slice(0, 7);
    try { if (write) await call(`/api/posts/${x.id}/write`, {}); } finally { c.dlg().close(); if (write) await c.go(`open/p${x.id}`); else await c.refresh(true); }
    if (!write) toast("Added to your calendar.");
  });
  c.openDialog(h("h2", null, "New content"), h("fieldset", { className: "field" }, h("legend", null, "What is it for?"), goal.pick), h("fieldset", { className: "field" }, h("legend", null, "What kind?"), h("div", { className: "kinds" }, kinds.map((x) => x[1]))), how, own, drawn,
    h("label", { className: "field" }, about, topic), looks, goal.more, h("label", { className: "field" }, dated, d),
    h("div", { className: "row" }, main, later));
  fit();
}
/** A planned item that is not written yet. */
export function planForm(c, p) {
  const f = {}, url = `/api/posts/${p.id}`, save = () => call(url, { due: f.date.value, topic: f.topic.value, type: f.type.value });
  if (c.s.jobs[`post:${p.id}`]?.busy) return h("section", { className: "card" }, h("h2", null, p.title), working(c, `post:${p.id}`));
  return h("section", { className: "card" }, h("h2", null, p.title), working(c, `post:${p.id}`), h("label", { className: "field" }, h("span", null, "What is it about?"), (f.topic = h("textarea", { rows: 3, maxLength: 300, value: p.topic || p.title }))), h("div", { className: "two-in" }, h("label", { className: "field" }, h("span", null, "What kind?"), (f.type = h("select", null, Object.entries(TYPE).filter(([k]) => k !== "reel" && (!p.ad || ADS.includes(k))).map(([k, t]) => h("option", { value: k, selected: k === p.type }, t))))), h("label", { className: "field" }, h("span", null, p.ad ? "Start it on" : "Post it on"), (f.date = h("input", { type: "date", value: p.due })))), p.ad ? aboutAd(c, "posts", p) : null,
    h("div", { className: "row" }, h("button", { className: "btn main", onclick: act(async () => { await save(); await call(url + "/write", {}); await c.refresh(true); }) }, c.s.ai ? "Write it" : "Start it"), h("button", { className: "btn", onclick: act(async () => { await save(); await c.refresh(true); toast("Saved."); }) }, "Save")));
}
/** Fills the coming weeks with a mix. Nothing is written or made until it is asked for. */
export function fill(c) {
  const { s } = c, on = new Set(["reel", "carousel", "picture", "story", "text"]), num = (v, max) => h("input", { type: "number", min: 1, max, value: v }), week = num(s.profile.weekly, 7), weeks = num(2, 4), from = h("input", { type: "date", min: today(), value: plus(today(), 1) }), focus = h("input", { type: "text", maxLength: 300, placeholder: "Example: clinic owners before New Year" }), out = h("div", { className: "field" });
  const find = h("button", { className: "btn main", onclick: act(async () => {
    find.textContent = s.ai ? "Choosing topics, about a minute" : "Choosing topics";
    try {
      const k = Math.min(7, Math.max(1, +week.value || 3)), { items: got } = await call(`/api/profiles/${s.profile.id}/mix`, { n: k * Math.min(4, Math.max(1, +weeks.value || 1)), types: [...on], focus: focus.value });
      if (!got.length) return out.replaceChildren(h("p", { className: "soft" }, "No unused ideas are left. Study a new reference first."));
      const taken = new Set(items(c).map((x) => x.date)), rows = got.map((x, i) => { let d = plus(from.value || today(), Math.floor((i * 7) / k)); while (taken.has(d)) d = plus(d, 1); taken.add(d); return { ...x, date: d, on: true, ...(x.type === "reel" ? { way: x.form === "talk" ? "film" : s.profile.way } : {}) }; });
      const add = h("button", { className: "btn main", onclick: act(async () => { const list = rows.filter((x) => x.on); if (!list.length) return toast("Tick at least one."); await call(`/api/profiles/${s.profile.id}/items`, { list }); c.dlg().close(); month = list[0].date.slice(0, 7); await c.refresh(true); await c.go("plan"); toast(`${list.length} added to your calendar.`); }) }, "Add these");
      out.replaceChildren(...rows.map((x, i) => h("div", { className: "pickrow" }, h("input", { type: "checkbox", checked: true, ariaLabel: `Use: ${x.topic}`, onchange: (e) => { x.on = e.target.checked; } }), h("div", { className: "field" }, h("span", { className: "tag" }, x.form ? `${TYPE[x.type]}, ${formName(c, x.form)}` : TYPE[x.type]), h("textarea", { rows: 2, value: x.topic, ariaLabel: "Topic", onchange: (e) => { x.topic = e.target.value; } }), h("span", { className: "soft small" }, x.why), x.type === "reel" ? wayPick(`plan${i}`, x.way, (k) => { x.way = k; }) : null, h("input", { type: "date", value: x.date, ariaLabel: "Date", onchange: (e) => { x.date = e.target.value; } })))), h("div", { className: "row" }, add));
    } finally { const there = !!out.querySelector(".pickrow"); find.textContent = there ? "Find topics again" : "Find topics"; find.classList.toggle("main", !there); } // then the button below is the main one
  }) }, "Find topics");
  c.openDialog(h("h2", null, "Plan ahead"), h("fieldset", { className: "field" }, h("legend", null, "Mix these"), h("div", { className: "ticks" }, Object.entries(TYPE).map(([k, t]) => h("label", { className: "row tick" }, h("input", { type: "checkbox", checked: on.has(k), onchange: (e) => { e.target.checked ? on.add(k) : on.delete(k); } }), h("span", null, t))))),
    h("div", { className: "plan-nums" }, h("label", { className: "field" }, h("span", null, "Each week"), week), h("label", { className: "field" }, h("span", null, "Weeks"), weeks), h("label", { className: "field" }, h("span", null, "Starting"), from)), s.ai ? h("label", { className: "field" }, h("span", null, "Anything special?"), focus) : h("p", { className: "soft" }, "Claude is off, so this uses the best unused ideas from your references."), h("div", { className: "row" }, find), out);
}
