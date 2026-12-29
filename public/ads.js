// The parts of the screen that only an ad has: what it should bring, its words for Ads Manager, the openings to test, and what it cost.
import { act, call, h, icon, toast } from "./common.js";
export const GOAL = { messages: "Messages", leads: "Enquiries", sales: "Sales", visits: "Website visits", reach: "New people" };
/** Names that depend on it: "Reel" and "Reel ad". */
export const named = (type, ad) => (ad ? `${type} ad` : type);
const start = (s) => ({ goal: { leads: "messages", sales: "sales", reach: "reach" }[s.profile.goal] ?? "messages", offer: "", who: "", proof: "" });
const line = (v, k, label, place, save) => h("label", { className: "field" }, h("span", null, label), h("textarea", { rows: 2, maxLength: 400, value: v[k] ?? "", placeholder: place, oninput: (e) => { v[k] = e.target.value; }, onchange: save }));
/** Goal, offer, and folded away who it is for and what proves it. */
export function adFields(v, save) {
  return [h("label", { className: "field" }, h("span", null, "What should it bring?"), h("select", { onchange: (e) => { v.goal = e.target.value; save?.(); } }, Object.entries(GOAL).map(([k, t]) => h("option", { value: k, selected: k === v.goal }, t)))),
    line(v, "offer", "What do you offer?", "Example: free first check, answer the same day", save),
    h("details", null, h("summary", null, "Who it is for, and proof"), h("div", { className: "field" }, line(v, "who", "Who should stop?", "Empty means the people on your Brand page", save), line(v, "proof", "What proves it?", "A real number, a case or a guarantee", save)))];
}
/** Organic or ad, for the window where something new starts. `ad()` gives the ad, or null. */
export function purpose(s, first, changed) {
  let on = !!first; const v = { ...start(s), ...first }, more = h("div", { className: "field gap", hidden: !on }, adFields(v));
  const pick = h("div", { className: "seg", role: "radiogroup", ariaLabel: "What is it for?" }, [[false, "Organic"], [true, "Ad"]].map(([k, t]) => h("label", null, h("input", { type: "radio", name: "purpose", checked: k === on, onchange: () => { on = k; more.hidden = !k; changed(k); } }), h("span", null, t))));
  return { pick, more, ad: () => (on ? v : null) };
}

const copy = (get) => act(async () => { await navigator.clipboard.writeText(get()); toast("Copied."); });
const url = (kind, r) => `/api/${kind}/${r.id}`;
/** The words that stand around the ad. Each can be changed here and copied into Ads Manager. */
export function wordsCard(c, kind, r) {
  const ad = r.ad, g = c.s.goals[ad.goal], keep = (b) => act(async () => { await call(url(kind, r) + "/ad", b); await c.refresh(); });
  const list = (k, label, rows, most) => { const all = ad[k].length ? [...ad[k]] : [""]; return h("div", { className: "field" }, h("h3", null, label), all.map((t, i) => {
    const note = h("span", { className: "soft small" }), box = h("textarea", { rows, value: t, ariaLabel: `${label} ${i + 1}`, oninput: () => say(), onchange: () => { all[i] = box.value; keep({ [k]: all })(); } }), say = () => { note.textContent = box.value.length > most ? `${box.value.length} letters. Only the first ${most} always show.` : ""; }; say();
    return h("div", { className: "adline" }, box, h("button", { className: "btn", ariaLabel: `Copy ${label.toLowerCase()} ${i + 1}`, onclick: copy(() => box.value) }, "Copy"), note);
  })); };
  return h("section", { className: "card" }, h("h2", null, "Words for the ad"), list("texts", "Main text", 4, 125), list("headlines", "Headline", 1, 40),
    h("p", { className: "soft" }, `In Ads Manager choose ${g.pick}, and the button “${g.button}”.`), ad.texts.length > 1 ? h("p", { className: "soft small" }, "Add all of them. Meta shows each person the one that fits.") : null);
}
const money = (n) => "₹" + Math.round(n).toLocaleString("en-IN");
/** What one enquiry cost, or an empty text while a number is missing. */
export const costText = (r) => (r.ad?.spend == null || r.leads == null ? "" : r.leads ? `${money(r.ad.spend / r.leads)} for each enquiry` : `${money(r.ad.spend)} spent, no enquiries`);
/** The same ad with other first words. Running them side by side shows which one brings the cheapest enquiry. */
export function openingsCard(c, kind, r, first) {
  const { s } = c, all = kind === "reels" ? s.reels : s.posts, k = kind === "reels" ? "r" : "p", root = r.ad.of ? all.find((x) => x.id === r.ad.of) : r, video = kind === "reels";
  if (r.ad.of) return h("section", { className: "card" }, h("h2", null, "Another opening"), h("p", { className: "soft" }, "Only the first words differ from the first version. Run them together, with the same budget."), root ? h("div", { className: "row" }, h("button", { className: "btn", onclick: () => c.go(`open/${k}${root.id}`) }, "Open the first version")) : null);
  const list = r.ad.openings.map((x) => ({ ...x })), made = all.filter((x) => x.ad?.of === r.id), known = [r, ...made].filter((x) => x.ad.spend && x.leads), best = known.length > 1 ? known.reduce((a, x) => (x.ad.spend / x.leads < a.ad.spend / a.leads ? x : a)) : null;
  const result = (x) => { const t = x && costText(x); return t ? h("span", { className: x === best ? "ok small" : "soft small" }, x === best ? `${t}, the cheapest` : t) : null; };
  const save = () => call(url(kind, r) + "/ad", { openings: list });
  if (!list.length && !made.length) return null;
  return h("section", { className: "card" }, h("h2", null, "Openings to test"), h("p", { className: "soft" }, "The first words decide what an ad costs. Make 1 or 2 more versions and run them together."),
    h("div", { className: "opening" }, h("b", null, first || "This one"), h("span", { className: "soft small" }, "In this version"), result(r)),
    list.map((x, i) => {
      const twin = made.find((y) => y.ad.opening === x.screen); if (twin) return h("div", { className: "opening" }, h("b", null, x.screen), result(twin), h("div", { className: "row" }, h("button", { className: "btn", onclick: () => c.go(`open/${k}${twin.id}`) }, "Open this version")));
      const box = (key, label) => h("label", { className: "field" }, h("span", null, label), h("input", { type: "text", value: x[key], maxLength: key === "line" ? 300 : 120, oninput: (e) => { x[key] = e.target.value; }, onchange: act(save) }));
      return h("details", { className: "opening" }, h("summary", null, h("span", null, h("b", null, x.screen.replace(/\[ADD:\s*([^\]]*)\]/g, "Write it: $1")), x.why ? h("span", { className: "soft small block" }, `For ${x.why.replace(/^for /i, "")}`) : null)), h("div", { className: "field" }, box("screen", "First words on screen"), video ? box("line", "First sentence") : null,
        h("div", { className: "row" }, h("button", { className: "btn", onclick: act(async () => { await save(); const { id } = await call(url(kind, r) + "/opening", { n: i }); await c.refresh(true); await c.go(`open/${k}${id}`); toast("This version is ready to check."); }) }, "Make this version"))));
    }));
}
/** How to get it running. The app never starts an ad and never spends money. */
export const runCard = (c, r) => h("section", { className: "card" }, h("h2", null, "Run it"), h("ol", { className: "how-to" }, ["Download the file.", `Open Meta Ads Manager and choose ${c.s.goals[r.ad.goal].pick}.`, "Add the file and the words below.", "Set your budget there, then come back and press It is running."].map((t) => h("li", null, t))), h("div", { className: "row" }, h("a", { className: "btn", href: "https://adsmanager.facebook.com/", target: "_blank", rel: "noreferrer" }, "Open Ads Manager")));
/** Money spent, for the results. */
export const spendField = (c, kind, r) => h("label", { className: "field" }, h("span", null, "Spent (₹)"), h("input", { type: "text", inputMode: "numeric", value: r.ad.spend ?? "", onchange: act(async (e) => { await call(url(kind, r) + "/ad", { spend: e.target.value }); toast("Saved."); await c.refresh(true); }) }));
/** Goal and offer of an ad that is there. A script that is written stays as it is. */
export function aboutAd(c, kind, r, written) { const v = { ...r.ad }, save = act(async () => { const { goal, offer, who, proof } = v; await call(url(kind, r) + "/ad", { goal, offer, who, proof }); toast(written ? "Saved. Write it again to use this in the words." : "Saved."); await c.refresh(); }); return adFields(v, save); }
