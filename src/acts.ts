// Little scenes that act the sentence out: people drop away, money falls in a bin, an arrow misses. Drawn on a stage of 920 by 740.
import type { Brand } from "./design.ts";
import { esc, n3, type Hit, type Row } from "./scenes.ts";

export const ACTS = ["crowd", "bin", "target", "ring", "piles", "scale", "stamp", "break"] as const;
export const STAGE = { w: 920, h: 740 };
type Ctx = { id: string; b: Brand; rows: (Row & { t: number })[]; len: number; js: string[]; hits: Hit[]; ink: string; dark: boolean; icon: (name: string, size: number) => string; tag: (mark: string) => { bg: string; fg: string }; css: string; good: string; bad: string; label?: (sel: string, t: number) => string[] };
const num = (t: string) => Number(t.replace(/[^\d.]/g, "")) || 0;
/** Always the same numbers for the same place, so a video can be made again and looks the same. */
const rnd = (i: number, k = 1) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

export function act(name: string, c: Ctx): string {
  const { id, rows, len, js, hits, good: GREEN, bad: RED } = c, end = rows.length - 1, last = rows[end], at = (t: number) => n3(Math.max(0, Math.min(len - 0.15, t)));
  const shake = (sel: string, t: number, by = 16) => js.push(`tl.fromTo("${sel}",{x:${-by}},{x:${by},duration:.04,repeat:5,yoyo:true,immediateRender:false},${at(t)});`, `tl.set("${sel}",{x:0},${at(t + 0.25)});`);
  /** Labels that follow each other in one place. */
  const labels = (top: number, list = rows, size = 50) => list.map((y, i) => {
    const g = `${id}-l${rows.indexOf(y)}`, k = c.tag(y.mark), next = list[i + 1], text = [y.value, y.text].filter(Boolean).join(" "), s = Math.min(size, 860 / (Math.max(6, text.length) * 0.66));
    js.push(...(c.label ? c.label(`#${g}`, at(y.t)) : [`tl.fromTo("#${g}",{scale:0,opacity:0,rotation:-8},{scale:1,opacity:1,rotation:-2,duration:.24,ease:"back.out(2.2)"},${at(y.t)});`])); if (next) js.push(`tl.to("#${g}",{opacity:0,y:-40,duration:.12},${at(Math.max(y.t + 0.25, next.t - 0.08))});`);
    return `<div class="lab" id="${g}" style="top:${top}px"><b style="background:${k.bg};color:${k.fg};font-size:${n3(s)}px">${esc(text)}</b></div>`;
  }).join("");
  const at0 = (html: string, x: number, y: number, w: number, h: number, gid = "", more = "") => `<div${gid ? ` id="${gid}"` : ""} style="position:absolute;left:${n3(x)}px;top:${n3(y)}px;width:${n3(w)}px;height:${n3(h)}px;${more}">${html}</div>`;

  if (name === "crowd") {
    // Every figure is one person. The number of each row is how many are still there.
    const all = Math.max(1, num(rows[0].value) || 20), n = Math.min(100, all), cols = n > 50 ? 12 : n > 20 ? 8 : n > 8 ? 5 : Math.min(4, n), lines = Math.ceil(n / cols), w = Math.min(880 / cols, 170), h = Math.min(w * 1.05, 600 / lines), s = Math.min(w, h) * 0.86;
    const order = Array.from({ length: n }, (_, i) => i).sort((a, z) => rnd(a) - rnd(z)); let here = n; const goes = new Map<number, [number, number]>();
    rows.slice(1).forEach((y) => { const v = num(y.value), stay = !y.value ? here : Math.min(here, v ? Math.max(1, Math.round((v / all) * n)) : 0); order.slice(stay, here).forEach((k, i) => goes.set(k, [y.t + rnd(i, 3) * (y === last ? 0.25 : 0.5), y.t])); if (here > stay) hits.push({ t: at(y.t), kind: "whoosh" }); here = stay; });
    const left = (920 - cols * w) / 2, body = `<svg viewBox="0 0 40 44" width="${n3(s)}" height="${n3(s * 1.1)}"><circle cx="20" cy="11" r="10" fill="currentColor"/><path d="M1 44c0-14 7-21 19-21s19 7 19 21z" fill="currentColor"/></svg>`, base = c.dark ? "#FFFFFF" : c.b.main;
    const people = order.map((k) => {
      const g = `${id}-p${k}`, x = left + (k % cols) * w + (w - s) / 2, y = 95 + Math.floor(k / cols) * h, out = goes.get(k);
      js.push(`tl.fromTo("#${g}",{scale:0},{scale:1,duration:.2,ease:"back.out(2)"},${n3(0.04 + (k / n) * 0.4)});`);
      if (out) js.push(`tl.to("#${g}",{y:${n3(760 - y)},x:${n3((rnd(k, 5) - 0.5) * 260)},rotation:${n3((rnd(k, 7) - 0.5) * 300)},duration:.7,ease:"power2.in"},${at(out[0])});`, `tl.to("#${g}",{opacity:0,duration:.12},${at(out[0] + 0.56)});`);
      else if (rows.length > 1) { const few = here <= 3, i = order.indexOf(k); js.push(`tl.to("#${g}",{color:"${GREEN}",duration:.1},${at(last.t)});`, `tl.to("#${g}",{${few ? `x:${n3(460 + (i - (here - 1) / 2) * 260 - x - s / 2)},y:${n3(400 - y - s / 2)},scale:${n3(190 / s)}` : "scale:1.25"},duration:.42,ease:"back.out(1.6)"},${at(last.t + (few ? 0.3 : 0.15))});`); }
      return at0(body, x, y, s, s * 1.1, g, `color:${base}${out ? "" : ";z-index:2"}`);
    }).join("");
    return people + labels(0);
  }
  if (name === "bin") {
    const n = Math.max(4, Math.min(16, Math.round((len - 0.3) / 0.24))), step = Math.max(0.12, (len - 0.9) / n), end = last;
    const notes = Array.from({ length: n }, (_, i) => { const g = `${id}-n${i}`, x = 330 + (rnd(i) - 0.5) * 420, t = n3(0.05 + i * step), s = 120 + rnd(i, 2) * 50; js.push(`tl.fromTo("#${g}",{y:-340,x:0,rotation:${n3(rnd(i, 4) * 200 - 100)},opacity:1},{y:${n3(400)},x:${n3(395 - x)},rotation:${n3(rnd(i, 6) * 360 - 180)},duration:.72,ease:"power1.in",immediateRender:false},${t});`, `tl.set("#${g}",{opacity:0},${n3(t + 0.72)});`); if (i % 3 === 0) hits.push({ t: at(t + 0.68), kind: "tick" }); return at0(c.icon(i % 3 ? "money" : "coin", s), x, 40, s, s, g, "opacity:0"); }).join("");
    js.push(`tl.fromTo("#${id}-bin",{scaleY:1,transformOrigin:"50% 100%"},{scaleY:.94,duration:${n3(step / 2)},repeat:${Math.max(1, Math.floor((len - 0.8) / (step / 2)))},yoyo:true,ease:"sine.inOut"},.6);`);
    return notes + at0(c.icon("bin", 380), 270, 360, 380, 380, `${id}-bin`, "z-index:2") + labels(rows.length > 1 ? 0 : 520, rows.length > 1 ? rows.slice(0, -1) : [], 50) + `<div style="position:absolute;inset:0;z-index:3">${labels(500, [end], 84)}</div>`;
  }
  if (name === "target") {
    js.push(`tl.fromTo("#${id}-tg",{scale:0,rotation:-60},{scale:1,rotation:0,duration:.4,ease:"back.out(1.6)"},0);`, `tl.to("#${id}-tg",{y:-16,duration:.6,repeat:${Math.max(1, Math.floor((len - 0.5) / 0.6) - 1)},yoyo:true,ease:"sine.inOut"},.45);`);
    const arrows = rows.map((y, i) => {
      const g = `${id}-a${i}`, bad = y.mark === "bad", x = bad ? (i % 2 ? 760 : 225) : 460, yy = bad ? 150 + i * 60 : 415, t = Math.max(0.35, y.t); js.push(`tl.fromTo("#${g}",{x:-700,y:520,opacity:1},{x:0,y:0,duration:.26,ease:"power3.in"},${at(t)});`, `tl.fromTo("#${g}-r",{rotation:-9},{rotation:0,duration:.6,ease:"elastic.out(1.6,.18)",immediateRender:false},${at(t + 0.26)});`); hits.push({ t: at(t), kind: "whoosh" }, { t: at(t + 0.26), kind: "thud" }); if (!bad) shake(`#${id}-sh`, t + 0.26);
      return at0(`<div id="${g}-r" style="transform-origin:100% 0"><svg width="300" height="230" viewBox="0 0 300 230"><path d="M22 214L286 12" stroke="${bad ? RED : c.dark ? "#fff" : "#0E0F13"}" stroke-width="13" stroke-linecap="round"/><path d="M299 2l-46 8 24 34z" fill="${bad ? RED : c.dark ? "#fff" : "#0E0F13"}"/><path d="M10 224l12-46 30 38zM34 206l12-46 30 38z" fill="${bad ? RED : GREEN}"/></svg></div>`, x - 298, yy, 300, 230, g, "opacity:0;z-index:2");
    }).join("");
    return `<div id="${id}-sh" style="position:absolute;inset:0">${at0(c.icon(rows.every((y) => y.mark === "bad") ? "miss" : "target", 520).replace(/<path[^>]*stroke[^>]*\/>/g, "").replace("0 0 100 100", "4 8 88 88"), 214, 145, 520, 520, `${id}-tg`, "background:#fff;border-radius:50%;box-shadow:0 0 0 22px #fff,0 40px 70px -20px rgba(3,8,30,.5)")}${arrows}</div>${labels(0)}`;
  }
  if (name === "ring") {
    const stop = last.mark === "bad" ? last.t : len, runs = Math.max(1, Math.floor(stop / 0.85));
    for (let i = 0; i < runs; i++) { const t = n3(0.1 + i * 0.85); js.push(`tl.fromTo("#${id}-ph",{rotation:-10},{rotation:10,duration:.055,repeat:7,yoyo:true,immediateRender:false},${t});`, `tl.set("#${id}-ph",{rotation:0},${n3(t + 0.46)});`); if (i < 5) hits.push({ t, kind: "tick" }); }
    const waves = Array.from({ length: Math.min(12, runs * 2) }, (_, i) => { const g = `${id}-w${i}`; js.push(`tl.fromTo("#${g}",{scale:.5,opacity:.8},{scale:1.7,opacity:0,duration:.8,ease:"power1.out"},${n3(0.1 + i * 0.425)});`); return at0("", 250, 200, 420, 420, g, `border:12px solid ${c.dark ? "#fff" : c.b.main};border-radius:50%;opacity:0`); }).join("");
    const no = last.mark === "bad"; if (no) { js.push(`tl.set("#${id}-ok",{opacity:0},${at(last.t)});`, `tl.fromTo("#${id}-no",{opacity:0,scale:1.4},{opacity:1,scale:1,duration:.16,ease:"power4.in"},${at(last.t)});`); shake(`#${id}-sh`, last.t + 0.16); hits.push({ t: at(last.t), kind: "thud" }); }
    return `<div id="${id}-sh" style="position:absolute;inset:0">${waves}<div id="${id}-ph" style="position:absolute;left:220px;top:170px;width:480px;height:480px">${at0(c.icon("ring", 480), 0, 0, 480, 480, `${id}-ok`)}${no ? at0(c.icon("missed", 480), 0, 0, 480, 480, `${id}-no`, "opacity:0") : ""}</div></div>${labels(0)}`;
  }
  if (name === "piles") {
    const list = rows.slice(0, 3), top = Math.max(1, ...list.map((y) => num(y.value))), w = 880 / list.length;
    return list.map((y, i) => {
      const n = Math.max(1, Math.round((num(y.value) / top) * 14)), x = 20 + i * w + w / 2, k = c.tag(y.mark), g = `${id}-s${i}`, quick = Math.min(0.06, (len - y.t) / 30);
      const coins = Array.from({ length: n }, (_, j) => { js.push(`tl.fromTo("#${g}-${j}",{y:${-560 + j * 20},opacity:0},{y:0,opacity:1,duration:.26,ease:"bounce.out"},${at(y.t + j * quick)});`); if (j % 4 === 0) hits.push({ t: at(y.t + j * quick + 0.1), kind: "tick" }); return at0(`<svg width="250" height="84" viewBox="0 0 250 84"><path d="M3 38v12c0 42 244 42 244 0V38z" fill="#C97A08"/><ellipse cx="125" cy="38" rx="122" ry="34" fill="#F59E0B"/><ellipse cx="125" cy="38" rx="92" ry="23" fill="#FFD36A"/></svg>`, x - 125, 560 - j * 28, 250, 84, `${g}-${j}`); }).join(""), up = 560 - (n - 1) * 28;
      js.push(`tl.fromTo("#${g}-v",{scale:0,y:60},{scale:1,y:0,duration:.3,ease:"back.out(2)"},${at(y.t + n * quick + 0.1)});`, `tl.fromTo("#${g}-t",{scale:0},{scale:1,duration:.24,ease:"back.out(2)"},${at(y.t)});`);
      const v = Math.min(86, (w - 10) / (Math.max(3, y.value.length) * 0.62)), t = Math.min(46, (w - 30) / (Math.max(4, y.text.length) * 0.66));
      return coins + `<div id="${g}-v" class="lab" style="left:${n3(x - w / 2)}px;width:${n3(w)}px;top:${up - 120}px;font-weight:800;font-size:${n3(v)}px;color:${y.mark === "bad" ? (c.dark ? "#FF6B63" : RED) : y.mark === "good" ? (c.dark ? "#4ADE9F" : GREEN) : c.ink}">${esc(y.value)}</div><div id="${g}-t" class="lab" style="left:${n3(x - w / 2)}px;width:${n3(w)}px;top:662px"><b style="background:${k.bg};color:${k.fg};font-size:${n3(t)}px">${esc(y.text)}</b></div>`;
    }).join("");
  }
  if (name === "scale") {
    const [a, z] = [rows[0], rows[1] ?? rows[0]], heavy = num(a.value) !== num(z.value) ? (num(a.value) > num(z.value) ? 0 : 1) : a.mark === "bad" ? 0 : 1, dir = heavy ? 1 : -1, t = Math.max(z.t, a.t + 0.2), ink = c.ink;
    const swing = (r: number, s: number, d: number, e: string, ease = "power2.inOut") => { js.push(`tl.fromTo("#${id}-beam",{rotation:${s}},{rotation:${r},duration:${d},ease:"${ease}",immediateRender:${s === 0 && e === "0"}},${e});`); for (const i of [0, 1]) js.push(`tl.fromTo("#${id}-pan${i}",{y:${n3((i ? 1 : -1) * 330 * Math.sin((s * Math.PI) / 180))}},{y:${n3((i ? 1 : -1) * 330 * Math.sin((r * Math.PI) / 180))},duration:${d},ease:"${ease}",immediateRender:${s === 0 && e === "0"}},${e});`); };
    swing(-9, 0, 0.35, `${at(a.t + 0.15)}`); swing(12 * dir, -9, 0.8, `${at(t + 0.15)}`, "elastic.out(1,.45)"); hits.push({ t: at(a.t + 0.15), kind: "pop" }, { t: at(t + 0.2), kind: "thud" });
    const pan = (y: typeof a, i: number) => { const k = c.tag(y.mark), g = `${id}-c${i}`, s = Math.min(46, 330 / (Math.max(4, y.text.length) * 0.66)); js.push(`tl.fromTo("#${g}",{y:-420,opacity:0},{y:0,opacity:1,duration:.3,ease:"bounce.out"},${at(i ? t : a.t)});`); return at0(`<div class="card" id="${g}" style="width:250px;height:230px;margin:0 auto;padding-top:26px">${c.icon(y.icon && y.icon !== "none" ? y.icon : i === heavy ? "money" : "coin", y.value ? 120 : 170)}${y.value ? `<p style="font-size:${n3(Math.min(56, 230 / (y.value.length * 0.6)))}px;font-weight:800">${esc(y.value)}</p>` : ""}<div class="tag" style="top:-44px;transform:translateX(-50%);font-size:${n3(s)}px;background:${k.bg};color:${k.fg}">${esc(y.text)}</div></div><svg width="300" height="60" viewBox="0 0 300 60" style="display:block;margin-top:4px"><path d="M4 6h292c-20 60-272 60-292 0z" fill="${ink}"/></svg>`, i ? 640 : -20, 200, 300, 300, `${id}-pan${i}`); };
    return at0(`<svg width="920" height="420" viewBox="0 0 920 420"><path d="M460 10v380M330 400h260" stroke="${ink}" stroke-width="20" stroke-linecap="round"/></svg>`, 0, 310, 920, 420) + at0(`<svg width="720" height="40" viewBox="0 0 720 40"><path d="M20 20h680" stroke="${ink}" stroke-width="18" stroke-linecap="round"/><circle cx="360" cy="20" r="20" fill="${c.b.main}"/></svg>`, 100, 478, 720, 40, `${id}-beam`) + pan(a, 0) + pan(z, 1);
  }
  if (name === "stamp") {
    const text = last.value || last.text, small = last.value ? last.text : "", wide = (t: string) => [...t].reduce((a, ch) => a + (/\p{Lu}/u.test(ch) ? 0.78 : 0.6), 0), s = Math.min(190, 640 / Math.max(1.8, wide(text))), col = last.mark === "bad" ? RED : last.mark === "good" ? GREEN : c.b.main, t = last.t;
    js.push(`tl.fromTo("#${id}-st",{scale:4,opacity:0,rotation:-22,filter:"blur(18px)"},{scale:1,opacity:1,rotation:-7,filter:"blur(0px)",duration:.2,ease:"power4.in"},${at(t - 0.1)});`, `tl.to("#${id}-st",{scale:1.06,duration:.5,repeat:${Math.max(1, Math.floor((len - t - 0.2) / 0.5) - 1)},yoyo:true,ease:"sine.inOut"},${at(t + 0.14)});`); shake(`#${id}-sh`, t + 0.1, 22); hits.push({ t: at(t + 0.08), kind: "thud" });
    // Until it lands, a dashed place with a question mark keeps the question open.
    const wait = t > 0.6; if (wait) js.push(`tl.fromTo("#${id}-qm",{scale:.9,rotation:-3},{scale:1.06,rotation:3,duration:.3,repeat:${Math.max(1, Math.floor((t - 0.1) / 0.3) - 1)},yoyo:true,ease:"sine.inOut"},0);`, `tl.set("#${id}-qm",{opacity:0},${at(t)});`);
    const dust = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 6.283, g = `${id}-d${i}`; js.push(`tl.fromTo("#${g}",{x:0,y:0,scale:1,opacity:0},{x:${n3(Math.cos(a) * 470)},y:${n3(Math.sin(a) * 300)},scale:.2,opacity:1,duration:.5,ease:"power3.out"},${at(t + 0.1)});`, `tl.set("#${g}",{opacity:0},${at(t + 0.6)});`); return at0("", 440, 370, 40, 40, g, `background:${col};border-radius:${i % 2 ? "50%" : "8px"};opacity:0`); }).join("");
    const first = rows.slice(0, -1).map((y, i) => { const g = `${id}-q${i}`; js.push(`tl.fromTo("#${g}",{y:60,opacity:0},{y:0,opacity:1,duration:.24,ease:"back.out(2)"},${at(y.t)});`); return `<div class="card" id="${g}" style="flex-direction:row;gap:26px;padding:18px 40px;margin-bottom:22px;font-size:46px;font-weight:600">${y.icon && y.icon !== "none" ? c.icon(y.icon, 84) : ""}<span>${esc([y.text, y.value].filter(Boolean).join(" "))}</span></div>`; }).join("");
    return `<div id="${id}-sh" style="position:absolute;inset:0">${dust}<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center">${first}<div style="position:relative">${wait ? `<div id="${id}-qm" style="position:absolute;inset:0;border:10px dashed ${c.ink};border-radius:26px;color:${c.ink};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:${n3(s * 1.1)}px">?</div>` : ""}<div class="stmp" id="${id}-st" style="padding:26px 44px 34px;color:${col};text-align:center;font-weight:800;line-height:1.02;white-space:nowrap;font-size:${n3(s)}px">${esc(text)}${small ? `<div style="font-size:${n3(Math.min(46, 640 / wide(small)))}px;font-weight:600;margin-top:14px">${esc(small)}</div>` : ""}</div></div></div></div>`;
  }
  // break: a word falls apart
  const w = rows[0].text, s = Math.min(200, 860 / (Math.max(4, w.length) * 0.72)), t = Math.max(0.7, rows[1]?.t ?? rows[0].t + 0.7);
  js.push(`tl.fromTo("#${id}-wd",{scale:1.7,opacity:0},{scale:1,opacity:1,duration:.22,ease:"power3.out"},${at(rows[0].t)});`); shake(`#${id}-wd`, t - 0.25, 10); hits.push({ t: at(t), kind: "thud" });
  const letters = [...w].map((ch, i) => { const g = `${id}-k${i}`, m = i - (w.length - 1) / 2; js.push(`tl.to("#${g}",{y:${n3(170 + rnd(i) * 210)},x:${n3(m * 26 + (rnd(i, 2) - 0.5) * 60)},rotation:${n3((rnd(i, 3) - 0.5) * 170)},duration:.75,ease:"bounce.out"},${at(t + rnd(i, 4) * 0.16)});`); return `<span id="${g}" style="display:inline-block;white-space:pre">${esc(ch)}</span>`; }).join("");
  return `<div${c.label ? ' class="say"' : ""} id="${id}-wd" style="position:absolute;left:0;right:0;top:170px;text-align:center;font-weight:800;font-size:${n3(s)}px;line-height:1.1;color:${rows[0].mark === "bad" ? (c.dark ? "#FF6B63" : RED) : c.ink}">${letters}</div>${labels(20, rows.slice(1), 66)}`;
}

/** Small lives for icons, so nothing on screen only stands there. */
const LIFE: Record<string, string> = { phone: "shake", ring: "shake", missed: "shake", warning: "shake", megaphone: "shake", clock: "shake", gear: "spin", coin: "flip", rupee: "beat", heart: "beat", star: "spin", bulb: "beat", fire: "beat", yes: "beat", no: "shake", question: "rock", eye: "beat", truck: "drive", leave: "drive", cart: "drive", up: "hop", down: "sink", target: "beat", search: "orbit", wallet: "shake", bin: "shake", customer: "hop", person: "hop", people: "hop" };
export function alive(js: string[], sel: string, name: string, t: number, len: number) {
  const left = len - t; if (left < 0.5) return; const rep = (d: number) => Math.max(0, Math.floor(left / d) - 1), k = LIFE[name] ?? "rock", at = n3(t);
  const loop = (from: string, to: string, d: number, ease = "sine.inOut") => js.push(`tl.fromTo("${sel}",{${from}},{${to},duration:${d},repeat:${rep(d)},yoyo:true,ease:"${ease}",immediateRender:false},${at});`);
  if (k === "shake") { for (let x = t, i = 0; x < len - 0.45 && i < 12; x += 0.95, i++) js.push(`tl.fromTo("${sel}",{rotation:-11},{rotation:11,duration:.06,repeat:5,yoyo:true,immediateRender:false},${n3(x)});`, `tl.to("${sel}",{rotation:0,duration:.08},${n3(x + 0.37)});`); }
  else if (k === "spin") js.push(`tl.fromTo("${sel}",{rotation:0},{rotation:${n3(left * 90)},duration:${n3(left)},ease:"none",immediateRender:false},${at});`);
  else if (k === "flip") loop("scaleX:1", "scaleX:-1", 0.45); else if (k === "beat") loop("scale:1", "scale:1.16", 0.34); else if (k === "drive") loop("x:-16", "x:16", 0.4); else if (k === "hop") loop("y:0", "y:-18", 0.3, "power2.out"); else if (k === "sink") loop("y:0", "y:16", 0.4); else if (k === "orbit") loop("x:-14,y:10,rotation:-8", "x:14,y:-10,rotation:8", 0.45); else loop("rotation:-8", "rotation:8", 0.5);
}
