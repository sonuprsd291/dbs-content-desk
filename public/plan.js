import { act, call, h, icon, toast } from "./common.js";
import { pickFile, thumbUrl } from "./brand.js";

const day = (d, y) => new Date(d + "T00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(y ? { year: "numeric" } : {}) });
const month = (d) => new Date(d + "T00:00").toLocaleDateString("en-IN", { month: "long", year: "numeric" });
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

/** The products card on the Brand page. */
export function productsCard(c) {
  const { s } = c, id = s.profile.id;
  const form = (q) => {
    let photo = q?.photo ?? ""; const f = {}, pic = h("div", { className: "row" });
    const box = (k, label, hint, area) => h("label", { className: "field" }, h("span", null, label), (f[k] = h(area ? "textarea" : "input", { ...(area ? { rows: 2 } : { type: "text" }), value: q?.[k] ?? "", placeholder: hint })));
    const paint = () => pic.replaceChildren(photo ? h("img", { className: "pic", src: thumbUrl(id, photo), alt: "" }) : "", h("button", { className: "btn", type: "button", onclick: act(async () => { const x = await pickFile(c, "photo"); if (x) { photo = x; paint(); } }) }, photo ? "Change photo" : "Choose its photo"));
    paint();
    return h("div", { className: "field" }, box("name", "Name", "Laptop battery change"), box("worry", "What do customers ask or worry about?", "Will a new battery last?", true), box("what", "What do you tell them?", "We test the battery in front of you and give a written warranty", true), h("div", { className: "field" }, h("span", null, "Photo"), pic),
      h("div", { className: "row" }, h("button", { className: "btn", type: "button", onclick: act(async () => { await call(q ? `/api/products/${q.id}` : `/api/profiles/${id}/products`, { name: f.name.value, worry: f.worry.value, what: f.what.value, photo }); document.activeElement?.blur(); await c.refresh(true); toast("Saved."); }) }, q ? "Save" : "Add"),
        q ? h("button", { className: "btn link", type: "button", onclick: act(async () => { await call(`/api/products/${q.id}/remove`, {}); await c.refresh(true); toast("Removed."); }) }, "Remove") : null));
  };
  const miss = (q) => (!q.worry || !q.what ? "Finish the words" : !q.photo ? "Add its photo" : "");
  return h("section", { className: "card", id: "b-products" }, h("h2", null, `Products to promote${s.products.length ? ` (${s.products.length})` : ""}`), h("p", { className: "soft" }, "The Plan page links each festival and special day to one of these."),
    s.products.map((q) => h("details", { className: "ref" }, h("summary", null, h("span", { className: "grow" }, q.name), miss(q) ? h("span", { className: "warn small" }, miss(q)) : null), form(q))),
    h("details", { className: "ref", open: !s.products.length }, h("summary", null, icon("ask"), "Add a product or service"), form()));
}

export function planView(c) {
  const { s } = c, id = s.profile.id, all = s.plan.items, on = all.filter((x) => x.on), off = all.filter((x) => !x.on);
  const set = (key, b, text) => act(async () => { await call(`/api/profiles/${id}/day`, { key, ...b }); await c.refresh(true); if (text) toast(text); });
  const toProducts = () => { c.go("brand"); document.getElementById("b-products")?.scrollIntoView({ block: "start" }); };
  const when = (x) => `${day(x.date)}${x.or ? ` or ${day(x.or)}` : ""}`;
  const status = (x) => {
    const p = x.post;
    if (p && p.status !== "dropped") return p.status === "posted" ? h("span", { className: "ok small" }, "Posted") : p.status === "kept" ? h("span", { className: "ok small" }, "Ready to post") : h("button", { className: "btn", onclick: () => c.go("check") }, p.render === "ready" ? "Check the post" : "Being made");
    if (x.need) return h("button", { className: "btn", onclick: toProducts }, x.need === "photo" ? "Add its photo" : "Finish the product");
    if (!s.brand.ready) return null;
    return h("button", { className: "btn", onclick: set(x.key, { make: true }, "Your post is being made.") }, p ? "Make it again" : "Make it now");
  };
  const note = (x) => (x.post && x.post.status !== "dropped" ? "" : x.post ? "You dropped this one." : !s.brand.ready || x.need ? "" : x.make_on <= today() ? "It is made next." : `Made by itself on ${day(x.make_on)}.`);
  const row = (x) => h("article", { className: "day" }, h("div", { className: "date" }, h("b", null, x.date.slice(8)), h("span", null, new Date(x.date + "T00:00").toLocaleDateString("en-IN", { month: "short" }))),
    h("div", { className: "field" }, h("div", null, h("h3", null, x.name), h("p", { className: "soft small" }, `Post it ${x.post_on === today() ? "today" : `on ${day(x.post_on)}`}${x.or ? `. Some calendars say ${day(x.or)}` : x.unsure ? ". Check this date nearer the day" : ""}`)),
      x.hook ? h("p", { className: "hook" }, x.hook) : null, note(x) ? h("p", { className: "soft small" }, note(x)) : null,
      h("div", { className: "row" }, status(x),
        s.products.length > 1 && !(x.post && x.post.status !== "dropped") ? h("select", { ariaLabel: `Product for ${x.name}`, onchange: (e) => set(x.key, { product: e.target.value })() }, s.products.map((q) => h("option", { value: q.id, selected: q.id === x.product }, q.name))) : null,
        s.products.length && s.brand.ready ? h("button", { className: "btn link", onclick: act(async () => { await call(`/api/profiles/${id}/day`, { key: x.key, talk: true }); await c.refresh(true); c.go("answer"); }) }, "Talk about it") : null,
        x.post ? null : h("button", { className: "btn link", onclick: act(async () => { await call(`/api/profiles/${id}/day`, { key: x.key, on: false }); await c.refresh(true); toast(`${x.name} is off.`, "Undo", set(x.key, { on: true })); }) }, "Not for us"))));
  const months = []; for (const x of on) { const m = month(x.date); if (months.at(-1)?.m !== m) months.push({ m, rows: [] }); months.at(-1).rows.push(x); }
  const head = !s.products.length ? h("section", { className: "card" }, h("h2", null, "First, what do you want to promote?"), h("p", { className: "soft" }, "Add your products or services once. Every day below then gets a post about one of them."), h("div", { className: "row" }, h("button", { className: "btn main", onclick: toProducts }, "Add a product")))
    : !s.brand.ready ? h("section", { className: "card" }, h("h2", null, "The plan is ready, the brand is not"), h("p", { className: "soft" }, `Still needed: ${s.brand.steps.filter((x) => !x.ok).map((x) => x.need.toLowerCase()).join(", ")}. Then these posts are made by themselves.`), h("div", { className: "row" }, h("button", { className: "btn main", onclick: () => c.go("brand") }, "Finish the brand"))) : null;
  const small = (x) => h("div", { className: "row off" }, h("span", { className: "grow" }, h("b", null, x.name), h("span", { className: "soft small" }, `  ${when(x)}`)), x.quiet ? h("span", { className: "soft small" }, "No selling on this day") : h("button", { className: "btn link", onclick: set(x.key, { on: true }, `${x.name} is in your plan.`) }, "Add"));
  return [h("h1", null, "Plan"), h("p", { className: "soft" }, `${on.length} Indian and world days that fit ${s.profile.name}, for the next 12 months. Each post is made 3 weeks early and waits in Check.`), head,
    ...months.map((g) => h("section", { className: "card" }, h("h2", null, g.m), g.rows.map(row))),
    h("section", { className: "card" }, h("details", null, h("summary", null, `Other days (${off.length})`), h("p", { className: "soft small" }, "Left out because they do not match what you sell or who you sell to."), off.map(small))),
    s.plan.short ? h("p", { className: "soft small" }, `Festivals that move each year are only listed up to December ${s.plan.knownTo}.`) : null];
}
