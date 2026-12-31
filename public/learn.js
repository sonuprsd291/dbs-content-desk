import { awayRow } from "./archive.js";
import { coreView } from "./core.js";
import { act, call, h, icon, kindTag, send, tabline, toast, working, pickFolder, pathLine } from "./common.js";
const num = (n) => (n == null ? "" : n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}K` : String(n));
/** Ads and organic content learn apart: each has its own references, folder and playbook. */
const forAds = (c) => c.route[1] === "ads", side = (c, ad) => c.s.refs.filter((r) => r.ad === ad);
const tabs = (c) => tabline("Learn", [["learn", "References", c.s.refs.length], ["book", "Playbook"], ["book/style", "Video style"], ["book/core", "For every client"]], ["style", "core"].includes(c.route[1]) ? `book/${c.route[1]}` : c.route[0], (k) => c.go(forAds(c) && !k.includes("/") ? `${k}/ads` : k));
const sides = (c) => h("div", { className: "seg sides", role: "radiogroup", ariaLabel: "Learn for" }, [[false, "Organic"], [true, "Ads"]].map(([k, t]) => h("label", null, h("input", { type: "radio", name: "side", checked: forAds(c) === k, onchange: () => c.go(k ? `${c.route[0]}/ads` : c.route[0]) }), h("span", null, t))));
const list = (a) => h("ul", { className: "list" }, a.map((x) => h("li", null, x)));
const cover = (r) => (r.pic ? h("img", { src: `/ref/${r.id}/cover`, alt: "", loading: "lazy" }) : h("span", { className: "nopic" }, icon("clip")));
let filter = "all", sort = "new";
const DID = { strong: "Strong", usual: "Usual", weak: "Weak", early: "Too new to tell", unknown: "" }, RANK = { strong: 0, usual: 1, early: 2, unknown: 2, weak: 3 };

export function learnView(c) {
  if (c.route[1] === "ref") return refView(c);
  if (c.route[0] === "book") return [h("h1", null, "Learn"), tabs(c), ...(c.route[1] === "core" ? coreView(c) : c.route[1] === "style" ? styleView(c) : [sides(c), ...bookView(c)])];
  return [h("h1", null, "Learn"), tabs(c), sides(c), ...refsView(c)];
}

// ---------- references ----------
function refsView(c) {
  const { s } = c, ad = forAds(c), all = side(c, ad), id = s.profile.id, dir = ad ? s.profile.ad_refs_folder : s.profile.refs_folder;
  const pass = { all: () => true, use: (r) => r.verdict === "use", format: (r) => r.verdict === "format", skip: (r) => r.verdict === "skip" };
  const by = { new: (a, b) => b.id - a.id, hook: (a, b) => (b.score ?? 0) - (a.score ?? 0), did: (a, b) => RANK[a.did.level] - RANK[b.did.level] || (b.did.times ?? 0) - (a.did.times ?? 0) };
  const box = h("div", { className: "covers" });
  const paint = () => { const show = all.filter(pass[filter]).sort(by[sort]); box.replaceChildren(...(show.length ? show.map((r) => h("button", { type: "button", onclick: () => c.go("learn/ref/" + r.id) }, h("div", { className: "pic9" }, cover(r), kindTag(r.ad), r.length ? h("i", null, `${Math.round(r.length)}s`) : null), h("b", null, r.title),
    h("span", null, s.jobs[`ref:${r.id}`]?.busy ? "Being studied" : [DID[r.did.level], r.likes != null ? `${num(r.likes)} likes` : "", r.score ? `Opening ${r.score}/10` : "", r.studied ? "" : "Not studied"].filter(Boolean).join(", ")))) : [h("p", { className: "soft" }, all.length || !ad ? "Nothing here." : "No ads saved yet. Put ads you like in the folder, or paste a link.")])); };
  const count = (k) => all.filter(pass[k]).length;
  const studied = all.filter((r) => r.studied).length;
  paint();
  return [h("div", { className: "home addfirst" }, h("div", null, h("section", { className: "card" }, h("h2", null, `${all.length} ${ad ? (all.length === 1 ? "ad" : "ads") : "references"}, ${studied} studied`),
      h("div", { className: "row" }, h("select", { ariaLabel: "Show", onchange: (e) => { filter = e.target.value; paint(); } }, [["all", "All"], ["use", "Right for us"], ["format", "Format only"], ["skip", "Not for us"]].map(([k, t]) => h("option", { value: k, selected: filter === k }, `${t} (${count(k)})`))),
        h("select", { ariaLabel: "Sort", onchange: (e) => { sort = e.target.value; paint(); } }, [["new", "Newest first"], ["hook", "Best opening first"], ["did", "Best performing first"]].map(([k, t]) => h("option", { value: k, selected: sort === k }, t)))), box)),
    h("div", null, addRef(c), h("section", { className: "card" }, h("h2", { className: "withkind" }, ad ? "Your folder of saved ads" : "Your folder of saved Reels", kindTag(ad)), h("p", { className: "soft" }, ad ? (dir ? "Every new video or picture you save here is picked up within a minute, also from folders inside it. Only your ads learn from these." : "Choose the folder where you save ads. Videos, pictures and folders inside it are read.") : dir ? "Every new video you save here is picked up within a minute." : "Choose the folder where you save Reels. New ones are then picked up by themselves."), dir ? pathLine(dir) : null,
      h("div", { className: "row" }, h("button", { className: "btn", onclick: act(async () => { const to = await pickFolder(ad ? "Ads you like" : "Reels you like"); if (!to) return; await call(`/api/profiles/${id}/refsfolder`, { ...to, ad }); await c.refresh(true); }) }, dir ? "Change folder" : "Choose folder"), dir ? h("button", { className: "btn", onclick: act(() => call(`/api/profiles/${id}/open`, { what: ad ? "adrefs" : "refs" })) }, "Open folder") : null))))];
}
let asAd = null, asAt = ""; // what the next one is, until another tab or profile is open
function addRef(c) {
  const at = `${c.s.profile.id} ${forAds(c)}`; if (asAt !== at) { asAt = at; asAd = null; }
  let ad = asAd ?? forAds(c); const id = c.s.profile.id, link = h("input", { type: "text", inputMode: "url", autocapitalize: "off", placeholder: ad ? "https://" : "https://www.instagram.com/reel/...", ariaLabel: ad ? "Link to the ad" : "Link to the Reel" }), learn = h("textarea", { rows: 2, placeholder: ad ? "Example: how the price is shown" : "Example: how the numbers come in" });
  const file = h("input", { type: "file", accept: "video/*,image/*", multiple: true });
  const go = h("button", { className: "btn main", onclick: act(async () => {
    const files = [...file.files].slice(0, 6), vid = files.find((f) => f.type.startsWith("video/")), up = vid ? [vid] : files;
    if (!link.value.trim() && !up.length) { link.focus(); return toast("Paste a link or choose a video."); }
    const { id: rid } = await call(`/api/profiles/${id}/refs`, { link: link.value.trim(), learn: learn.value, file: up.length > 0, ad });
    try { for (const [i, f] of up.entries()) await send(`/api/refvideo?ref=${rid}&n=${i}&of=${up.length}&name=${encodeURIComponent(f.name)}`, f, (x) => { go.textContent = `Saving ${Math.round(((i + x) / up.length) * 100)}%`; }); }
    finally { go.textContent = "Add and study"; document.activeElement?.blur(); }
    asAd = null; await c.go("learn/ref/" + rid);
  }) }, "Add and study");
  const which = h("fieldset", { className: "field" }, h("legend", null, "What is it?"), h("div", { className: "seg" }, [[false, "Organic Reel"], [true, "Ad"]].map(([k, t]) => h("label", null, h("input", { type: "radio", name: "refkind", checked: ad === k, onchange: () => { asAd = k; const old = card, next = addRef(c); next.querySelector("input[type=text]").value = link.value; next.querySelector("textarea").value = learn.value; const f = next.querySelector("input[type=file]"); if (file.files.length) f.files = file.files; if (old.querySelector("details")?.open) next.querySelector("details").open = true; old.replaceWith(next); next.querySelector("input[type=radio]:checked").focus(); } }), h("span", null, t)))), h("p", { className: "soft small" }, ad ? "Only your ads learn from it." : "Only your organic content learns from it."));
  const card = h("section", { className: "card" }, h("h2", null, ad ? "Add an ad you like" : "Add a Reel you like"), which, h("div", { className: "field" }, c.s.canFetch ? h("label", { className: "field" }, h("span", null, "Paste its link"), link) : null,
    h("details", { open: !c.s.canFetch }, h("summary", null, icon("ask"), c.s.canFetch ? ad ? "Or add the video or picture, or say what you like" : "Or add the video, or say what you like" : "Add its video"), h("div", { className: "field" }, h("label", { className: "field" }, h("span", null, ad ? "Its video or picture, or up to 6 screenshots" : "Its video, or up to 6 screenshots"), file), h("label", { className: "field" }, h("span", null, "What do you like about it? (optional)"), learn))), h("div", { className: "row" }, go)));
  return card;
}

const PARTS = [["hook_text", "Opening"], ["story", "Storytelling"], ["visuals", "Visuals"], ["sound", "Music and sound"], ["edit", "Editing"], ["captions", "Words on screen"], ["motion", "Movement"], ["engage", "What makes people react"]];
const AD_PARTS = [["who", "Who it is for"], ["concept", "Concept"], ["present", "How it is presented"], ["product", "Product or service placement"], ["offer", "Offer"], ["proof", "Proof"], ["doubt", "Doubt it answers"], ["ask", "Call to action"]];
const partList = (names, from) => names.filter(([k]) => from[k]).map(([k, t]) => h("div", { className: "part" }, h("h3", null, t), h("p", null, from[k])));
export const five = (st) => [...partList(AD_PARTS, st.ad ?? {}), ...partList(PARTS, st)];
function performed(c, r, card) {
  const did = card?.did; if (!did) return null;
  const box = (k, t) => h("label", { className: "field" }, h("span", null, t), h("input", { type: "number", min: 0, step: 1, inputMode: "numeric", value: r[k] ?? "", onchange: act(async (e) => { await call(`/api/refs/${r.id}`, { [k]: e.target.value }); await c.refresh(true); }) }));
  const at = r.stats_at ? new Date(r.stats_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "";
  return h("section", { className: "card" }, h("h2", null, { strong: "It performed strongly", usual: "It performed as usual", weak: "It performed weakly", early: "Too new to tell", unknown: "How did it perform?" }[did.level]), h("p", null, did.line),
    r.asks ? h("p", { className: "soft" }, "It asks people to comment a word, so many comments do not mean it was better.") : null,
    h("p", { className: "soft small" }, did.level === "weak" ? "The app learns little from this one." : did.level === "strong" ? "The app learns the most from strong ones." : "The app learns less from this one than from strong ones."),
    h("details", { open: !!(r.views || r.usual) }, h("summary", null, icon("results"), "Add the views for a surer answer"), h("div", { className: "field" }, h("p", { className: "soft" }, "Instagram shows views in its app, but does not give them to us. Open the creator's Reels page and type what you see."), h("div", { className: "row" }, box("views", "Views of this Reel"), box("usual", "Usual views of this creator")))),
    r.link ? h("div", { className: "row" }, h("button", { className: "btn", onclick: act(async (e) => { const b = e.currentTarget; b.disabled = true; b.textContent = "Checking"; try { await call(`/api/refs/${r.id}/numbers`, {}); } finally { b.disabled = false; b.textContent = "Check its numbers"; } await c.refresh(true); }) }, "Check its numbers"), at ? h("span", { className: "soft small" }, `Checked ${at}`) : null) : null);
}
function refView(c) {
  const { s } = c, r = s.ref; if (!r || r.id !== Number(c.route[2])) return [h("p", { className: "soft" }, "This reference is not there any more."), h("div", { className: "row" }, h("button", { className: "btn", onclick: () => c.go("learn") }, "All references"))];
  const ad = !!r.ad, list0 = ad ? "learn/ads" : "learn", like = () => { const skill_id = s.skills.find((x) => !!x.ad === ad && x.refs.includes(r.id))?.id; return ad ? { ref_id: r.id, skill_id, ad: {} } : { ref_id: r.id, skill_id }; };
  // A picture ad leads to a picture ad, a video to a video.
  const make = (topic) => (ad && !r.video ? c.newItem({ type: "picture", topic, ad: { ref: r.id } }) : c.newReel({ ...like(), ...(topic ? { topic } : {}) }));
  const st = r.study, f = r.facts, job = s.jobs[`ref:${r.id}`], card = s.refs.find((x) => x.id === r.id);
  const file = h("input", { type: "file", accept: "video/*,image/*", multiple: true, hidden: true, onchange: act(async () => { const up = [...file.files].slice(0, 6); for (const [i, x] of up.entries()) await send(`/api/refvideo?ref=${r.id}&n=${i}&of=${up.length}&name=${encodeURIComponent(x.name)}`, x); file.value = ""; await c.refresh(true); }) });
  const fact = (v, t) => h("div", null, h("b", null, v), h("span", null, t));
  const words = h("textarea", { value: r.words, rows: 5, ariaLabel: "What is said", onchange: act(async () => { await call(`/api/refs/${r.id}`, { words: words.value }); toast("Saved."); }) });
  const study = h("button", { className: "btn" + (st ? "" : " main"), disabled: job?.busy, onclick: act(async () => { await call(`/api/refs/${r.id}/study`, {}); await c.refresh(true); }) }, st ? "Study it again" : "Study it");
  return [h("div", null, h("button", { className: "btn link back", onclick: () => c.go(list0) }, ad ? "All saved ads" : "All references")), kindTag(ad), h("h1", null, r.title),
    h("section", { className: "card two" }, r.video ? h("video", { className: "player", src: `/ref/${r.id}/video`, poster: card?.pic ? `/ref/${r.id}/cover` : "", controls: true, playsInline: true, preload: "none" }) : null,
      h("div", { className: "field" }, h("p", { className: "soft small" }, [r.source, r.likes != null ? `${r.likes.toLocaleString("en-IN")} likes` : "", r.comments != null ? `${r.comments.toLocaleString("en-IN")} comments` : ""].filter(Boolean).join(", ")), r.format ? h("p", null, r.format) : null,
        working(c, `ref:${r.id}`),
        st ? h("div", { className: "field" }, h("h2", null, "Take these three things"), list(st.takeaways)) : h("p", null, r.learn),
        h("fieldset", { className: "field" }, h("legend", null, "Use it for this profile?"), h("div", { className: "seg" }, [["use", "Yes"], ["format", "Format only"], ["skip", "No"]].map(([k, t]) => h("label", null, h("input", { type: "radio", name: "verdict", checked: r.verdict === k, onchange: act(async () => { await call(`/api/refs/${r.id}`, { verdict: k }); await c.refresh(true); }) }), h("span", null, t))))), r.why ? h("p", { className: "soft small" }, r.why) : null,
        h("fieldset", { className: "field" }, h("legend", null, "What learns from it?"), h("div", { className: "seg" }, [[false, "Organic"], [true, "Ads"]].map(([k, t]) => h("label", null, h("input", { type: "radio", name: "learnfor", checked: ad === k, disabled: job?.busy, onchange: act(async () => { await call(`/api/refs/${r.id}`, { ad: k }); await c.refresh(true); }) }), h("span", null, t))))), ad && st && !st.ad ? h("p", { className: "soft small" }, "It was studied as a Reel. Press Study it again to learn its concept, offer and product placement.") : null,
        h("div", { className: "row" }, st ? h("button", { className: "btn main", onclick: () => make() }, ad ? "Make an ad like this" : "Make a Reel like this") : r.video || card?.pic || r.words || r.link ? study : h("button", { className: "btn main", onclick: () => file.click() }, "Add its video"), r.link ? h("a", { className: "btn", href: r.link, target: "_blank", rel: "noreferrer" }, "Open the post") : null, file))),
    performed(c, r, card),
    f ? h("section", { className: "card" }, h("h2", null, "Measured from the video"), h("div", { className: "facts" }, fact(`${f.length}s`, "long"), fact(f.cuts.length, f.cuts.length === 1 ? "hard cut" : "hard cuts"), fact(f.firstCut == null ? "None" : `${f.firstCut}s`, "first cut"), fact(`${f.shot}s`, "average shot"), fact(`${f.longest}s`, "longest shot"), fact(f.loud == null ? "None" : f.loud, "loudness (LUFS)")),
      h("details", null, h("summary", null, icon("clip"), "See the frames and the sound"), h("div", { className: "field" }, h("p", { className: "soft small" }, "The first five frames are from the first three seconds."), h("div", { className: "wide" }, h("img", { src: `/ref/${r.id}/sheet`, alt: "20 frames of the video", loading: "lazy" })), f.sound ? [h("p", { className: "soft small" }, "The sound from start to end. Bright is loud, low sounds are at the bottom."), h("img", { className: "wave9", src: `/ref/${r.id}/wave`, alt: "Picture of the sound", loading: "lazy" })] : null))) : null,
    st?.ad ? h("section", { className: "card" }, h("h2", null, "The marketing in it"), partList(AD_PARTS, st.ad)) : null,
    st ? h("section", { className: "card" }, h("h2", null, "How it is made"), partList(PARTS, st), st.beats ? h("details", null, h("summary", null, icon("plan"), "Second by second"), h("p", { className: "caption" }, st.beats)) : null) : null,
    st ? h("section", { className: "card" }, h("h2", null, "What to do with it"), h("div", { className: "part" }, h("h3", null, "Borrow"), h("p", { className: "caption" }, st.borrow)), h("div", { className: "part" }, h("h3", null, "Why it works"), h("p", { className: "caption" }, st.working)), h("div", { className: "part" }, h("h3", null, "Where it loses people"), h("p", { className: "caption" }, st.weak)),
      h("p", { className: "soft small" }, `Claude's judgement out of 10: opening ${st.scores.hook}, holding attention ${st.scores.retention}, visuals ${st.scores.visual}, the ask ${st.scores.cta}.`)) : null,
    st?.ideas.length ? h("section", { className: "card" }, h("h2", null, `${ad ? "Ad ideas" : "Ideas"} for ${s.profile.name}`), st.ideas.map((t) => h("div", { className: "row off" }, h("span", { className: "grow" }, t), h("button", { className: "btn", onclick: () => make(t) }, "Use it")))) : null,
    h("section", { className: "card" }, h("details", null, h("summary", null, icon("ask"), "What is said"), h("div", { className: "field" }, words)), h("hr"), h("div", { className: "row" }, st ? study : null, st || !r.video ? h("button", { className: "btn", onclick: () => file.click() }, r.video ? "Change the video" : "Add its video") : null, awayRow(c, { kind: "ref", id: r.id, title: r.title }, () => c.go(list0))))];
}

// ---------- playbook ----------
function bookView(c) {
  const { s } = c, ad = forAds(c), b = ad ? s.adBook : s.book, key = `${ad ? "adbook" : "book"}:${s.profile.id}`, skills = s.skills.filter((k) => !!k.ad === ad), id = s.profile.id, studied = side(c, ad).filter((r) => r.studied && r.verdict !== "skip").length;
  const mine = h("textarea", { rows: 5, maxLength: 6000, value: s.profile.instructions || "", placeholder: "Example: Never use red. Show my face in the first second. Keep every Reel under 30 seconds.", ariaLabel: "Your instructions" });
  const thumbs = (ids) => { const a = ids.map((x) => s.refs.find((r) => r.id === x)).filter(Boolean); return a.length ? h("div", { className: "seen" }, h("span", { className: "soft small" }, "Seen in"), a.map((r) => h("button", { type: "button", title: r.title, ariaLabel: r.title, onclick: () => c.go("learn/ref/" + r.id) }, cover(r)))) : null; };
  const fold = (title, n, ...kids) => h("details", { className: "ref" }, h("summary", null, h("span", { className: "grow" }, title), n ? h("span", { className: "soft small" }, n) : null), h("div", { className: "field" }, kids));
  const ownCard = h("section", { className: "card" }, h("h2", null, "Your instructions"), h("p", { className: "soft" }, ad ? "These always come first, for organic content and for ads." : "These always come first, in ideas, scripts, storyboards and editing."), mine, h("div", { className: "row" }, h("button", { className: "btn main", onclick: act(async () => { await call(`/api/profiles/${id}/instructions`, { text: mine.value }); mine.blur(); await c.refresh(true); toast("Saved. They count from now on."); }) }, "Save")), s.lessons.length ? [h("hr"), h("p", { className: "soft small" }, "Remembered from changes you asked for")] : null, s.lessons.map((x) => h("div", { className: "row off" }, h("span", { className: "grow" }, x.text), h("button", { className: "btn link", onclick: act(async () => { await call(`/api/lessons/${x.id}/remove`, {}); await c.refresh(true); }) }, "Remove"))));
  const auto = s.ai ? ad ? "New ads you save, your changes and what your own ads cost are learned by themselves, within about 10 minutes." : "New references, your changes and your results are learned by themselves, within about 10 minutes." : "Turn Claude on in Settings, then it learns by itself.";
  const update = [working(c, key), h("p", { className: "soft small" }, studied < 3 ? `Add ${3 - studied} more ${studied === 2 ? (ad ? "ad" : "reference") : ad ? "ads" : "references"} to start.` : auto), studied >= 3 && s.ai && (!b || b.fresh) ? h("div", { className: "row" }, h("button", { className: "btn", disabled: s.jobs[key]?.busy, onclick: act(async () => { await call(`/api/profiles/${id}/playbook`, { ad }); await c.refresh(true); }) }, "Learn now")) : null];
  if (!b) return [h("section", { className: "card" }, h("h2", null, "Nothing learned yet"), h("p", { className: "soft" }, ad ? "Your saved ads become a playbook of their own: concept, hook, presentation, product placement, offer, proof, doubts, editing and the ask. Until then your ads follow the built-in ad rules, not your organic playbook." : "Your references become instructions for topics, hooks, scripts, storyboards, cuts, editing and sound."), update), ownCard];
  const lately = (b.lately ?? []).slice(0, 4);
  return [h("div", { className: "home addfirst" }, h("div", null, h("section", { className: "card" }, h("h2", null, `What ${b.based_on} ${ad ? "ads" : "references"} taught us`), h("p", null, b.summary), lately.length ? [h("hr"), h("h3", null, "Learned lately"), lately.map((x) => h("div", { className: "field" }, h("span", { className: "soft small" }, new Date(x.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })), list(x.lines)))] : null, update),
    h("section", { className: "card" }, h("h2", null, "The rules"), h("p", { className: "soft" }, ad ? "Every ad you write, plan and edit uses these. Organic content does not." : "Every idea, script, storyboard and edit uses these."), b.parts.filter((p) => p.rules.length).map((p) => fold(p.name, `${p.rules.length} ${p.rules.length === 1 ? "rule" : "rules"}`, p.rules.map((r) => h("div", { className: "rule" }, h("p", null, r.text), thumbs(r.refs)))))),
    h("section", { className: "card" }, h("h2", null, `Formats (${skills.length})`), skills.map((k) => fold(k.name, k.length, h("p", null, k.use_when), h("p", null, h("b", null, "Opening: "), k.hook), list(k.steps), k.example ? h("p", null, h("b", null, "Example: "), k.example) : null, thumbs(k.refs), h("div", { className: "row" }, h("button", { className: "btn", onclick: () => c.newReel({ skill_id: k.id, ref_id: k.refs[0], ...(ad ? { ad: {} } : {}) }) }, "Use this format"))))),
    ad ? null : h("section", { className: "card" }, h("h2", null, "What makes people share"), h("p", null, b.viral.goal), fold("Why someone sends it to a friend", "", list(b.viral.triggers)), fold("The order to work in", "", h("ol", { className: "list" }, b.viral.steps.map((x) => h("li", null, x)))), fold("The check before filming", `${b.viral.gates.reduce((a, g) => a + g.max, 0)} points`, b.viral.gates.map((g) => h("p", null, h("b", null, `${g.name} (${g.max}): `), g.test))), fold("What this is based on", "", h("p", null, b.viral.evidence), h("p", null, b.viral.mix))),
    h("section", { className: "card" }, h("h2", null, "How scripts should sound"), h("p", null, b.voice.summary), fold("Do", "", list(b.voice.rules)), fold("Openings that sound real", "", list(b.voice.openers)), fold("Phrases to use", "", list(b.voice.moves)), fold("Asks that work", "", list(b.voice.ctas)), fold("Never", "", list(b.voice.avoid))),
    h("section", { className: "card" }, h("h2", null, "Edit style"), fold("Rules", "", list(b.edit.rules)), fold("By format", "", list(b.edit.formats)))), h("div", null, ownCard))];
}

// ---------- the world of the brand ----------
/** Every style with its variations. One tap shows a world, one button moves the brand into it. */
let looking = {}; // the world that is open stays open when the page is drawn again
function worldCard(c) {
  const { s } = c, id = s.profile.id; if (!s.worlds) return null;
  const busy = s.jobs[`cast:${id}`]?.busy, more = h("div", { className: "field" }), pic = (w, k) => h("img", { src: `/worlds/${w.id}${k}.jpg`, alt: "", loading: "lazy" });
  const tiles = s.worlds.map((w) => { const k = (w.kinds.find((x) => x.on) ?? w.kinds.find((x) => x.kind === w.start && !x.by) ?? w.kinds.find((x) => !x.by) ?? w.kinds[0]).kind; return h("button", { type: "button", className: "world", ariaPressed: String(w.on), onclick: () => show(w, k) }, pic(w, k), h("b", null, w.name), w.on || w.best || w.why ? h("span", { className: "soft small" }, w.on ? (w.best ? "Yours now, fits best" : "Yours now") : w.best ? "Fits best" : "Also fits") : null); });
  const near = tiles.filter((_, i) => s.worlds[i].on || s.worlds[i].why), far = tiles.filter((t) => !near.includes(t)), known = s.worlds.some((w) => w.why);
  function show(w, kind, move = true) {
    looking = { id, world: w.id, kind }; tiles.forEach((t, i) => t.setAttribute("aria-pressed", String(s.worlds[i] === w))); const x = w.kinds.find((k) => k.kind === kind), same = x.on;
    more.replaceChildren(h("p", null, `${w.line}.${w.why ? ` ${w.why}` : ""}`), h("div", { className: "worlds" }, w.kinds.map((k) => h("button", { type: "button", className: "world", ariaPressed: String(k.kind === kind), disabled: !!k.by, onclick: () => show(w, k.kind) }, pic(w, k.kind), h("b", null, k.name), k.by || k.on ? h("span", { className: "soft small" }, k.on ? "Yours now" : `Used by ${k.by}`) : null))),
      same ? "" : h("div", { className: "row" }, h("button", { className: "btn main", disabled: busy || !!x.by, onclick: act(async () => { await call(`/api/profiles/${id}/world`, { id: w.id, kind }); await c.refresh(true); toast(s.cast ? "Your characters are being made again in the new world." : "Saved. The next video is made in this world."); }) }, `Use ${w.name}, ${x.name}`)), same ? "" : h("p", { className: "soft small" }, "New videos are made in it. Videos you already have stay as they are."));
    if (move) more.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  const last = looking.id === id && s.worlds.find((w) => w.id === looking.world && w.kinds.some((k) => k.kind === looking.kind)); if (last) show(last, looking.kind, false);
  return h("section", { className: "card" }, h("h2", null, `The world of ${s.profile.name}`), h("p", { className: "soft" }, "Characters, sets, letters, movement and tune all come from it. No two brands share one."), working(c, `cast:${id}`),
    known ? [h("p", null, "These suit what this business does. The best one comes first."), h("div", { className: "worlds" }, near), far.length ? h("details", { open: far.some((t) => t.ariaPressed === "true") && !near.some((t) => t.ariaPressed === "true") }, h("summary", null, `Other styles, ${far.length}`), h("div", { className: "worlds" }, far)) : null]
      : [h("p", null, "Write what this business does under Brand, and the app puts the styles that suit it first."), h("div", { className: "worlds" }, tiles)], more,
    h("label", { className: "row tick" }, h("input", { type: "checkbox", checked: s.profile.follow !== 0, onchange: act(async (e) => { await call(`/api/profiles/${id}/brand`, { follow: e.target.checked }); await c.refresh(true); toast("Saved. It counts for the next video."); }) }), h("span", { className: "grow" }, "Follow the music", h("span", { className: "soft small block" }, "In filmed videos, cuts, captions and cards come with the beat when one is close."))));
}

// ---------- the editing style ----------
function styleView(c) {
  const { s } = c, l = s.look, id = s.profile.id, set = (part, value) => act(async () => { await call(`/api/profiles/${id}/look`, { part, value }); await c.refresh(true); });
  const key = encodeURIComponent(JSON.stringify([l.mine.map((k) => l[k]), s.book?.id, s.profile.color, s.profile.dark, s.profile.accent]));
  const why = l.make === "drawn" ? (l.why ?? []).filter((x) => x.what) : [];
  return [h("section", { className: "card" }, h("h2", null, l.make === "drawn" ? l.name : "Your video style"), h("p", null, l.idea), h("div", { className: "stills" }, ["Opening", "Words", "The turn", "Ending"].map((t, i) => h("figure", null, h("iframe", { src: `/look/${id}/${i}?${key}`, title: t, tabIndex: -1, loading: "lazy" }), h("figcaption", null, t)))), working(c, `book:${id}`),
      h("p", { className: "soft small" }, s.book?.look ? `Every video of ${s.profile.name} is made in this style. No other profile gets the same one.` : "This is only a starting mix. It becomes your own once your references are learned.")),
    worldCard(c),
    h("section", { className: "card" }, h("h2", null, "Change the details"), h("p", { className: "soft" }, "Your choice stays, whatever is learned later."), h("div", { className: "picks" }, Object.entries(l.parts).map(([k, p]) => h("label", { className: "field" }, h("span", null, p.label, l.mine.includes(k) ? h("em", null, " your choice") : null), h("select", { onchange: (e) => set(k, e.target.value)() }, l.mine.includes(k) ? h("option", { value: "" }, "Back to learned") : null, Object.entries(p.of).map(([v, t]) => h("option", { value: v, selected: l[k] === v }, t))))))),
    why.length ? h("section", { className: "card" }, h("h2", null, "Where it comes from"), why.map((w) => { const a = w.refs.map((x) => s.refs.find((r) => r.id === x)).filter(Boolean); return h("div", { className: "rule" }, h("p", null, w.what), a.length ? h("div", { className: "seen" }, a.map((r) => h("button", { type: "button", title: r.title, ariaLabel: r.title, onclick: () => c.go("learn/ref/" + r.id) }, cover(r)))) : null); })) : null];
}
