// Filming with the phone: a checklist for every scene, and the teleprompter.
import { legend, notes, panel } from "./board.js";
import { SIZE, act, h, icon, plain, takesRow } from "./common.js";

const shotsOf = (f) => `${f.shots.filter((x) => x.done).length} of ${f.shots.length} shots filmed`;
export const filmCard = (f) => h("a", { className: "li film", href: `#film/${f.id}` }, h("span", { className: "glyph" }, icon("shots")), h("span", null, h("b", null, plain(f.topic)), h("span", { className: "soft small block" }, f.shots.length ? shotsOf(f) : `${f.lines.length} lines to say`)));
/** The drawing of a shot. A press shows it large. */
export const pictureOf = (x) => h("button", { type: "button", className: "pic", ariaLabel: `Show shot ${x.n} large`, onclick: () => {
  const d = h("dialog", { className: "bigpic", ariaLabel: `Shot ${x.n}`, onclick: () => d.close(), onclose: () => d.remove() }, h("div", null, panel(x), notesOf(x), h("p", null, h("b", null, `Shot ${x.n}. `), x.action), x.light && x.draw?.place !== "card" ? h("p", { className: "soft small" }, h("b", null, "Light: "), x.light) : null, h("button", { type: "button", className: "btn" }, "Close"))); document.body.append(d); d.showModal();
} }, panel(x));
/** What the colours of the marks mean. */
export const legendOf = (shots) => { const l = legend(shots); return l.length ? h("p", { className: "legend small" }, l.map(([c, t]) => h("span", null, h("i", { style: { background: c } }), t))) : null; };
/** The light, the hook and the movement of one shot in words, each with its colour. */
export const notesOf = (x, light = true) => { const l = notes(x).slice(light || !(x.draw?.light && x.draw.light.kind !== "none" && x.draw.place !== "card") ? 0 : 1); return l.length ? h("p", { className: "legend small" }, l.map(([c, t]) => h("span", null, h("i", { style: { background: c } }), t))) : null; };
let close = null;
export const stopFilm = () => { close?.(); close = null; };
const frameOf = (x) => [SIZE[x.size] ?? x.size, x.angle, x.move].filter(Boolean).join(", ");

export function filmPage(f, save, reload) {
  const said = f.lines.filter((x) => x.said).length, mark = (x) => async (b) => { await save({ n: x.n, ...b }); await reload(); }, line = (t, v) => (v ? h("p", null, h("b", null, `${t}: `), v) : null);
  return h("main", null, h("div", { className: "row" }, h("a", { className: "btn link", href: "#" }, "Back")), h("h1", null, plain(f.topic)),
    h("section", { className: "card" }, h("p", null, [f.shots.length ? shotsOf(f) : "", f.listened ? `${said} of ${f.lines.length} lines are in your recording` : ""].filter(Boolean).join(". ") || `${f.lines.length} lines to say`),
      f.lines.length ? h("div", { className: "row" }, h("button", { className: "btn main grow", onclick: () => prompter(f) }, "Open the teleprompter")) : h("p", { className: "soft" }, "This script has no spoken lines."),
      f.listened || !f.lines.length ? null : h("p", { className: "soft small" }, "After your clips are edited on the computer, the lines you have said turn green.")),
    f.shots.map((x) => h("section", { className: "card" }, h("label", { className: "row tick" }, h("input", { type: "checkbox", checked: x.done, onchange: act((e) => mark(x)({ done: e.target.checked })) }), h("b", { className: "grow" }, `Scene ${x.n}`), h("span", { className: "soft small" }, x.time ? `${x.time}s` : "")),
      pictureOf(x), notesOf(x), line("Say", x.line), line("Show", [x.action, x.scene].filter(Boolean).join(". ").replace(/\.\. /g, ". ")), line("Framing", [frameOf(x), x.comp].filter(Boolean).join(". ")), line("On screen", x.text), line("Have ready", x.props), takesRow(x, mark(x)))),
    f.lines.length ? h("section", { className: "card" }, h("h2", null, "Every line"), h("ol", { className: "saylist" }, f.lines.map((x) => h("li", { className: x.said ? "said" : "" }, x.text, x.said ? h("span", { className: "small block" }, "In your recording") : null)))) : null);
}

const pref = (k, d) => { const n = parseFloat(localStorage[`prompt-${k}`]); return Number.isFinite(n) ? n : d; }, keep = (k, v) => { localStorage[`prompt-${k}`] = v; };
/** Big letters that move by themselves. Speed is in words a minute, so it fits every letter size. */
function prompter(f) {
  stopFilm();
  let speed = pref("speed", 130), size = pref("size", 40), flip = !!pref("mirror", 0), on = false, last = 0, at = 0, raf = 0, lock = null, now = -1;
  const words = Math.max(1, f.lines.reduce((a, x) => a + x.text.split(/\s+/).length, 0));
  const rows = f.lines.map((x) => h("p", { className: x.said ? "said" : "" }, x.who ? h("span", { className: "who" }, x.who) : null, x.text)), text = h("div", { className: "text" }, rows), view = h("div", { className: "view", onclick: () => play(!on) }, text);
  const scene = h("div", { className: "scene" }), go = h("button", { className: "btn main", onclick: () => play(!on) }, "Start");
  const show = () => { const mid = view.getBoundingClientRect().top + view.clientHeight * 0.3, i = Math.max(0, rows.findLastIndex((r) => r.getBoundingClientRect().top <= mid)); if (i === now) return; now = i; rows.forEach((r, n) => r.classList.toggle("now", n === i));
    const x = f.shots.find((y) => y.n === f.lines[i].scene); scene.replaceChildren(...(x ? [h("b", null, `Scene ${x.n}. ${frameOf(x)}`), h("span", null, [x.action, x.comp].filter(Boolean).join(" "))] : [h("b", null, `Line ${i + 1} of ${rows.length}`)])); };
  const tick = (t) => { if (!on) return; const d = last ? Math.min(0.1, (t - last) / 1000) : 0; last = t; if (Math.abs(view.scrollTop - at) > 2) at = view.scrollTop; at += (text.offsetHeight / words) * (speed / 60) * d; view.scrollTop = at; show(); if (view.scrollTop + view.clientHeight >= view.scrollHeight - 1) return play(false); raf = requestAnimationFrame(tick); };
  function play(yes) { on = yes; go.textContent = on ? "Pause" : "Start"; cancelAnimationFrame(raf); last = 0; if (on) { if (view.scrollTop + view.clientHeight >= view.scrollHeight - 1) view.scrollTop = 0; at = view.scrollTop; raf = requestAnimationFrame(tick); navigator.wakeLock?.request("screen").then((l) => { if (close) lock = l; else void l.release(); }, () => {}); } }
  const look = () => { box.style.setProperty("--say", `${size}px`); text.classList.toggle("flip", flip); now = -1; show(); };
  const slide = (t, k, min, max, step, get, set) => h("label", null, h("span", { className: "small" }, t), h("input", { type: "range", min, max, step, value: get(), oninput: (e) => { set(+e.target.value); keep(k, e.target.value); look(); } }));
  const box = h("div", { className: "prompter", role: "dialog", ariaLabel: "Teleprompter" }, scene, view, h("div", { className: "bar" }, h("div", { className: "row" }, go, h("button", { className: "btn", ariaPressed: String(flip), onclick: (e) => { flip = !flip; keep("mirror", +flip); e.currentTarget.setAttribute("aria-pressed", String(flip)); look(); } }, "Mirror"), h("button", { className: "btn", onclick: () => { play(false); view.scrollTop = 0; show(); } }, "From the top"), h("button", { className: "btn", onclick: stopFilm }, "Close")),
    h("div", { className: "sliders" }, slide("Speed", "speed", 60, 260, 5, () => speed, (v) => { speed = v; }), slide("Letter size", "size", 24, 88, 2, () => size, (v) => { size = v; }))));
  const key = (e) => { if (e.key === "Escape") stopFilm(); else if (e.key === " " && !e.target.closest("button, input")) { e.preventDefault(); play(!on); } };
  view.onscroll = () => { if (!on) show(); }; addEventListener("keydown", key); document.body.append(box); document.documentElement.style.overflow = "hidden"; look(); go.focus();
  close = () => { on = false; cancelAnimationFrame(raf); removeEventListener("keydown", key); void lock?.release(); lock = null; box.remove(); document.documentElement.style.overflow = ""; };
}
