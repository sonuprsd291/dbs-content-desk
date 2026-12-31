// The two steps of a drawn post between its topic and the last check: the words, then the design. The same way as a Reel.
import { act, call, calm, h, toast, working } from "./common.js";
import { pickFile, thumbUrl } from "./brand.js";
import { blankForm, blanksOf } from "./reels.js";

export const drawnTypes = ["carousel", "picture", "story"];
export const isDrawn = (p) => drawnTypes.includes(p.type) && !p.answer_id;
const wordOf = (p) => (p.type === "story" ? "Frame" : "Slide"), nameAt = (p, i) => (p.type === "picture" ? "Words on the picture" : `${wordOf(p)} ${i + 1}`);
/** All pictures and clips of a post, in order. */
export const slideFiles = (p) => p.files.filter((f) => /\.(png|mp4)$/.test(f));
export const slidePic = (f, alt, base = "/media/", play = false) => (f.endsWith(".mp4") ? h("video", { src: base + f, poster: base + f.replace(/mp4$/, "jpg"), controls: !play, autoplay: play, muted: true, loop: true, playsInline: true, preload: play ? "auto" : "none", ariaLabel: alt }) : h("img", { src: base + f, alt }));
const needs = (c, k) => c.s.posters.find((x) => x.k === k)?.rows ?? 0;
/** Moves a post to one of its steps. */
export const toStep = (c, p, step) => act(async () => { await call(`/api/posts/${p.id}`, { step }); await c.refresh(true); scrollTo(0, 0); });

/** "Ask for a change", in your own words. Claude does it. */
function askBox(c, p, example) {
  if (!c.s.ai || !p.topic) return null; const how = h("input", { type: "text", maxLength: 1000, placeholder: example, ariaLabel: "Ask for a change" });
  return h("section", { className: "card" }, h("h2", null, "Ask for a change"), how, h("div", { className: "row" }, h("button", { className: "btn", onclick: act(async () => { if (!how.value.trim()) return how.focus(); await call(`/api/posts/${p.id}/write`, { how: how.value }); how.blur(); await c.refresh(true); }) }, "Change it")));
}
export function wordsStep(c, p) {
  if (c.s.jobs[`post:${p.id}`]?.busy) return [h("section", { className: "card" }, working(c, `post:${p.id}`))];
  const put = async (fill) => { const x = JSON.parse(JSON.stringify({ slides: p.slides, design: p.design, caption: p.caption, body: p.body })), go = (v) => (typeof v === "string" ? fill(v) : Array.isArray(v) ? v.map(go) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, y]) => [k, go(y)])) : v); const n = go(x); await call(`/api/posts/${p.id}`, { ...n, title: n.slides[0] }); };
  const small = p.design.flatMap((d) => [d.sub, ...(needs(c, d.style) ? d.rows.flatMap((r) => [r.text, r.value]) : [])]), gaps = blanksOf([...p.slides, ...small, p.caption, p.body].join("\n"));
  const caption = h("textarea", { value: p.caption, rows: 7, maxLength: 2200 }), body = h("textarea", { value: p.body, rows: 4, maxLength: 20000 }), line = (o, k, label, max) => h("input", { type: "text", value: o[k], maxLength: max, ariaLabel: label, placeholder: label, oninput: (e) => { o[k] = e.target.value; } });
  const design = JSON.parse(JSON.stringify(p.design)), slides = p.slides.map((t, i) => h("textarea", { value: t, rows: 2, maxLength: 400, ariaLabel: nameAt(p, i) }));
  const fields = slides.map((x, i) => { const d = design[i]; return h("div", { className: "field" }, h("span", null, nameAt(p, i)), x, d ? [d.sub ? line(d, "sub", "Small line", 200) : null, needs(c, d.style) ? d.rows.map((r, j) => h("div", { className: "row pairline" }, line(r, "text", `Line ${j + 1}`, 160), r.value ? line(r, "value", `Line ${j + 1}, right side`, 90) : null)) : null] : null); });
  const save = async () => { const list = slides.map((x) => x.value); await call(`/api/posts/${p.id}`, { slides: list, design, title: list.find((x) => x.trim()) ?? "", ...(p.ad ? {} : { caption: caption.value }), ...(p.type === "story" ? { body: body.value } : {}) }); };
  const all = [p.warn.map((w) => h("p", { className: "warn" }, w)), h("p", { className: "soft small" }, p.type === "picture" ? "Few words work best on a picture." : `Empty a ${wordOf(p).toLowerCase()} to remove it.`), fields, p.ad ? null : h("label", { className: "field" }, h("span", null, "Caption"), caption), p.type === "story" && p.body ? h("label", { className: "field" }, h("span", null, "Stickers to add in Instagram"), body) : null];
  const later = h("button", { className: "btn", onclick: act(async () => { await save(); await c.refresh(true); toast("Saved."); }) }, "Save");
  return [gaps.length ? h("section", { className: "card" }, h("h2", null, gaps.length === 1 ? "Complete this sentence" : "Complete these sentences"), h("p", { className: "soft" }, "Only you know these facts. They go straight into your post."), blankForm(c, { id: `p${p.id}` }, gaps, put)) : null,
    h("section", { className: "card" }, gaps.length ? h("details", null, h("summary", null, "Read and change all words"), all, h("div", { className: "row" }, later)) : [h("h2", null, "The words"), all, h("div", { className: "row" }, h("button", { className: "btn main grow", onclick: act(async () => { await save(); await call(`/api/posts/${p.id}`, { step: "design" }); await c.refresh(true); scrollTo(0, 0); }) }, "Words are right"), later)]),
    askBox(c, p, "Example: make the first line sharper")];
}
export function designStep(c, p) {
  if (c.s.jobs[`post:${p.id}`]?.busy) return [h("section", { className: "card" }, working(c, `post:${p.id}`))];
  if (p.render === "failed") return [h("section", { className: "card" }, h("p", { className: "err" }, `This could not be drawn. ${p.error}`), h("div", { className: "row" }, h("button", { className: "btn main", onclick: act(async () => { await call(`/api/posts/${p.id}/render`, {}); await c.refresh(true); }) }, "Try again")))];
  const files = slideFiles(p), busy = p.render !== "ready", send = (b) => act(async () => { await call(`/api/posts/${p.id}`, b); await c.refresh(true); });
  const pick = (i, type) => act(async () => { const f = await pickFile(c, type); if (f) { await call(`/api/posts/${p.id}`, { at: i, photo: f }); await c.refresh(true); } });
  const styles = (i) => c.s.posters.filter((x) => (p.photos[i] ? x.own : !x.own && (p.design[i]?.rows.length ?? 0) >= x.rows)), clip = (i) => /\.(mp4|mov|m4v)$/i.test(p.photos[i] ?? "");
  const one = (t, i) => {
    const d = p.design[i], photo = p.photos[i], list = styles(i), now = photo && !["photo", "print"].includes(d?.style) ? "" : d?.style;
    return h("article", { className: "card shape" + (p.type === "story" ? " tall" : "") }, files[i] ? h("div", { className: busy ? "view wait" : "view" }, slidePic(files[i], `${nameAt(p, i)}: ${t}`, "/media/", !calm())) : h("div", { className: "view wait" }),
      h("div", { className: "field" }, p.type === "picture" ? null : h("b", null, nameAt(p, i)),
        clip(i) ? null : h("label", { className: "field" }, h("span", null, "Style"), h("select", { disabled: busy, onchange: (e) => e.target.value && send({ at: i, style: e.target.value })() }, now ? null : h("option", { value: "", selected: true }, "By the app"), list.map((x) => h("option", { value: x.k, selected: x.k === now }, x.name)))),
        photo ? h("div", { className: "row off" }, h("img", { className: "pic", src: thumbUrl(c.s.profile.id, photo), alt: "" }), h("span", { className: "soft small grow" }, clip(i) ? "Your clip, without its sound" : "Your photo")) : null,
        h("div", { className: "row" }, h("button", { className: "btn", disabled: busy, onclick: pick(i, "photo") }, photo ? "Other photo" : "Use my photo"), p.type === "picture" ? null : h("button", { className: "btn", disabled: busy, onclick: pick(i, "clip") }, photo ? "Other clip" : "Use my clip"), photo ? h("button", { className: "btn link", disabled: busy, onclick: send({ at: i, photo: "" }) }, "Remove") : null)));
  };
  const same = c.s.posters.filter((x) => !x.own && !x.rows);
  return [h("section", { className: "card" }, busy ? h("p", { className: "busy", role: "status" }, files.length ? "Drawing it again" : "Drawing it in your brand's design") : h("p", { className: "soft" }, Object.keys(p.photos).length ? "Your own photos are used where they fit. Change any style or photo below." : c.s.profile.folder ? "No photo in your folder fits these words, so it is drawn. You can add one yourself." : "It is drawn in your brand's design. Add your photo folder on the Brand page to use your own pictures."),
      p.slides.length > 1 ? h("label", { className: "field" }, h("span", null, "One style for all"), h("select", { disabled: busy, onchange: (e) => e.target.value && send({ style: e.target.value })() }, h("option", { value: "" }, "Mixed, chosen to fit the words"), same.map((x) => h("option", { value: x.k }, x.name)))) : null,
      h("div", { className: "row" }, h("button", { className: "btn main grow", disabled: busy, onclick: toStep(c, p, "") }, "Looks good"), h("button", { className: "btn", onclick: toStep(c, p, "words") }, "Change the words"))),
    h("div", { className: "shapes" }, p.slides.map(one)), askBox(c, p, "Example: make slide 2 a checklist")];
}
