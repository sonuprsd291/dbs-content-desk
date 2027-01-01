/** Tiny element builder. Text always goes in as text, never as HTML. */
export function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "style") Object.assign(e.style, v);
    else if (k in e && !["list", "form"].includes(k)) e[k] = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...kids.flat(9).filter((x) => x != null && x !== false));
  return e;
}
/** Tabs under a page title. items: [key, text, number]. `live` keeps the numbers up to date. */
/** A title for people to read: a blank that is still to be filled shows as a line, not as an instruction. */
export const plain = (t) => String(t ?? "").replace(/\[ADD:[^\]]*\]?/gi, "____").trim();
export const tabline = (label, items, on, go, live) => h("nav", { className: "tabline", ariaLabel: label }, items.map(([k, t, n]) => h("button", { type: "button", ariaCurrent: on === k ? "page" : null, onclick: () => go(k) }, t, n == null ? null : (() => { const e = h("span", { className: "n", hidden: !n }, n); if (live) e.dataset.n = k; return e; })())));
/** One page with several parts: the list with the state of each part on the left, the open part beside it. On a phone the list is a row on top. items: [key, text, icon, note, tone] */
export const split = (label, items, on, go, ...body) => h("div", { className: "split" }, h("nav", { className: "parts", ariaLabel: label }, items.map(([k, t, ic, note, tone]) => h("button", { type: "button", ariaCurrent: on === k ? "page" : null, onclick: () => go(k) }, icon(ic), h("span", null, h("b", null, t), note instanceof Node ? note : note ? h("small", { className: tone ?? "" }, note) : null)))), h("div", { className: "split-body" }, body));
/** A folder the way a person says it: the last places of the address. The whole address shows when the pointer rests on it. */
export const pathLine = (p) => h("p", { className: "path", title: p }, icon("folder"), h("span", null, p.split("/").filter(Boolean).slice(-3).join(" / ")));
const ICONS = {
  voice: "M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3", cost: "M7 4h10M7 8.500h10M7 4h3.500a4.500 4.500 0 0 1 0 9H7l7.500 7", phones: "M8 3h8v18H8zM11 18h2", captions: "M3.500 6h17v12h-17zM7 11h4M13.500 11H17M7 14.500h6", graphics: "M3.500 5h17v14h-17zM7 15.500l3-7 3 7M8 13h4M15.500 9v6.500M15.500 9h2.500", script: "M6 3h9l4 4v14H6zM9 9h6M9 13h7M9 17h5", people: "M9 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM3 19.500a6 6 0 0 1 12 0M16 5.300a3 3 0 0 1 0 5.400M17.500 14a6 6 0 0 1 3.500 5.500", products: "M4 8l8-4.500L20 8v8.500L12 21l-8-4.500zM4 8l8 4.500L20 8M12 12.500V21", cast: "M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM9 10h.01M15 10h.01M8.500 14c1.800 2.600 5.200 2.600 7 0", app: "M4 5h16v14H4zM4 9h16M7 7h.01",
  home: "M4 11l8-7 8 7v9h-5.500v-5.500h-5V20H4z", content: "M7 7h10v13H7zM10 3.500h10V17M4 9v11", plus: "M12 5v14M5 12h14", more: "M5 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2zM12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2zM19 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2z", reel: "M7 3h10v18H7zM10.500 9.500v5l4-2.500z", carousel: "M4 6h11v12H4zM18 7.500v9M21 9v6", picture: "M4 5h16v14H4zM4 16l5-5 4 4 2.500-2.500L20 17M15.500 9h.01", story: "M7 3h10v18H7zM10 6h4", text: "M5 6h14M5 10.500h14M5 15h9", video: "M3 6h18v12H3zM10 9.500v5l4.500-2.500z",
  today: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400", ideas: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900c.6.500 1 1.200 1 2.100h5c0-.9.4-1.600 1-2.100A6 6 0 0 0 12 3z", write: "M4 20l1-4L16.500 4.500l3 3L8 19zM14 7l3 3", shots: "M4 9h16v11H4zM4 9l15.500-4M8 8l2 -2.500M13 6.700l2-2.500",
  edit: "M6.500 5a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM6.500 14a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM8.700 8.700L20 17M8.700 15.300L20 7", publish: "M4 12l16-8-5 16-3.500-6.500zM11.500 13.500L20 4", book: "M5 4h14v16H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12M9 8h6", menu: "M4 7h16M4 12h16M4 17h16",
  reels: "M4 5h16v14H4zM4 9h16M9 5l-2 4M15 5l-2 4M10.500 12v4.500l4-2.250z", learn: "M4 5.500c3-1.500 5.500-1 8 1 2.500-2 5-2.500 8-1V19c-3-1.500-5.500-1-8 1-2.500-2-5-2.500-8-1zM12 6.500V20",
  plan: "M4 6h16v14H4zM4 10.500h16M8.500 3.500v4M15.500 3.500v4", answer: "M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3", check: "M4 12.500l5 5L20 6.500", results: "M4 20V11M10 20V4M16 20v-6M21 20H3",
  archive: "M4 5h16v4H4zM5.500 9v10h13V9M10 13h4", folder: "M3.500 6h6l2 2.500h9V19h-17z", unsure: "M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM9.600 9.600a2.400 2.400 0 1 1 3.500 2.100c-.8.400-1.100 1-1.100 1.900M12 16.500h.01", ai: "M11 4.500l2.200 5.800 5.800 2.200-5.800 2.200L11 20.500l-2.200-5.800L3 12.500l5.800-2.200zM19 3v4.500M16.750 5.250h4.500",
  moon: "M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z", sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400",
  settings: "M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4", down: "M6 9l6 6 6-6", clip: "M4 6h11v12H4zM15 10.500l5-3v9l-5-3", brand: "M12 3c4 5 6.500 8 6.500 11.500a6.500 6.500 0 0 1-13 0C5.500 11 8 8 12 3z", ask: "M4 5h16v11H9l-5 4zM12 8v5M9.500 10.500h5",
};
export function icon(name) {
  const ns = "http://www.w3.org/2000/svg", e = document.createElementNS(ns, "svg"), p = document.createElementNS(ns, "path");
  e.setAttribute("viewBox", "0 0 24 24"); e.setAttribute("class", "ic"); e.setAttribute("aria-hidden", "true"); p.setAttribute("d", ICONS[name]); e.append(p); return e;
}
/** The Content Desk mark: a C and a D that make one lens. The same shape is in icon.svg. */
export function mark() {
  const ns = "http://www.w3.org/2000/svg", e = document.createElementNS(ns, "svg"), p = document.createElementNS(ns, "path");
  e.setAttribute("viewBox", "0 0 64 64"); e.setAttribute("aria-hidden", "true"); p.setAttribute("fill", "currentColor"); p.setAttribute("d", "M29.500 14v10.200a8 8 0 0 0 0 15.600V50a18.200 18.200 0 0 1 0-36zM34.500 14a18.200 18.200 0 0 1 0 36z"); e.append(p); return e;
}
/** A part only the person can fill in. The same rule is in src/cut.ts. */
export const BLANK = /\[[Aa][Dd][Dd]\b|\bADD:/;
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export async function call(url, body) {
  let r;
  try { r = await fetch(url, body === undefined ? {} : { method: "POST", body: JSON.stringify(body) }); }
  catch { throw new Error("Could not reach Content Desk. Is it still running?"); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Something went wrong. Please try again.");
  return j;
}
/** The Mac app's own window: folders, notices and the Dock. Nothing happens in a browser. */
export const mac = (what, more) => window.webkit?.messageHandlers?.mac?.postMessage({ what, ...more });
export const inMac = !!window.webkit?.messageHandlers?.mac;
/** Asks for a folder. In the Mac app the window answers, in a browser the program behind it asks. Null when the person changed their mind. */
export async function pickFolder(title) {
  if (!inMac) { toast("Choose the folder in the Mac window."); return {}; }
  const path = await mac("folder", { text: title }); return path ? { path } : null;
}
let toastEl, toastTimer;
export function toast(text, action, fn) {
  toastEl?.remove(); clearTimeout(toastTimer);
  toastEl = h("div", { className: "toast", role: "status" }, h("span", null, text), action && h("button", { onclick: () => { toastEl.remove(); fn(); } }, action));
  document.body.append(toastEl);
  toastTimer = setTimeout(() => toastEl.remove(), action || text.length > 60 ? 9000 : 4000);
}
/** Runs a button's work once, and shows what went wrong. */
export const act = (fn) => async (ev) => {
  const b = ev?.currentTarget; if (b?.disabled) return;
  if (toastEl && !toastEl.querySelector("button")) toastEl.remove(); // an old message is not about this
  if (b) b.disabled = true;
  try { await fn(ev); } catch (e) { toast(e.message); } finally { if (b) b.disabled = false; }
};
/** How long something has been running, counted on the screen only. */
const passed = (at) => mmss(Math.max(0, (Date.now() - at) / 1000));
const since = (at) => { const e = h("span", { className: "soft small since", ariaHidden: "true" }, passed(at)); e.dataset.at = at; return e; };
setInterval(() => { for (const e of document.querySelectorAll(".since")) e.textContent = passed(+e.dataset.at); }, 1000);
/** Shows work that is still running, or why it stopped. */
export function working(c, key) {
  const j = c.s.jobs[key]; if (!j) return null;
  return j.busy ? h("div", { className: "field" }, h("p", { className: "busy" }, h("span", { role: "status" }, j.label), since(j.at)), h("div", { className: "row" }, h("p", { className: "soft small grow" }, j.stop ? "You can leave this page. It carries on." : j.label === "Stopping" ? "This takes a moment." : "You can leave this page. It carries on."), j.stop ? h("button", { className: "btn", onclick: act(async () => { await call(`/api/jobs/${encodeURIComponent(key)}/stop`, {}); await c.refresh(true); }) }, "Stop") : null)) : h("div", { className: "row" }, h("p", { className: "err grow", role: "alert" }, j.error), h("button", { className: "btn link", onclick: act(async () => { await call(`/api/jobs/${encodeURIComponent(key)}/clear`, {}); await c.refresh(true); }) }, "OK"));
}
export const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function send(url, blob, onProgress) {
  return new Promise((ok, no) => {
    const x = new XMLHttpRequest();
    x.open("POST", url);
    x.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch {} x.status < 300 ? ok(j) : no(new Error(j.error || "The upload failed.")); };
    x.onerror = () => no(new Error("The upload stopped. Your recording is still here, try again."));
    x.send(blob);
  });
}

/**
 * Record or upload one answer. uploadUrl(name) gives the address; done() runs after it is saved.
 * Phones on Wi-Fi have no live camera without https, so they use the phone's own camera app.
 */
export function recorder({ uploadUrl, done, main = "main" }) {
  const live = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  const box = h("div", { style: { display: "grid", gap: "14px" } });
  let mode = localStorage.mode === "audio" ? "audio" : "video", stream, rec, timer, raf, ctx, pending = null, dead = false;
  const stopAll = () => { clearInterval(timer); cancelAnimationFrame(raf); ctx?.close(); ctx = null; stream?.getTracks().forEach((t) => t.stop()); stream = null; };
  const show = (...x) => box.replaceChildren(...x.filter(Boolean));

  async function save(blob, name) {
    pending = { blob, name };
    const p = h("p", { className: "busy", role: "status" }, "Saving your answer");
    show(p);
    try { await send(uploadUrl(name), blob, (f) => { p.textContent = `Saving your answer ${Math.round(f * 100)}%`; }); pending = null; done(); }
    catch (e) { show(h("p", { className: "err" }, e.message), h("div", { className: "row" }, h("button", { className: "btn main", onclick: () => save(blob, name) }, "Try again"), h("button", { className: "btn", onclick: () => { pending = null; idle(); } }, "Record again"))); }
  }
  const filePick = (label, cls, capture) => {
    const input = h("input", { type: "file", accept: capture ? "video/*" : "video/*,audio/*", hidden: true, onchange: () => input.files[0] && save(input.files[0], input.files[0].name) });
    if (capture) input.setAttribute("capture", "user");
    return h("span", { style: { display: "contents" } }, input, h("button", { className: "btn " + cls, onclick: () => input.click() }, label));
  };

  function idle(err) {
    stopAll();
    if (!live) return show(filePick("Record on this phone", main + " grow", true), filePick("Choose a file", "", false));
    const seg = h("div", { className: "seg", role: "radiogroup", ariaLabel: "How to answer" }, [["video", "Video"], ["audio", "Voice only"]].map(([v, t]) =>
      h("label", null, h("input", { type: "radio", name: "mode", checked: mode === v, onchange: () => { mode = localStorage.mode = v; } }), h("span", null, t))));
    show(err && h("p", { className: "err", role: "alert" }, err), seg, h("div", { className: "row" }, h("button", { className: "btn grow " + main, onclick: act(open) }, "Answer this"), filePick("Upload a file", "", false)));
  }
  async function open() {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: mode === "video" ? { facingMode: "user", width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } } : false });
    } catch (e) {
      return idle(e.name === "NotAllowedError" ? "The browser blocked the camera or microphone. Allow it next to the address, or upload a file." : "No camera or microphone was found. Choose Voice only, or upload a file.");
    }
    if (dead) return stopAll();
    const time = h("span", { className: "time" }, "0:00");
    const bars = Array.from({ length: 32 }, () => h("i"));
    const hint = h("p", { className: "hint", role: "status", hidden: true }, "We cannot hear you. Check that the microphone is on.");
    const stage = h("div", { className: "stage" + (mode === "audio" ? " voice" : "") }, mode === "video" ? h("video", { className: "mirror", srcObject: stream, muted: true, autoplay: true, playsInline: true }) : h("div", { className: "wave", ariaHidden: "true" }, bars), time, hint);
    // Shows the real sound level, so a dead microphone is noticed before the answer is lost.
    try {
      ctx = new AudioContext(); const an = ctx.createAnalyser(); ctx.createMediaStreamSource(stream).connect(an);
      const d = new Uint8Array(an.fftSize), past = bars.map(() => 0); let lvl = 0, heard = Date.now(), last = 0;
      const tick = () => {
        an.getByteTimeDomainData(d); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v - 128));
        const now = Date.now(); if (m > 2) heard = now; hint.hidden = ctx?.state !== "running" || now - heard < 5000;
        const x = Math.min(1, m / 60); lvl = x > lvl ? x : lvl * 0.9;
        if (!calm()) stage.style.setProperty("--lvl", lvl.toFixed(2));
        if (mode === "audio" && now - last > 55) { last = now; past.push(lvl); past.shift(); bars.forEach((b, i) => { b.style.transform = `scaleY(${Math.max(0.04, past[i]).toFixed(2)})`; }); }
        raf = requestAnimationFrame(tick);
      };
      tick();
    } catch { /* The level display is an extra. Recording goes on without it. */ }
    const type = (mode === "video" ? ["video/mp4", "video/webm"] : ["audio/mp4", "audio/webm"]).find((t) => MediaRecorder.isTypeSupported(t));
    const parts = [];
    rec = new MediaRecorder(stream, { ...(type && { mimeType: type }), ...(mode === "video" && { videoBitsPerSecond: 8e6 }) });
    rec.ondataavailable = (e) => e.data.size && parts.push(e.data);
    let keep = true;
    rec.onstop = () => { stopAll(); if (dead) return; if (!keep) return idle(); save(new Blob(parts, { type: rec.mimeType }), "answer." + (rec.mimeType.includes("mp4") ? "mp4" : "webm")); };
    const t0 = Date.now();
    rec.start(1000);
    timer = setInterval(() => { time.textContent = mmss((Date.now() - t0) / 1000); }, 250);
    const row = h("div", { className: "row recbar" }, h("button", { className: "btn main grow", onclick: () => rec.state !== "inactive" && rec.stop() }, "Done"), h("button", { className: "btn", onclick: () => { keep = false; rec.state !== "inactive" && rec.stop(); } }, "Start over"));
    show(stage, row);
    row.scrollIntoView({ block: "end" });
  }
  idle();
  return { el: box, busy: () => !!(stream || pending), stop: () => { dead = true; if (rec && rec.state !== "inactive") rec.stop(); stopAll(); } };
}
/** What each kind of AI work is called, and what it cost. */
export const WORK = { think: "Thinking about your ideas", study: "Studying references", looks: "Making looks from references", playbook: "Updating the playbook", week: "Choosing topics", hooks: "Writing hooks", script: "Writing scripts", revise: "Changing scripts", check: "Scoring scripts", shots: "Planning shots", board: "Drawing storyboards", edit: "Planning edits", video: "Editing videos", voice: "Making AI voices", captions: "Making captions shorter", voicetext: "Hindi letters for AI voices", voicecheck: "Listening to AI voices", posts: "Making posts from answers", questions: "Writing questions", cast: "Making characters", day: "Making festival posts", post: "Writing posts", mix: "Planning the calendar", core: "Reading what is new", coretidy: "Improving the shared rules", arrange: "Changing the style of posts" };
export const usd = (n) => (n && n < 0.01 ? "under $0.01" : `$${n.toFixed(2)}`), uses = (n) => `${n} ${n === 1 ? "use" : "uses"}`;
export const useLine = (t, x, sub) => h("div", { className: "use" }, h("span", { className: "grow" }, t, h("span", { className: "soft small block" }, sub ?? uses(x.n))), h("b", null, x.purpose === "voice" ? h("span", { className: "soft small" }, "See its account") : usd(x.usd)));
/** Says at a glance whether something is an ad or organic. */
export const kindTag = (ad) => h("span", { className: `kind${ad ? " ad" : ""}` }, ad ? "Ad" : "Organic");

export const SIZE = { ECU: "Detail", CU: "Close", MCU: "Medium close", MS: "Medium", MWS: "Medium wide", MLS: "Medium wide", WS: "Wide", FS: "Full", LS: "Wide", EWS: "Very wide" };
/** Counts how often a shot was filmed, and stars the best take. save({ takes }) or save({ best }). */
export function takesRow(x, save) {
  const n = x.takes ?? 0, best = x.best ?? 0;
  return h("div", { className: "takes" }, h("div", { className: "row" }, h("span", { className: "grow" }, n ? `${n} ${n === 1 ? "take" : "takes"}` : "No takes yet"), h("button", { type: "button", className: "btn", ariaLabel: `One take less for shot ${x.n}`, disabled: !n, onclick: act(() => save({ takes: n - 1 })) }, "−"), h("button", { type: "button", className: "btn", ariaLabel: `One more take for shot ${x.n}`, disabled: n > 98, onclick: act(() => save({ takes: n + 1 })) }, "+")),
    n ? h("div", { className: "stars", role: "group", ariaLabel: `Best take of shot ${x.n}` }, Array.from({ length: n }, (_, i) => h("button", { type: "button", ariaPressed: String(best === i + 1), ariaLabel: `Take ${i + 1} is the best`, onclick: act(() => save({ best: best === i + 1 ? 0 : i + 1 })) }, h("span", { ariaHidden: "true" }, best === i + 1 ? "★" : "☆"), i + 1))) : null,
    n ? h("p", { className: "soft small" }, best ? `Take ${best} is your best. The app looks at it first.` : "Tap the star of the best take.") : null);
}
