import { act, call, h, icon, mark, pathLine, pickFolder, send, toast, working } from "./common.js";
import { DRAW, drawPick } from "./looks.js";
/** The first minutes with Content Desk, one question at a time. The phone beside it shows the brand as it takes shape. */
const STEPS = ["who", "about", "ask", "look", "style", "folders", "claude"];
const read = () => { try { return JSON.parse(localStorage.start); } catch { return null; } };
const write = (x) => { if (x) localStorage.start = JSON.stringify(x); else localStorage.removeItem("start"); };
let v = null, vFor = null, last = "";

/** Is the welcome open? It is when nothing is set up yet, and until its last page. */
export function starting(s) {
  const at = read();
  if (!s.profile) return true;
  if (!at) return false;
  if (at.id && at.id !== s.profile.id) { write(null); return false; }
  return true;
}
/** Another brand goes through the same questions. */
export const startBrand = () => { v = null; write({ step: "who", id: 0, more: true }); };

const field = (label, box, help) => h("label", { className: "field" }, h("span", null, label), box, help ? h("small", { className: "soft" }, help) : null);
const choice = (k, label, opts, paint) => h("fieldset", { className: "field" }, h("legend", null, label), h("div", { className: "seg" }, opts.map(([x, t]) => h("label", null, h("input", { type: "radio", name: "s-" + k, checked: v[k] === x, onchange: () => { v[k] = x; paint(); } }), h("span", null, t)))));
const HINT = {
  service: ["SEO and Meta ads for clinics", "Clinic owners in Delhi who get walk-ins but no online bookings", "How much does it cost?\nHow long does it take?\nWill it work for a small clinic?", "They paid an agency before and got nothing"],
  shop: ["Handmade cotton bags, sold online", "Working women who carry a laptop and lunch every day", "Will the colour fade?\nDoes a laptop fit in it?\nWhen will it arrive?", "They bought one online before and the stitching broke"],
  creator: ["Simple cooking for people who live alone", "Students and young workers with one pan and little time", "What do I cook in ten minutes?\nWhat can I make without an oven?\nHow do I keep it cheap?", "They try a recipe, it fails, and they order in again"],
};

export function startView(c) {
  const { s } = c, at = read() ?? { step: "hello", id: 0 }, p = at.id ? s.profile : null, step = at.step;
  if (!v || vFor !== at.id) { v = { name: "", kind: "service", language: "hinglish", goal: "leads", weekly: 3, is_client: 0, niche: "", audience: "", asks: "", pains: "", ...(p ?? {}) }; v.look ||= "bold"; v.site = v.website || ""; v.draw = p ? s.draw : "people"; v.world = null; v.me = p && s.face ? s.face.name : ""; v.woman = p && s.face ? s.face.woman : null; vFor = at.id; }
  const steps = STEPS.filter((k) => k !== "claude" || !s.ai || at.step === "claude"), n = steps.indexOf(step), hint = HINT[v.kind] ?? HINT.service;
  const stage = h("div", { className: "stagehalf", ariaHidden: "true" }), show = () => stage.replaceChildren(picture(s, p, step)), err = h("p", { className: "err", role: "alert", hidden: true });
  const open = (k, id = at.id) => { write({ ...at, step: k, id }); return c.refresh(true); }, next = () => open(steps[n + 1] ?? "done"), back = () => open(n ? steps[n - 1] : "hello");
  const text = (k, label, place, rows, help) => field(label, h(rows ? "textarea" : "input", { ...(rows ? { rows } : { type: "text" }), value: v[k] ?? "", placeholder: place, oninput: (e) => { v[k] = e.target.value; show(); } }), help);
  const page = (title, why, kids, save, o = {}) => {
    const go = h("button", { className: "btn main" }, o.go ?? "Continue");
    return h("form", { className: "startpage", onsubmit: async (e) => { e.preventDefault(); err.hidden = true; go.disabled = true; document.activeElement?.blur(); try { await save(); } catch (x) { err.textContent = x.message; err.hidden = false; } finally { go.disabled = false; } } },
      h("div", null, h("h1", null, title), h("p", { className: "soft" }, why)), kids, err,
      h("div", { className: "row startgo" }, go, o.skip ? h("button", { className: "btn link", type: "button", onclick: act(next) }, o.skip) : null));
  };
  const brand = (b) => call(`/api/profiles/${p.id}/brand`, b), some = (...k) => Object.fromEntries(k.map((x) => [x, v[x]]));
  /** The people of the stories. They are made here when wanted, or by themselves with the first 3D video. */
  const castBox = () => {
    const key = `cast:${p.id}`, job = s.jobs[key];
    return h("div", { className: "field" }, h("h3", null, "Your characters"), s.cast ? h("div", { className: "faces" }, s.cast.people.map((m) => h("div", null, m.pic ? h("img", { src: m.pic, alt: "" }) : h("i"), h("span", { className: "small" }, m.name)))) : null,
      job ? working(c, key) : s.cast ? null : [h("p", { className: "soft small" }, `Eight people for your stories: ${s.face ? `${s.face.name}, ` : ""}a customer, helpers and the one who causes trouble. They come by themselves with your first 3D video. ${s.ai ? "Making them uses a little Claude credit." : "Making them is free."}`), h("div", { className: "row" }, h("button", { className: "btn", type: "button", onclick: act(async () => { await call(`/api/profiles/${p.id}/cast`, {}); await c.refresh(true); }) }, "Make them now"))]);
  };
  const VIEW = {
    hello: () => h("div", { className: "startpage hello" }, h("div", null, h("h1", null, "From an idea to a finished post"), h("p", null, "Content Desk finds the idea, writes the script, makes the video and plans your week. First, a few short questions about your brand.")),
      h("div", { className: "row startgo" }, h("button", { className: "btn main", autofocus: true, onclick: act(() => open("who")) }, "Set up my brand")), h("p", { className: "soft small" }, "Your work is kept on this Mac. You can change every answer later.")),
    who: () => page(at.more ? "Who is the new brand?" : "Who are the posts for?", "A business, a shop or yourself.", [text("name", "Name", "Example: Sharma Dental"), choice("kind", "What are they?", [["service", "Service"], ["shop", "Shop or brand"], ["creator", "Creator"]], show), choice("language", "Language of the posts", [["hinglish", "Hinglish"], ["hindi", "Hindi"], ["english", "English"]], show),
      at.more ? h("label", { className: "row tick" }, h("input", { type: "checkbox", checked: !!v.is_client, onchange: (e) => { v.is_client = e.target.checked; } }), h("span", { className: "grow" }, "This is a client who answers or approves on their phone")) : null], async () => {
      const made = await call("/api/profiles" + (at.id ? "/" + at.id : ""), some("name", "kind", "language", "goal", "weekly", "is_client")); const id = at.id || made.id; localStorage.profile = id; vFor = id; await open("about", id);
    }),
    about: () => page("What do you do, and for whom?", "One exact line each. The more exact, the less your posts sound like everyone's.", [text("niche", "What you do", hint[0], 2), text("audience", "Who it is for", hint[1], 2), choice("goal", "What should posts bring?", [["leads", "Enquiries"], ["sales", "Sales"], ["reach", "New people"]], show)],
      async () => { await call(`/api/profiles/${p.id}`, some("name", "kind", "language", "goal", "weekly", "is_client")); await brand(some("niche", "audience")); await next(); }, { skip: "Later" }),
    ask: () => page("What do people ask you?", "Every real question becomes a post. Write three or more, in their words.", [text("asks", "Their questions, one on each line", hint[2], 4), text("pains", "What worries them before they say yes?", hint[3], 2)], async () => { await brand(some("asks", "pains")); await next(); }, { skip: "Later" }),
    look: () => {
      const f = h("input", { type: "file", accept: ".png,.svg,.jpg,.jpeg,.webp,.pdf", hidden: true, onchange: act(async () => { const x = f.files[0]; if (!x) return; b.textContent = "Reading it..."; b.disabled = true; try { await send(`/api/brandfile?profile=${p.id}&kind=logo&name=${encodeURIComponent(x.name)}`, x); await c.refresh(true); } finally { b.textContent = "Add logo"; b.disabled = false; f.value = ""; } }) });
      const b = h("button", { className: "btn", type: "button", onclick: () => f.click() }, p.logo ? "Change logo" : "Add logo"), colours = JSON.parse(p.found || "[]").slice(0, 6), paint = (x) => { v.color = x; col.value = x.toLowerCase(); show(); };
      const col = h("input", { type: "color", ariaLabel: "Main colour", value: (v.color || "#003DFB").toLowerCase(), oninput: (e) => paint(e.target.value) });
      const key = `site:${p.id}`, busy = !!s.jobs[key]?.busy, x = s.site, site = (b2) => call(`/api/profiles/${p.id}/site`, b2);
      const at2 = h("input", { type: "text", value: v.site, placeholder: "example.com", inputMode: "url", autocapitalize: "off", spellcheck: false, disabled: busy, ariaLabel: "Website", oninput: (e) => { v.site = e.target.value; }, onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); fetchIt.click(); } } });
      const fetchIt = h("button", { className: "btn", type: "button", disabled: busy, onclick: act(async () => { if (!v.site.trim()) { at2.focus(); return; } await site({ address: v.site }); await c.refresh(true); }) }, "Get branding");
      const found = x && !busy ? h("div", { className: "found" }, x.logo ? h("img", { className: "logo", src: "/brandfile/" + x.logo.f, alt: "Logo from your website" }) : null, h("div", { className: "dots", ariaHidden: "true" }, [...new Set([x.main, x.dark, x.accent].filter(Boolean))].map((k) => h("i", { style: { background: k } }))),
        h("p", { className: "small" }, ((t) => t[0].toUpperCase() + t.slice(1))([x.logo ? "logo" : "", x.colors.length ? "colours" : "", x.font?.f ? `the font ${x.font.name}` : ""].filter(Boolean).join(", ") || "nothing was found"), ` on ${x.address}`),
        h("div", { className: "row" }, h("button", { className: "btn", type: "button", onclick: act(async () => { await site({ use: { color: x.main || v.color || p.color, dark: x.dark || p.dark, accent: x.accent || p.accent, logo: !!x.logo, font: !!x.font?.f } }); if (x.main) v.color = x.main; v.site = x.address; toast("Saved. Correct below what is not right."); await c.refresh(true); }) }, "Use this"), h("button", { className: "btn link", type: "button", onclick: act(async () => { await site({ forget: true }); await c.refresh(true); }) }, "Not now"))) : null;
      return page("How should it look?", "It goes on every post and Reel. With a website, the app fills this in.", [found ?? h("div", { className: "field" }, h("span", null, "Website, if you have one"), h("div", { className: "row" }, h("span", { className: "grow" }, at2), fetchIt), working(c, key)), h("div", { className: "field" }, h("span", null, "Logo"), h("div", { className: "row" }, p.logo ? h("img", { className: "logo", src: logoOf(p), alt: "Your logo" }) : null, b, f, p.logo ? null : h("span", { className: "soft small" }, "Without one, the name is used."))),
        h("div", { className: "field" }, h("span", null, "Main colour"), h("div", { className: "row swatches" }, col, colours.map((x) => h("button", { type: "button", title: x, ariaLabel: `Use ${x}`, style: { background: x }, onclick: () => paint(x) })))),
        h("fieldset", { className: "field" }, h("legend", null, "Design style"), h("div", { className: "looks" }, [["bold", "Bold", "Your colour, big words"], ["clean", "Clean", "White, lots of space"], ["photo", "Photo", "The picture fills it"]].map(([k, t, d]) => h("label", null, h("input", { type: "radio", name: "s-look", checked: v.look === k, onchange: () => { v.look = k; show(); } }), h("span", null, h("span", null, h("b", null, t), h("small", null, d)))))))],
        async () => { await brand({ look: v.look, color: v.color || p.color, ...(p.logo ? {} : { nologo: true }) }); await next(); });
    },
    style: () => {
      const all = s.worlds ?? [], free = (w) => (w.kinds.find((k) => k.on) ?? w.kinds.find((k) => k.kind === w.start && !k.by) ?? w.kinds.find((k) => !k.by))?.kind, open3 = all.filter((w) => free(w) !== undefined), near = open3.filter((w) => w.why), list = near.length ? near : open3;
      const first = open3.find((w) => w.on && s.cast) ?? list[0]; v.world ??= first ? { id: first.id, kind: free(first) } : null;
      const tile = (w) => h("button", { type: "button", className: "world", ariaPressed: String(v.world?.id === w.id), onclick: (e) => { v.world = { id: w.id, kind: free(w) }; e.currentTarget.closest(".startpage").querySelectorAll(".world").forEach((t) => t.setAttribute("aria-pressed", String(t === e.currentTarget))); say(); show(); } }, h("img", { src: `/worlds/${w.id}${free(w)}.jpg`, alt: "" }), h("b", null, w.name), w.best ? h("span", { className: "soft small" }, "Fits best") : null);
      const why = h("p", { className: "small", role: "status" }), say = () => { const w = all.find((x) => x.id === v.world?.id); why.textContent = w ? `${w.line}.${w.why ? ` ${w.why}` : ""}` : ""; };
      const rest = open3.filter((w) => !list.includes(w)), sex = h("div", { className: "seg", hidden: !v.me.trim(), role: "radiogroup", ariaLabel: "This character is" }, [[false, "Man"], [true, "Woman"]].map(([k, t]) => h("label", null, h("input", { type: "radio", name: "s-sex", checked: v.woman === k, onchange: () => { v.woman = k; } }), h("span", null, t))));
      const people = h("div", { className: "field", hidden: v.draw !== "people" }, h("span", null, near.length ? "Styles that suit what you do" : "Style of the characters"), h("div", { className: "worlds" }, list.map(tile)), why, rest.length ? h("details", { open: rest.some((w) => w.id === v.world?.id) }, h("summary", null, `Other styles, ${rest.length}`), h("div", { className: "worlds" }, rest.map(tile))) : null,
        s.cast ? null : h("label", { className: "field" }, h("span", null, "Do you want to be a character?"), h("input", { type: "text", value: v.me, maxLength: 24, placeholder: "Your name, or leave it empty", oninput: (e) => { v.me = e.target.value; sex.hidden = !v.me.trim(); } })), s.cast ? null : sex);
      const plain = h("p", { className: "soft small", hidden: v.draw === "people" }, "Your colours, your font and your photos. The app learns how to move them from the Reels you like."); say();
      return page("When AI makes the video", "You can always film yourself instead. This is for the videos the app makes alone.", [
        s.canFilm ? h("fieldset", { className: "field" }, h("legend", null, "What is it made of?"), drawPick("s-draw", v.draw, (k) => { v.draw = k; people.hidden = k !== "people"; plain.hidden = k === "people"; show(); })) : h("p", null, "Your videos are motion graphics. For 3D characters, install Blender. It is free, from blender.org."), s.canFilm ? people : null, s.canFilm ? plain : null],
        async () => { const on = s.canFilm && v.draw === "people"; if (on && !s.cast && v.me.trim() && v.woman === null) throw new Error("Choose man or woman, so the character looks right."); await call(`/api/profiles/${p.id}/style`, { draw: on ? "people" : "motion", ...(on && !s.cast ? { world: v.world, face: { name: v.me, woman: v.woman === true } } : {}) }); await next(); });
    },
    folders: () => {
      const row = (key, title, why, set, there) => h("div", { className: "place" }, h("span", { className: "glyph" }, icon({ folder: "picture", refs: "reel", adrefs: "reel", done: "folder" }[key])), h("div", null, h("b", null, title), h("p", { className: "soft small" }, why), there ? pathLine(there) : null, h("div", { className: "row" },
        there ? h("button", { className: "btn", type: "button", onclick: act(() => call(`/api/profiles/${p.id}/open`, { what: key })) }, "Open folder") : null,
        h("button", { className: there ? "btn link" : "btn", type: "button", onclick: act(async () => { const to = await pickFolder(title); if (!to) return; const r = await call(`/api/profiles/${p.id}/${set}`, key === "adrefs" ? { ...to, ad: true } : to); if (!r.cancelled) toast("Folder saved."); await c.refresh(true); }) }, there ? "Use another" : "Choose folder"))));
      return page("Your folders", "Fill the first two now or later. The app finds new files by itself.", [row("folder", "Your photos and clips", "Used in your posts. The files are never changed or sent to Claude.", "folder", p.folder), row("refs", "Reels you like", "Three or more. Your scripts and edits learn from them, without copying.", "refsfolder", p.refs_folder), row("adrefs", "Ads you like", "Only when you run ads. Your ads learn from these, your posts do not.", "refsfolder", p.ad_refs_folder), row("done", "Your finished work", "Every finished Reel and post is saved here, ready to send.", "donefolder", p.done)], next);
    },
    claude: () => {
      const key = h("input", { type: "password", autocomplete: "off", spellcheck: false, placeholder: "sk-ant-..." });
      return page("Turn on the writer", "Claude writes your ideas and scripts. You pay Anthropic only for what you use, and the app shows what each video cost.", [field("Your Claude API key", key, "Kept in a private file on this Mac. Checking it is free."), h("p", { className: "small" }, h("a", { href: "https://platform.claude.com/settings/keys", target: "_blank", rel: "noreferrer" }, "Get a key"))],
        async () => { if (!key.value.trim()) { key.focus(); throw new Error("Paste your key first, or do this later."); } await call("/api/settings/key", { key: key.value.trim() }); key.value = ""; toast("The key works. Claude is on."); await open("done"); }, { go: "Turn on", skip: "Later" });
    },
    done: () => {
      const left = s.brand.steps.filter((x) => !x.ok), NAMES = { look: "Logo and design", folder: "Photos and clips", refs: "Reels you like", audience: "Who it is for", niche: "What you do" }, WHERE = { look: "look", folder: "folders", refs: "folders", audience: "about", niche: "ask" };
      const jump = (x) => open(x.key === "audience" && p.audience.length > 8 ? "ask" : x.key === "niche" && p.niche.length <= 8 ? "about" : WHERE[x.key]), finish = act(async () => { write(null); v = null; await c.refresh(true); await c.go(s.brand.ready ? "ideas" : "today"); });
      return h("div", { className: "startpage" }, h("div", null, h("h1", null, left.length ? "Nearly there" : `${p.name} is ready`), h("p", { className: "soft" }, left.length ? "Posts can be made when these are done. They also wait for you on Home." : "The questions you wrote are waiting as your first ideas.")),
        h("ul", { className: "need" }, s.brand.steps.map((x) => h("li", { className: x.ok ? "ok" : "" }, h("button", { type: "button", disabled: x.ok, onclick: act(() => jump(x)) }, h("i", null, x.ok ? icon("check") : null), h("b", null, NAMES[x.key]), h("span", null, x.ok ? "Done" : x.need))))),
        s.canFilm && s.draw === "people" ? castBox() : null,
        s.ai ? null : h("p", { className: "soft small" }, "Claude is off, so scripts start as outlines for you to fill in. Turn it on in Settings."),
        h("div", { className: "row startgo" }, h("button", { className: "btn main", onclick: finish }, left.length ? "Open Content Desk" : "See my first ideas")));
    },
  };
  show();
  const fresh = last !== step; last = step;
  const el = h("main", { className: "start" + (fresh && !document.hidden ? " enter" : "") }, h("section", { className: "starthalf" },
    h("header", null, h("span", { className: "mark" }, mark()), n < 0 ? h("b", null, "Content Desk") : h("div", { className: "bars", role: "progressbar", ariaLabel: "Setup", ariaValueMin: 1, ariaValueMax: steps.length, ariaValueNow: n + 1 }, steps.map((_, i) => h("i", { className: i <= n ? "on" : "" }))),
      n >= 0 ? h("button", { className: "btn link", type: "button", onclick: act(async () => { if (at.more && !at.id && s.profile) { write(null); v = null; return c.refresh(true); } await back(); }) }, at.more && !at.id ? "Cancel" : "Back") : null),
    (VIEW[step] ?? VIEW.hello)()), stage);
  if (fresh) requestAnimationFrame(() => el.querySelector("[autofocus], input[type=text], textarea, input[type=password]")?.focus({ preventScroll: true }));
  return el;
}
const logoOf = (p) => "/brandfile/" + JSON.parse(p.logo).f;

/** A brand the way people see it on their phone. */
function handset(look, src, p, name, say, col) {
  const img = (x) => h("img", { src: x, alt: "", draggable: false }), e = h("div", { className: `handset ${look}` }, img(src), h("div", { className: "by" }, p?.logo ? img(logoOf(p)) : h("i", null, [...name][0].toUpperCase()), h("b", null, name)), h("p", null, say));
  e.style.setProperty("--brand", col); e.style.setProperty("--onbrand", light(col) ? "#10131A" : "#fff"); return e;
}
/** The same phone on the Brand page, from what is saved. */
export function brandPhone(s) {
  const p = s.profile, w = s.worlds?.find((x) => x.on), k = w?.kinds.find((x) => x.on) ?? w?.kinds[0], first = (t) => (t || "").split("\n").map((x) => x.trim()).find(Boolean);
  return handset(p.look || "bold", k ? `/worlds/${w.id}${k.kind}.jpg` : "/worlds/toy2.jpg", p, p.name, first(p.asks) || first(p.niche) || p.name, p.color || "#003DFB");
}
/** The phone. Before the brand is saved it stands with two others, because no two brands get the same people. */
function picture(s, p, step) {
  const world = p && ((step === "style" && v.world && s.worlds?.find((w) => w.id === v.world.id)) || s.worlds?.find((w) => w.on)), kind = (step === "style" && world?.kinds.find((k) => k.kind === v.world?.kind)) || (world?.kinds.find((k) => k.on) ?? world?.kinds[0]), own = kind ? `/worlds/${world.id}${kind.kind}.jpg` : "/worlds/studio1.jpg", img = (x) => h("img", { src: x, alt: "", draggable: false });
  const say = (v.asks || "").split("\n").map((x) => x.trim()).find(Boolean) || (v.niche || "").trim() || HINT[v.kind][2].split("\n")[0], name = v.name.trim() || "Your brand", col = v.color || "#003DFB";
  const phone = handset(v.look, own, p, name, say, col);
  if (p) return h("div", { className: "solo" }, phone, h("p", { className: "soft small" }, `${name} has its own characters and world. No other brand here gets the same.`));
  return h("div", { className: "fan" }, h("div", { className: "handset wing" }, img("/worlds/toy0.jpg")), phone, h("div", { className: "handset wing" }, img("/worlds/stitch0.jpg")));
}
const light = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return r * .299 + g * .587 + b * .114 > 165; };
