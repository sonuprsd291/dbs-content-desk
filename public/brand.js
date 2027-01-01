import { looks3Card, looksCard } from "./looks.js";
import { productsCard } from "./plan.js";
import { brandPhone } from "./start.js";
import { act, call, h, icon, pathLine, pickFolder, send, split, toast, working } from "./common.js";
const enc = encodeURIComponent;
/** The parts of the Brand page, and in which one each step is. */
const PARTS9 = [["", "Logo and design", "brand", "look"], ["cast", "Characters", "cast"], ["motion", "Motion graphics", "graphics"], ["media", "Photos and clips", "picture", "folder"], ["refs", "References", "reel", "refs"], ["people", "Who it is for", "people", "audience"], ["about", "What you do", "ask", "niche"], ["products", "Products", "products"], ["done", "Finished work", "folder"]], WHERE = { look: "", folder: "media", shoot: "media", refs: "refs", adrefs: "refs", done: "done", audience: "people", niche: "about", products: "products" };
/** Opens the part of the Brand page where this step is. */
export const toStep = async (c, k) => { await c.go(WHERE[k] ? `brand/${WHERE[k]}` : "brand"); document.getElementById("b-" + k)?.scrollIntoView({ block: "start" }); };
const NAMES = { look: "Logo and design", folder: "Photos and clips", refs: "Reels you like", audience: "Who it is for", niche: "What you do" };
export const thumbUrl = (id, f) => `/api/folder/thumb?profile=${id}&f=${enc(f)}`;

export function brandSteps(c, onpick, open) {
  return h("ul", { className: "need" }, c.s.brand.steps.filter((x) => !open || !x.ok).map((x) => h("li", { className: x.ok ? "ok" : "" }, h("button", { type: "button", onclick: () => onpick(x.key) }, h("i", null, x.ok ? icon("check") : null), h("b", null, NAMES[x.key]), h("span", null, x.ok ? "Done" : x.need)))));
}

/** Choose one photo or clip from the content folder. */
export function pickFile(c, type) {
  return new Promise(async (ok) => {
    let picked = null;
    const { items } = await call(`/api/folder/list?profile=${c.s.profile.id}&type=${type}`);
    const grid = h("div", { className: "grid" }, items.map((f) => h("button", { type: "button", title: f, onclick: () => { picked = f; c.dlg().close(); } }, h("img", { src: thumbUrl(c.s.profile.id, f), alt: f.split("/").at(-1), loading: "lazy" }), h("span", null, f.split("/").at(-1)))));
    c.openDialog(h("h2", null, type === "photo" ? "Choose a photo" : "Choose a clip"), items.length ? grid : h("p", { className: "soft" }, type === "photo" ? "There are no photos in your folder yet. Choose or fill the folder on the Brand page." : "There are no clips in your folder yet."), h("div", { className: "row" }, c.closer()));
    c.dlg().addEventListener("close", () => ok(picked));
  });
}

const PARTS = [["Photos", (x) => x.kind === "photo"], ["Video clips", (x) => x.kind === "clip" && !x.creative], ["Creative shots", (x) => x.creative]];
const parts = (items) => PARTS.map(([t, f]) => [t, items.filter(f)]).filter(([, l]) => l.length);
const asText = (name, items) => `${name}: photos and clips to take\n\n${parts(items).map(([t, l]) => `*${t}*\n${l.map((x, i) => `${i + 1}. ${x.name}\n${x.how}`).join("\n")}`).join("\n\n")}\n\nHold the phone upright, use window light and wipe the lens first. Clips of 5 to 10 seconds.`;
const copyList = (name, items) => h("button", { className: "btn", type: "button", onclick: act(async () => { await navigator.clipboard.writeText(asText(name, items)); toast("Copied. Paste it in a message."); }) }, "Copy the list");
let openPart = "Photos";
/** The photos and clips this business should take itself. Each one is saved under its own name, so videos and posts can find it. */
function shootCard(c) {
  const list = c.s.shoot, p = c.s.profile; if (!list) return null;
  const count = (l) => l.filter((x) => x.files.length).length, more = h("div", { className: "field" });
  const row = (x) => {
    const clip = x.kind === "clip", done = x.files.length > 0, label = done ? "Add another" : clip ? "Add clip" : "Add photo";
    const f = h("input", { type: "file", accept: clip ? "video/*" : "image/*", hidden: true, onchange: act(async () => { const y = f.files[0]; if (!y) return; b.disabled = true; b.textContent = "Saving"; try { await send(`/api/photo?profile=${p.id}&shot=${enc(x.name)}&name=${enc(y.name)}`, y); toast("Saved in your folder."); await c.refresh(true); } finally { b.disabled = false; b.textContent = label; f.value = ""; } }) });
    const b = h("button", { className: "btn" + (done ? " link" : ""), type: "button", ariaLabel: `${label}: ${x.name}`, disabled: !p.folder, onclick: () => f.click() }, label);
    return h("div", { className: "row off shoot" }, done ? h("img", { src: thumbUrl(p.id, x.files[0]), alt: "", loading: "lazy" }) : null, h("span", { className: "grow" }, h("b", null, x.name), h("span", { className: "soft small block" }, x.how)), b, f);
  };
  return h("section", { className: "card", id: "b-shoot" }, h("div", { className: "row" }, h("h2", { className: "grow" }, "Photos and clips to take"), h("span", { className: count(list) === list.length ? "ok small" : "soft small" }, `${count(list)} of ${list.length} done`)),
    h("p", { className: "soft" }, "Your own pictures, never stock. Hold the phone upright, use window light and wipe the lens first. Clips of 5 to 10 seconds."),
    parts(list).map(([t, l]) => h("details", { open: t === openPart, ontoggle: (e) => { if (e.target.open) openPart = t; else if (openPart === t) openPart = ""; } }, h("summary", null, `${t}, ${count(l)} of ${l.length}`), h("div", null, l.map(row)))), h("div", { className: "row" }, copyList(p.name, list)),
    h("details", { ontoggle: act(async (e) => { if (e.target !== e.currentTarget || !e.target.open || more.firstChild) return; const { lists } = await call("/api/photolists"); more.replaceChildren(...(lists.length ? lists.map((l) => h("details", null, h("summary", null, l.business), h("div", { className: "field" }, parts(l.items).map(([t, m]) => [h("h3", null, t), ...m.map((x) => h("div", null, h("b", null, x.name), h("span", { className: "soft small block" }, x.how)))]), h("div", { className: "row" }, copyList(l.business, l.items))))) : [h("p", { className: "soft" }, "Every list is on its own Brand page.")])); }) }, h("summary", null, "Lists for your other businesses"), more));
}

/** The brand's own 3D people. They play every story, so a viewer knows the brand by its faces. */
let openWho = -1;
const FACE_NAMES = { hair: { crop: "Short", side: "Side parting", slick: "Combed back", spark: "Spiky", curly: "Curly", bald: "Bald", cap: "Cap", turban: "Turban", bun: "Bun", plait: "Plait", long: "Long", wrap: "Head scarf" }, beard: { none: "None", moustache: "Moustache", beard: "Beard", both: "Beard and moustache" }, glasses: { none: "None", round: "Round", square: "Square" }, wear: { tee: "T-shirt", shirt: "Shirt", hoodie: "Hoodie", apron: "Apron", jacket: "Suit jacket", coat: "White coat", kurta: "Kurta", drape: "Sari" } };
/** One person of the cast, changed by hand. */
function whoForm(c, m, i, busy) {
  const L = c.s.castChoices, to = {}, sel = (k, label, of) => h("label", { className: "field" }, h("span", null, label), h("select", { onchange: (e) => { to[k] = e.target.value; } }, of.map(([v, t]) => h("option", { value: v, selected: m[k] === v }, t)))), pick = (k, label) => sel(k, label, L[k].map((v) => [v, FACE_NAMES[k][v] ?? v]));
  const text = (k, label, max) => h("label", { className: "field" }, h("span", null, label), h("input", { type: "text", maxLength: max, value: m[k], oninput: (e) => { to[k] = e.target.value; } })), colour = (k, label) => h("label", { className: "row off" }, h("span", { className: "grow" }, label), h("input", { type: "color", value: m[k].toLowerCase(), onchange: (e) => { to[k] = e.target.value.toUpperCase(); } }));
  const person = m.body === "person";
  return h("form", { className: "field whoform", onsubmit: act(async (e) => { e.preventDefault(); await call(`/api/profiles/${c.s.profile.id}/cast`, { i, to: { ...to, name: to.name ?? m.name } }); openWho = -1; await c.refresh(true); }) }, h("h3", null, `Change ${m.name}`),
    h("div", { className: "two" }, text("name", "Name", 24), text("role", "Who is this?", 80), sel("part", "Part in the stories", Object.entries(L.part)), person ? h("label", { className: "field" }, h("span", null, "Woman or man"), h("select", { onchange: (e) => { to.woman = e.target.value === "w"; } }, h("option", { value: "w", selected: m.woman }, "Woman"), h("option", { value: "m", selected: !m.woman }, "Man"))) : null,
      person ? [pick("hair", "Hair"), m.woman ? null : pick("beard", "Beard"), pick("glasses", "Glasses"), pick("wear", "Clothes")] : null),
    h("div", { className: "two" }, colour("skin", person ? "Skin" : "Colour"), person ? [colour("hairColor", "Hair colour"), colour("top", "Main colour of the clothes")] : null, colour("top2", "Second colour")),
    h("div", { className: "row" }, h("button", { className: "btn main", type: "submit", disabled: busy }, "Save this person"), h("button", { className: "btn link", type: "button", onclick: () => { openWho = -1; c.draw(); } }, "Close")));
}
function castCard(c) {
  const { cast, canFilm, profile: p } = c.s, key = `cast:${p.id}`, busy = !!c.s.jobs[key]?.busy, wish = h("textarea", { rows: 2, placeholder: "Example: the owner is an older woman with short grey hair" });
  const make = act(async () => { await call(`/api/profiles/${p.id}/cast`, { wish: wish.value.trim() }); await c.refresh(true); });
  if (!canFilm) return h("section", { className: "card", id: "b-cast" }, h("h2", null, "Characters"), h("p", { className: "soft" }, "The 3D characters need Blender. It is free, from blender.org. Until then the people in your videos are drawn flat."));
  return h("section", { className: "card", id: "b-cast" }, h("h2", null, "Characters"), h("p", { className: "soft" }, cast ? cast.idea : "The toy people for your story videos. Every brand uses the same style, in its own colours."), working(c, key),
    cast ? h("div", { className: "cast" }, cast.people.map((m, i) => h("button", { className: `castone${openWho === i ? " on" : ""}`, type: "button", ariaLabel: `Change ${m.name}`, ariaExpanded: String(openWho === i), onclick: () => { openWho = openWho === i ? -1 : i; c.draw(); } }, m.pic ? h("img", { src: m.pic, alt: "", loading: "lazy" }) : h("span", { className: "blank" }), h("b", null, m.name), h("span", { className: "soft small block" }, m.role), h("span", { className: "small block part" }, m.does)))) : null,
    cast?.people[openWho] ? whoForm(c, cast.people[openWho], openWho, busy) : cast ? h("p", { className: "soft small" }, "Press a person to change the name, the face or the clothes. That is free.") : null,
    cast && !cast.full ? h("div", { className: "note" }, h("span", null, h("b", null, "Your stories need more people"), h("span", { className: "soft small block" }, "The app adds them before your next 3D video, men and women who fit your business. Free, and nobody you have changes.")), h("button", { className: "btn", type: "button", disabled: busy, onclick: act(async () => { await call(`/api/profiles/${p.id}/cast`, { fill: true }); await c.refresh(true); }) }, "Add them now")) : null,
    cast ? h("label", { className: "field" }, h("span", null, "What should change?"), wish) : null,
    h("div", { className: "row" }, h("button", { className: "btn", type: "button", disabled: busy, onclick: make }, cast ? "Make them again" : "Make the characters"), h("span", { className: "soft small" }, cast ? (c.s.ai ? "Uses a little Claude credit." : "") : "Free. Made on this computer.")),
    cast ? h("label", { className: "row tick" }, h("input", { type: "checkbox", checked: !cast.off, onchange: act(async (e) => { await call(`/api/profiles/${p.id}/cast`, { off: !e.target.checked }); await c.refresh(true); }) }), h("span", { className: "grow" }, "Use them in videos", h("span", { className: "soft small block" }, "Filming takes some minutes for each video. Without them, people are drawn flat and it is quicker."))) : null);
}

/** Colours, letters and logo from the website. The person checks and corrects them, and only then they are saved. */
let draft = null, typed = "";
function siteCard(c) {
  const { s } = c, p = s.profile, key = `site:${p.id}`, busy = !!s.jobs[key]?.busy, x = s.site, id = p.id;
  const post = (b) => call(`/api/profiles/${id}/site`, b);
  const at = h("input", { type: "text", value: (busy && typed) || p.website || "", placeholder: "example.com", inputMode: "url", autocapitalize: "off", spellcheck: false, disabled: busy, onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); read.click(); } } });
  const read = h("button", { className: "btn", type: "button", disabled: busy, onclick: act(async () => { draft = null; typed = at.value; await post({ address: at.value }); await c.refresh(true); }) }, "Get branding");
  const ask = [h("label", { className: "field" }, h("span", null, "Website"), h("div", { className: "row" }, h("span", { className: "grow" }, at), read)), h("p", { className: "soft small" }, "The app finds your colours, font and logo there. You check them before anything changes. Free, no Claude credit."), working(c, key)];
  if (!x || busy) return h("div", { className: "field" }, ask);
  if (!draft || draft.of !== id + x.address + (x.logo?.f ?? "") + x.main) draft = { of: id + x.address + (x.logo?.f ?? "") + x.main, color: x.main || p.color, dark: x.dark || p.dark, accent: x.accent || p.accent, logo: !!x.logo, font: !!x.font?.f };
  const colour = (k, label) => { const box = h("input", { type: "color", ariaLabel: `${label} from your website`, value: (draft[k] || p.color).toLowerCase(), oninput: (e) => { draft[k] = e.target.value.toUpperCase(); press(); } }), all = x.colors.map((v) => h("button", { type: "button", title: v, ariaLabel: `${label}: use ${v}`, style: { background: v }, onclick: () => { draft[k] = v; box.value = v.toLowerCase(); press(); } })), press = () => all.forEach((b, i) => b.setAttribute("aria-pressed", String(draft[k] === x.colors[i]))); press(); return h("div", { className: "row swatches colour" }, h("b", null, label), box, all); };
  const tick = (k, ...kids) => h("label", { className: "row tick" }, h("input", { type: "checkbox", checked: draft[k], onchange: (e) => { draft[k] = e.target.checked; } }), h("span", { className: "grow" }, kids));
  return h("div", { className: "field", id: "b-site" }, h("h3", null, `Found on ${x.address}`), h("p", { className: "soft" }, "Correct what is wrong. Nothing is saved until you press Use this branding."),
    x.logo ? tick("logo", "Use this logo", h("img", { className: "logo block", src: "/brandfile/" + x.logo.f, alt: "Logo from your website" })) : h("p", { className: "soft small" }, "No logo was found. Add it yourself below."),
    colour("color", "Main colour"), colour("dark", "Dark colour"), colour("accent", "Highlight colour"),
    x.font?.f ? tick("font", `Use the font ${x.font.name}`) : h("p", { className: "soft small" }, x.font ? `The website uses the font ${x.font.name}. It is not a free Google font, so add its file below if you have it.` : "The website uses no font of its own."),
    h("div", { className: "row" }, h("button", { className: "btn main", type: "button", onclick: act(async () => { const { of, ...use } = draft; await post({ use }); draft = null; sample = null; toast("Saved. The previews of your looks follow in a minute."); await c.refresh(true); }) }, "Use this branding"), h("button", { className: "btn link", type: "button", onclick: act(async () => { await post({ forget: true }); draft = null; await c.refresh(true); }) }, "Not now")), h("hr"));
}

let sample = null, sampleFor = 0;
export function brandView(c) {
  const { s } = c, p = s.profile, id = p.id, tab = PARTS9.some(([k]) => k === c.route[1]) ? c.route[1] : "", step = (k) => s.brand.steps.find((x) => x.key === k);
  if (sampleFor !== id) { sample = null; sampleFor = id; }
  const marks = {}, dots = {}, tip = h("section", { className: "tip next" });
  // Ticks update in place, so nothing jumps while someone is typing.
  const paint = () => {
    const open = c.s.brand.steps.filter((x) => !x.ok), other = open.find((x) => WHERE[x.key] !== tab);
    tip.hidden = !open.length || !other; if (other) tip.replaceChildren(h("span", { className: "grow" }, h("b", null, open.length === 1 ? "One thing left" : `${open.length} things left`), h("span", { className: "soft small block" }, `Next: ${NAMES[other.key].toLowerCase()}. Posts wait until all five are done.`)), h("button", { className: "btn", type: "button", onclick: () => toStep(c, other.key) }, "Open"));
    for (const x of c.s.brand.steps) if (dots[x.key]) { dots[x.key].className = x.ok ? "good" : "todo"; dots[x.key].textContent = x.ok ? "Done" : "To do"; }
    for (const x of c.s.brand.steps) if (marks[x.key]) { marks[x.key].className = x.ok ? "ok small" : "warn"; marks[x.key].textContent = x.ok ? "Done" : x.need; } go.hidden = !left || !c.s.brand.ready;
  };
  const save = async (b, redraw) => { await call(`/api/profiles/${id}/brand`, b); await c.refresh(!!redraw); if (!redraw) { c.s = (await call(`/api/state?profile=${id}`)); paint(); } };
  const text = (k, label, hint, rows, help) => h("label", { className: "field" }, h("span", null, label), help ? h("small", { className: "soft" }, help) : null, h(rows ? "textarea" : "input", { ...(rows ? { rows } : { type: "text" }), value: p[k] ?? "", placeholder: hint ?? "", onchange: async (e) => { try { await save({ [k]: e.target.value }); toast("Saved."); } catch (x) { toast(x.message); } } }));
  const card = (k, title, why, ...kids) => WHERE[k] === tab && h("section", { className: "card", id: "b-" + k }, h("div", { className: "row" }, h("h2", { className: "grow" }, title), marks[k] = h("span")), h("p", { className: "soft" }, why), ...kids);
  const pickUp = (kind, label, accept, after) => { const f = h("input", { type: "file", accept, hidden: true, onchange: act(async () => { const x = f.files[0]; if (!x) return; b.textContent = "Reading it..."; try { const r = await send(`/api/brandfile?profile=${id}&kind=${kind}&name=${enc(x.name)}`, x); after?.(r); sample = null; await c.refresh(true); } finally { b.textContent = label; f.value = ""; } }) }), b = h("button", { className: "btn", type: "button", onclick: () => f.click() }, label); return h("span", null, b, f); };
  const pic = (v, dark) => (v ? h("img", { className: "logo" + (dark ? " dark" : ""), src: "/brandfile/" + JSON.parse(v).f, alt: "Logo" }) : null);
  const found = JSON.parse(p.found || "[]");
  const color = (k, label, fallback) => h("div", { className: "row swatches colour" }, h("b", null, label), h("input", { type: "color", ariaLabel: label, value: (p[k] || fallback).toLowerCase(), onchange: act(async (e) => { sample = null; await save({ [k]: e.target.value }, true); }) }), found.map((x) => h("button", { type: "button", title: x, ariaLabel: `${label}: use ${x}`, ariaPressed: String(p[k] === x), style: { background: x }, onclick: act(async () => { sample = null; await save({ [k]: x }, true); }) })));
  const look = (v, t, d) => h("label", null, h("input", { type: "radio", name: "look", checked: p.look === v, onchange: act(async () => { sample = null; await save({ look: v }, true); }) }), h("span", null, h("span", null, h("b", null, t), h("small", null, d))));
  const showSample = act(async () => { sample = await call(`/api/profiles/${id}/sample`, {}); await c.refresh(true); });

  const refs = s.refs.filter((r) => !r.ad), saved = s.refs.length - refs.length;
  const opens = (what, there) => (there ? h("button", { className: "btn", type: "button", onclick: act(() => call(`/api/profiles/${id}/open`, { what })) }, "Open folder") : null);
  const go = h("section", { className: "card" }, h("h2", null, "The brand is ready"), h("p", { className: "soft" }, "Your customers' questions are waiting in Ideas, under Questions."), h("div", { className: "row" }, h("button", { className: "btn main", onclick: () => c.go("answer") }, "Answer a question")));

  const left = s.brand.steps.filter((x) => !x.ok).length;
  const notes = { motion: `${s.looks.length} ${s.looks.length === 1 ? "look" : "looks"}`, cast: s.cast ? `${s.cast.people.length} ${s.cast.people.length === 1 ? "person" : "people"}` : "Not made yet", done: "Ready to send" };
  const items = PARTS9.map(([k, t, ic, st]) => [k, t, ic, st ? dots[st] = h("small") : notes[k]]);
  const body = [tip, go,
    card("look", NAMES.look, "Used on every slide and reel.", siteCard(c),
      h("div", { className: "row" }, pic(p.logo), pickUp("logo", p.logo ? "Change logo" : "Add logo", ".png,.svg,.jpg,.jpeg,.webp,.pdf"), p.logo ? null : h("label", { className: "row" }, h("input", { type: "checkbox", checked: !!p.nologo, onchange: act(async (e) => { await save({ nologo: e.target.checked }, true); }), style: { width: "22px", height: "22px" } }), h("span", null, "No logo, use the name"))),
      p.logo ? h("div", { className: "row" }, pic(p.logo_dark, true), pickUp("logo_dark", p.logo_dark ? "Change light logo" : "Add light logo for dark backgrounds", ".png,.svg,.webp")) : null,
      h("div", { className: "row" }, pickUp("guide", p.guide_name ? "Change brand guide" : "Add brand guide", ".pdf,.docx,.doc,.rtf,.txt,.md", (x) => toast(x.empty ? "This file has no readable text, so write the main rules below." : x.found.length ? `Found ${x.found.length} colours in the guide.` : "Guide saved.")), p.guide_name ? h("span", { className: "soft small" }, `${p.guide_name}${p.guide ? "" : " (no readable text)"}`) : h("span", { className: "soft small" }, "PDF, Word or text")),
      color("color", "Main colour", "#2563eb"), color("dark", "Dark colour", "#0b1b3a"), color("accent", "Highlight colour", p.color),
      h("div", { className: "row" }, pickUp("font", p.font ? "Change font" : "Add your font", ".ttf,.otf"), h("span", { className: "soft small" }, p.font ? JSON.parse(p.font).name : "Now using Plus Jakarta Sans")),
      h("fieldset", { className: "field" }, h("legend", null, "Design style"), h("div", { className: "looks" }, look("bold", "Bold", "Deep colour, big numbers"), look("clean", "Clean", "White, lots of space"), look("photo", "Photo", "Your photos fill the slide"))),
      p.look ? h("div", { className: "field" }, sample ? h("div", { className: "slides" }, sample.files.map((f, i) => h("img", { src: f, alt: `Sample slide ${i + 1}` }))) : null, sample && p.look === "photo" && !sample.photo ? h("p", { className: "warn" }, "Add photos to your folder to see this style properly.") : null, h("div", { className: "row" }, h("button", { className: "btn", type: "button", onclick: showSample }, sample ? "Make the sample again" : "See a sample"))) : null,
      text("rules", "Design and wording rules", "Example: never use red. Captions in Roman Hindi.", 2)),
    tab === "cast" ? [castCard(c), looks3Card(c)] : null, tab === "motion" ? looksCard(c) : null,
    card("folder", NAMES.folder, "A folder on this Mac. Your files in it are never changed. Folders named Reference or Storyboard are skipped, so other people's posts and sketches never get into yours.",
      p.folder ? pathLine(p.folder) : null, p.folder ? h("p", null, `${s.brand.photos} photos and ${s.brand.clips} clips`) : null,
      h("div", { className: "row" }, h("button", { className: "btn", type: "button", onclick: act(async () => { const to = await pickFolder("Your photos and clips"); if (!to) return; const x = await call(`/api/profiles/${id}/folder`, to); if (!x.cancelled) toast(`Found ${x.photos} photos and ${x.clips} clips.`); await c.refresh(true); }) }, p.folder ? "Change folder" : "Choose folder"), opens("folder", p.folder))),
    tab === "media" ? shootCard(c) : null,
    card("refs", `${NAMES.refs}${refs.length ? ` (${refs.length})` : ""}`, "The folder where you save Reels you like. New ones are studied by themselves, and your scripts and editing style learn from them. The videos stay on this computer.",
      p.refs_folder ? pathLine(p.refs_folder) : null,
      h("div", { className: "row" }, h("button", { className: "btn", type: "button", onclick: act(async () => { const to = await pickFolder("Reels you like"); if (!to) return; const x = await call(`/api/profiles/${id}/refsfolder`, to); if (!x.cancelled) toast("Saved. New Reels are picked up within a minute."); await c.refresh(true); }) }, p.refs_folder ? "Change folder" : "Choose folder"), h("button", { className: "btn", type: "button", onclick: () => c.go("learn") }, refs.length ? "See what was learned" : "Or paste a link"), opens("refs", p.refs_folder))),
    card("adrefs", `Ads you like${saved ? ` (${saved})` : ""}`, "A separate folder for ads: videos, pictures and folders inside it. Only your ads learn from these: concept, hook, product placement, offer and editing.",
      p.ad_refs_folder ? pathLine(p.ad_refs_folder) : null,
      h("div", { className: "row" }, h("button", { className: "btn", type: "button", onclick: act(async () => { const to = await pickFolder("Ads you like"); if (!to) return; const x = await call(`/api/profiles/${id}/refsfolder`, { ...to, ad: true }); if (!x.cancelled) toast("Saved. New ads are picked up within a minute."); await c.refresh(true); }) }, p.ad_refs_folder ? "Change folder" : "Choose folder"), h("button", { className: "btn", type: "button", onclick: () => c.go("learn/ads") }, saved ? "See what was learned" : "Or paste a link"), opens("adrefs", p.ad_refs_folder))),
    card("done", "Finished work", "Every finished Reel and every post you keep is saved here by date and title, ready to send. Delete one in the app and its copy goes too, unless you changed the file.",
      p.trouble ? h("p", { className: "err", role: "alert" }, "The app could not save your finished work. Check that the folder is still there, that its disk is connected and that this Mac has free space.") : null, p.done ? pathLine(p.done) : null, h("div", { className: "row" }, h("button", { className: "btn", type: "button", onclick: act(async () => { const to = await pickFolder("Your finished work"); if (!to) return; const x = await call(`/api/profiles/${id}/donefolder`, to); if (!x.cancelled) toast("Saved. Your finished work is now in this folder."); await c.refresh(true); }) }, p.done ? "Change folder" : "Choose folder"), opens("done", p.done),
        p.done_folder ? h("button", { className: "btn link", type: "button", onclick: act(async () => { await call(`/api/profiles/${id}/donefolder`, { usual: true }); toast("Saved. Your finished work is back in the business folder."); await c.refresh(true); }) }, "Use the usual folder") : null)),
    card("audience", NAMES.audience, "The more exact this is, the less general the posts are.",
      text("audience", "Who are they?", "Clinic owners in Delhi who get walk-ins but no online bookings", 2), h("label", { className: "field" }, h("span", null, "Which customers should content speak to?"), h("select", { onchange: async (e) => { try { await save({ buyers: e.target.value }); toast("Saved."); } catch (x) { toast(x.message); } } }, [["", "As described above"], ["high", "Mostly high and mid value customers"], ["all", "The whole range equally"], ["small", "Mostly small customers"]].map(([k, t]) => h("option", { value: k, selected: k === (p.buyers ?? "") }, t)))), text("pains", "What worries them before they buy?", "They paid an agency before and got nothing", 3), text("cta", "What should they do after watching? Claude says it in a new way for each piece", "Send a message with the word PRICE")),
    card("niche", NAMES.niche, "Each customer question becomes something you answer in Ideas, under Questions.",
      text("niche", "What exactly do you do?", "SEO and Meta ads for clinics", 2), text("offers", "What do you sell?", "", 2), h("label", { className: "field" }, h("span", null, "Check facts and promises"), h("small", { className: "soft" }, "Lists every claim before you post. Strong words like guaranteed need your proof first."), h("select", { onchange: async (e) => { try { await save({ claims: e.target.value }); toast("Saved."); } catch (x) { toast(x.message); } } }, [["", `Chosen by the app: ${s.rules.list.find((x) => x.k === s.rules.auto)?.name ?? "no rules needed"}`], ...s.rules.list.map((x) => [x.k, x.name]), ["off", "Do not check"]].map(([k, t]) => h("option", { value: k, selected: k === (p.claims ?? "") }, t)))), text("asks", "What do customers ask you?", "How much does it cost?\nHow long does it take?", 6, "One question on each line, in their words."),
      text("voice", "How do you speak?", "Short sentences, like on a call", 3), text("avoid", "Words to avoid", "guaranteed, cheapest"), text("handle", "Instagram name", "without the @"), text("website", "Website", "example.com")), tab === "products" ? productsCard(c) : null];
  paint();
  const parts = split("Brand", items, tab, (k) => c.go(k ? "brand/" + k : "brand"), body.flat().filter(Boolean));
  // What people will see stands beside the design, and changes with every choice.
  if (tab === "") { parts.classList.add("withphone"); parts.append(h("div", { className: "seen-on", ariaHidden: "true" }, brandPhone(s), h("p", { className: "soft small" }, "How it looks on a phone"))); }
  return [h("h1", null, "Brand"), parts];
}
