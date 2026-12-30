// The editing style of a video that somebody films: what is chosen now, and the window with a small moving picture of every style.
import { act, call, h, icon, toast } from "./common.js";
const AUTO = { k: "auto", t: "Choose for me", line: "The app looks at your clips and picks the style that fits." }, BRAND = { k: "brand", t: "Your brand's own look", line: "The colours, scenes and movement of your brand." };
const FOR_AD = "As an ad it also shows your brand from the first second, your offer, and where to press.";
const of = (c, k) => [AUTO, BRAND, ...c.s.styles].find((x) => x.k === k) ?? AUTO;
const calmer = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** A small film of the style. It plays while it is seen, and stands still for people who want less movement. */
const film = (k) => { const v = h("video", { muted: true, loop: true, playsInline: true, preload: "none", poster: `/styles/${k}.jpg`, tabIndex: -1, ariaHidden: "true" }); v.muted = true; if (!calmer()) { const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { if (!v.src) v.src = `/styles/${k}.mp4`; v.play().catch(() => {}); } else v.pause(); }, { threshold: 0.35 }); o.observe(v); } return v; };
/** What stands on the page: the style, one line about it, and the button to change it. */
export function styleCard(c, r, busy) {
  const x = r.style; if (!x || r.stage === "posted") return null; const made = x.now, talk = x.talk ?? true, usual = x.usual[talk ? "talk" : "quiet"], pick = x.pick || usual, auto = pick === "auto", k = made && !r.video?.stale ? made : auto ? x.auto?.key ?? "auto" : pick, now = of(c, k);
  const why = r.video?.why ?? "", line = auto && x.auto && k !== "auto" ? `Chosen for you, because ${made && why ? why : x.auto.why}. ${now.line}` : now.line;
  return h("section", { className: "card stylenow" }, k === "auto" || k === "brand" ? h("span", { className: "glyph" }, icon("clip")) : film(k), h("div", { className: "grow" }, h("p", { className: "soft small" }, "Editing style"), h("h2", null, now.t), h("p", { className: "soft" }, line), x.ad && k !== "brand" ? h("p", { className: "soft" }, FOR_AD) : null, k === "brand" ? null : x.ad?.map((t) => h("p", { className: "note" }, t))), h("button", { className: "btn", disabled: busy, onclick: () => styleWindow(c, r) }, "Change style"));
}
function styleWindow(c, r) {
  const x = r.style, usualNow = () => x.usual[talk ? "talk" : "quiet"]; let talk = x.talk ?? true, pick = x.pick || usualNow();
  const list = h("div", { className: "styles", role: "radiogroup", ariaLabel: "Editing style" }), keep = h("input", { type: "checkbox" }), go = h("button", { className: "btn main" }, r.video?.at || r.video?.items?.length ? "Make it in this style" : "Use this style");
  const one = (y, pic) => { const no = x.no[y.k]; return h("label", { className: `style${no ? " no" : ""}` }, h("input", { type: "radio", name: "style", value: y.k, checked: pick === y.k, disabled: !!no, onchange: () => { pick = y.k; } }), pic, h("span", { className: "about" }, h("b", null, y.t), h("span", { className: "soft small block" }, no ?? y.line))); };
  const draw = () => { const fits = c.s.styles.filter((y) => y.talk === talk); if (!["auto", "brand"].includes(pick) && !fits.some((y) => y.k === pick)) pick = "auto";
    list.replaceChildren(one({ ...AUTO, line: x.auto && x.talk === talk ? `${of(c, x.auto.key).t} fits here, because ${x.auto.why}.` : AUTO.line }, null), ...fits.map((y) => one(y, film(y.k))), one(BRAND, null)); };
  const ask = x.talk === null ? h("fieldset", { className: "field" }, h("legend", null, "Are you talking in this video?"), h("div", { className: "seg", role: "radiogroup" }, [[true, "Yes, I talk"], [false, "No, only pictures"]].map(([v, t]) => h("label", null, h("input", { type: "radio", name: "talk", checked: talk === v, onchange: () => { talk = v; draw(); } }), h("span", null, t))))) : null;
  go.onclick = act(async () => { const { making } = await call(`/api/reels/${r.id}/video`, { style: pick, usual: keep.checked }); c.dlg().close(); await c.refresh(true); toast(making ? "Making your video in this style." : `${of(c, pick).t} is chosen.`); });
  draw(); c.openDialog(h("h2", null, "Editing style"), x.ad ? h("p", { className: "soft" }, FOR_AD) : null, ask, list, h("label", { className: "row tick" }, keep, h("span", { className: "grow" }, `Use this for every video of ${c.s.profile.name}`)), h("div", { className: "row stick" }, go, h("button", { className: "btn", onclick: () => c.dlg().close() }, "Cancel"))); c.dlg().classList.add("wide");
}
