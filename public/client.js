import { act, call, h, icon, plain, recorder, toast } from "./common.js";
import { filmCard, filmPage, stopFilm } from "./film.js";
const base = location.pathname.replace(/\/$/, "");
const app = document.getElementById("app");
let rec, s;
const enc = encodeURIComponent;

async function load() {
  try { s = await call(base + "/state"); } catch (e) { return app.replaceChildren(h("main", null, h("h1", null, "This page is not available"), h("p", null, e.message))); }
  draw();
}
const top = () => h("header", { className: "top" }, h("div", null, h("span", { className: "dot", style: { background: s.color, color: s.ink } }, s.name[0]), h("strong", null, s.name)));
function draw() {
  rec?.stop(); rec = null; stopFilm();
  const f = /^#film\/(\d+)$/.exec(location.hash), film = f && s.films.find((x) => x.id === +f[1]);
  if (film) { document.title = plain(film.topic); return app.replaceChildren(top(), filmPage(film, (b) => call(`${base}/shot/${film.id}`, b), load)); }
  document.title = s.name;
  const waiting = s.posts.filter((p) => !p.client_state), seen = s.posts.filter((p) => p.client_state);
  const q = s.questions[0];
  if (q) rec = recorder({ main: waiting.length ? "" : "main", uploadUrl: (n) => `${base}/upload?question=${q.id}&name=${enc(n)}`, done: () => { toast("Saved. Thank you."); load(); } });
  app.replaceChildren(
    top(),
    h("main", null,
      s.films.length ? h("section", { className: "card" }, h("h2", null, s.films.length === 1 ? "1 video to film" : `${s.films.length} videos to film`), s.films.map(filmCard)) : null,
      waiting.length ? h("h1", null, waiting.length === 1 ? "1 post to approve" : `${waiting.length} posts to approve`) : null,
      waiting.map(card),
      q ? h("section", { className: "card ask" }, h("p", { className: "soft" }, s.questions.length === 1 ? "1 question for you. Answer like you are on a call." : `${s.questions.length} questions for you. Answer like you are on a call.`), h("p", { className: "q" }, q.text), rec.el) : null,
      !waiting.length && !q && !s.films.length ? h("section", { className: "card empty" }, h("span", { className: "glyph" }, icon("check")), h("h1", null, "All done"), h("p", { className: "soft" }, "There is nothing for you to do right now.")) : null,
      seen.length ? h("section", { className: "card" }, h("h2", null, "Already checked"), seen.map((p) => h("p", null, p.title + ": ", h("span", { className: p.client_state === "approved" ? "ok" : "soft" }, p.client_state === "approved" ? "approved" : "change asked")))) : null));
}
function card(p) {
  const note = h("textarea", { placeholder: "What should change?", ariaLabel: "What should change?" });
  const form = h("div", { hidden: true, className: "field" }, note, h("button", { className: "btn", onclick: act(async () => { await call(`${base}/posts/${p.id}`, { state: "change", note: note.value }); toast("Sent. Thank you."); load(); }) }, "Send"));
  const [a, b] = p.files;
  return h("article", { className: "card" },
    p.type === "reel" ? h("video", { className: "player", src: `${base}/media/${a}`, poster: `${base}/media/${b}`, controls: true, playsInline: true, preload: "metadata" })
      : !a ? null : h("div", { className: "slides" }, p.files.filter((f) => /\.(png|mp4)$/.test(f)).map((f, i) => (f.endsWith(".mp4") ? h("video", { src: `${base}/media/${f}`, controls: true, muted: true, playsInline: true, preload: "metadata" }) : h("img", { src: `${base}/media/${f}`, alt: `Slide ${i + 1}` })))),
    p.type === "video" ? h("strong", null, p.title) : null, h("p", { className: "caption" }, p.caption), p.body ? h("details", null, h("summary", null, "Script"), h("p", { className: "caption" }, p.body)) : null,
    h("div", { className: "row" }, h("button", { className: "btn main grow", onclick: act(async () => { await call(`${base}/posts/${p.id}`, { state: "approved" }); toast("Approved."); load(); }) }, "Approve"), h("button", { className: "btn", onclick: () => { form.hidden = false; note.focus(); } }, "Ask for a change")), form);
}
load();
addEventListener("hashchange", () => { scrollTo(0, 0); draw(); });
// The computer may have listened to the clips while the phone was away.
document.addEventListener("visibilitychange", () => { if (!document.hidden && location.hash.startsWith("#film/") && !document.querySelector(".prompter")) void load(); });
