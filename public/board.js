// The storyboard: every shot drawn as it should look, with the place, the pose, what is in the hands and the words on screen.
// Claude only says what is in the picture. The drawing is done here, so it is free to show, sharp at every size, and the same on the phone.
const NS = "http://www.w3.org/2000/svg", W = 180, H = 320;
const INK = "#1E2A44", PAPER = "#FFFFFF", SKIN = "#E9C3A3", HAIR = "#2B2622", SHIRT = "#3D5A92", SHIRT2 = "#8A6D5B", LINE = "#AEB9CD", RED = "#E0453A", GREEN = "#1F9D61", BLUE = "#1746FF", YELLOW = "#FFD166", AMBER = "#F59E0B", MOVE = "#7C3AED", WOOD = "#C9A57E", WALL = "#EEF1F7", GROUND = "#DCE2ED";
// Lines keep their width when a person is drawn large, and labels can be read on a dark card.
let K = 1, UNDER = INK;
const el = (t, a = {}, ...kids) => { const e = document.createElementNS(NS, t); for (const [k, v] of Object.entries(a)) if (v != null) e.setAttribute(k, v); e.append(...kids.flat().filter((x) => x != null && x !== false)); return e; };
const g = (x, y, s, ...kids) => el("g", { transform: `translate(${x} ${y}) scale(${s})` }, ...kids);
const box = (x, y, w, h, fill, o = {}) => el("rect", { x, y, width: w, height: h, fill, stroke: INK, "stroke-width": K, ...o });
const path = (d, fill = "none", o = {}) => el("path", { d, fill, stroke: INK, "stroke-width": K, "stroke-linecap": "round", "stroke-linejoin": "round", ...o });
const dot = (x, y, r, fill, o = {}) => el("circle", { cx: x, cy: y, r, fill, stroke: INK, "stroke-width": K, ...o });
const num = (v, d, lo, hi) => (Number.isFinite(+v) && v !== "" && v != null ? Math.min(hi, Math.max(lo, +v)) : d);

/** Breaks words into lines that fit. What does not fit ends with dots, so nothing is cut inside a word. */
export function fit(text, chars, rows) {
  const out = []; let line = ""; for (const w of String(text ?? "").trim().split(/\s+/).filter(Boolean)) { const next = line ? `${line} ${w}` : w; if (next.length > chars && line) { out.push(line); line = w; } else line = next; } if (line) out.push(line);
  return out.length > rows ? [...out.slice(0, rows - 1), `${out[rows - 1].replace(/[\s.,]+$/, "")}…`] : out;
}
/** Words inside a box, as large as the box allows. */
function words(text, x, y, w, h, o = {}) {
  let size = o.size ?? 12, rows; for (; size > 2.4; size -= 0.4) { rows = fit(text, Math.max(3, Math.floor(w / (size * 0.54))), 9); if (rows.length * size * 1.18 <= h && Math.max(...rows.map((r) => r.length)) * size * 0.54 <= w) break; } if (!rows?.length) return null;
  const top = y + h / 2 - (rows.length * size * 1.18) / 2; return el("g", {}, rows.map((t, i) => { const e = el("text", { x: x + w / 2, y: top + size * (0.92 + i * 1.18), "font-size": size.toFixed(1), "font-weight": o.weight ?? 650, "text-anchor": "middle", fill: o.fill ?? INK }); e.textContent = t; return e; }));
}

// ---------- things, drawn around 0,0 and about 40 wide ----------
const ICON = {
  tick: () => path("M-10 0L-3 8L11 -9", "none", { stroke: GREEN, "stroke-width": 5 }),
  cross: () => path("M-9 -9L9 9M9 -9L-9 9", "none", { stroke: RED, "stroke-width": 5 }),
  question: () => { const e = el("text", { x: 0, y: 11, "font-size": 30, "font-weight": 800, "text-anchor": "middle", fill: BLUE }); e.textContent = "?"; return e; },
  target: () => [dot(0, 0, 13, PAPER, { stroke: BLUE, "stroke-width": 3 }), dot(0, 0, 7, PAPER, { stroke: BLUE, "stroke-width": 3 }), dot(0, 0, 2.4, BLUE, { stroke: "none" })],
  money: () => [dot(0, 0, 13, YELLOW), words("₹", -9, -10, 18, 20, { size: 17 })],
};
const THING = {
  paper: (t) => [box(-20, -14, 40, 28, PAPER, { rx: 1.5 }), t ? words(t, -18, -12, 36, 24) : path("M-13 -6H13M-13 0H13M-13 6H5", "none", { stroke: LINE })],
  sheet: (t) => [box(-20, -27, 40, 54, PAPER, { rx: 1.5 }), t ? words(t, -18, -24, 36, 48) : path("M-13 -18H13M-13 -11H13M-13 -4H13M-13 3H6", "none", { stroke: LINE })],
  phone: (t) => [box(-12, -23, 24, 46, INK, { rx: 4 }), box(-10, -19, 20, 38, "#DDE6FF", { rx: 1.5, stroke: "none" }), t ? words(t, -9, -17, 18, 34) : path("M-6 -10H3M-3 -2H6M-6 6H2", "none", { stroke: BLUE, "stroke-width": 3 })],
  laptop: (t) => [box(-22, -18, 44, 28, INK, { rx: 2.5 }), box(-20, -16, 40, 24, "#DDE6FF", { stroke: "none" }), t ? words(t, -18, -15, 36, 22) : path("M-13 4V-3M-5 4V-8M3 4V-1M11 4V-11", "none", { stroke: BLUE, "stroke-width": 4 }), path("M-27 14H27L23 10H-23z", "#B8C3D8")],
  board: (t) => [box(-22, -15, 44, 30, PAPER, { rx: 1, "stroke-width": 1.6 }), t ? words(t, -20, -13, 40, 26) : path("M-14 -5H12M-14 2H6", "none", { stroke: BLUE, "stroke-width": 2 })],
  card: (t) => [box(-21, -13, 42, 26, PAPER, { rx: 4, stroke: BLUE, "stroke-width": 1.4 }), t ? words(t, -19, -11, 38, 22) : null],
  bubble: (t) => [path("M-20 -14H20Q22 -14 22 -12V8Q22 10 20 10H-6L-13 17V10H-20Q-22 10 -22 8V-12Q-22 -14 -20 -14z", PAPER), t ? words(t, -20, -12, 40, 20) : path("M-12 -5H12M-12 2H5", "none", { stroke: LINE, "stroke-width": 2 })],
  chart: () => [box(-20, -16, 40, 32, PAPER, { rx: 1.5 }), path("M-13 10V3M-5 10V-2M3 10V-5M11 10V-10", "none", { stroke: BLUE, "stroke-width": 5, "stroke-linecap": "butt" })],
  box: (t) => [box(-16, -13, 32, 26, WOOD, { rx: 1 }), path("M-16 -4H16M0 -13V-4"), t ? words(t, -14, -3, 28, 15) : null],
  product: (t) => [path("M-5 -20H5V-14Q11 -11 11 -5V20H-11V-5Q-11 -11 -5 -14z", PAPER), box(-11, -1, 22, 13, "#DDE6FF", { "stroke-width": 0.7 }), t ? words(t, -10, 0, 20, 11) : null],
  bag: (t) => [path("M-14 -10H14L17 18H-17z", WOOD), path("M-6 -10Q-6 -20 0 -20T6 -10"), t ? words(t, -13, -6, 26, 20) : null],
  cup: () => [path("M-9 -9H9L7 11H-7z", PAPER), path("M9 -5Q16 -4 14 2T8 5")],
  plate: () => [el("ellipse", { cx: 0, cy: 3, rx: 20, ry: 8, fill: PAPER, stroke: INK }), path("M-10 2Q0 -14 10 2z", YELLOW)],
  money: () => [box(-18, -10, 36, 20, "#CFE8D9", { rx: 1.5 }), dot(0, 0, 6, PAPER, { "stroke-width": 0.8 }), words("₹", -5, -5, 10, 10, { size: 8 })],
  pen: () => [path("M-16 8L10 -12L14 -7L-12 13L-18 14z", BLUE)],
  camera: () => [box(-16, -9, 32, 21, INK, { rx: 3 }), box(-6, -14, 12, 6, INK, { rx: 1 }), dot(0, 1, 7, "#DDE6FF")],
  mic: () => [box(-4, -18, 8, 18, INK, { rx: 4 }), path("M-8 -6Q-8 5 0 5T8 -6M0 5V16M-6 16H6", "none", { "stroke-width": 2 })],
  car: () => [path("M-24 6V-3L-15 -5L-8 -14H9L17 -5L24 -2V6z", BLUE), path("M-10 -5L-5 -11H0V-5zM3 -5V-11H8L13 -5z", "#DDE6FF", { "stroke-width": 0.7 }), dot(-13, 7, 5, INK), dot(13, 7, 5, INK)],
  pin: (t) => [path("M0 18Q-12 3 -12 -5A12 12 0 0 1 12 -5Q12 3 0 18z", RED), dot(0, -5, 4.5, PAPER, { stroke: "none" }), t ? words(t, -24, 19, 48, 12, { fill: UNDER }) : null],
  clock: () => [dot(0, 0, 15, PAPER, { "stroke-width": 2 }), path("M0 -9V0L7 4", "none", { "stroke-width": 2 })],
  chair: () => [box(-11, -22, 22, 22, "#9AA8C2", { rx: 3 }), box(-13, 0, 26, 6, "#9AA8C2", { rx: 2 }), path("M-10 6V22M10 6V22", "none", { "stroke-width": 2 })],
  plant: () => [path("M0 2Q-16 -8 -12 -24Q-2 -14 0 2Q2 -18 13 -26Q14 -8 0 2z", "#7DBB92"), path("M-8 2H8L6 18H-6z", WOOD)],
  machine: () => [box(-20, -14, 40, 28, "#B8C3D8", { rx: 2 }), dot(-9, -2, 7, PAPER), box(3, -8, 12, 5, GREEN, { rx: 1 }), path("M3 3H15M3 8H11")],
  building: () => [box(-15, -24, 30, 48, "#CBD5E6"), path("M-9 -16H-4M4 -16H9M-9 -7H-4M4 -7H9M-9 2H-4M4 2H9", "none", { "stroke-width": 4, stroke: PAPER }), box(-4, 12, 8, 12, WOOD)],
  person: (t) => [dot(0, -10, 8, SKIN), path("M-14 16Q-14 1 0 1T14 16z", SHIRT2), t ? words(t, -24, 17, 48, 12, { fill: UNDER }) : null],
  arrow: () => path("M-17 0H15M7 -8L16 0L7 8", "none", { stroke: RED, "stroke-width": 4 }),
  tick: ICON.tick, cross: ICON.cross, question: ICON.question, target: ICON.target,
};
export const THINGS = Object.keys(THING);
const thing = (kind, x, y, s, text, turn = 0) => { const k = Object.hasOwn(THING, kind) ? kind : "card"; return el("g", { transform: `translate(${x} ${y}) rotate(${turn}) scale(${s})` }, [THING[k](text)].flat()); };

// ---------- places ----------
const window2 = (x) => [box(x, 52, 46, 74, "#DCEBFF", { rx: 1, stroke: LINE, "stroke-width": 2 }), path(`M${x + 23} 52V126M${x} 89H${x + 46}`, "none", { stroke: LINE, "stroke-width": 1.5 })];
const wall = (c = WALL, y = 214) => [el("rect", { width: W, height: H, fill: c }), el("rect", { y, width: W, height: H - y, fill: GROUND }), path(`M0 ${y}H${W}`, "none", { stroke: LINE })];
const PLACE = {
  plain: () => wall(),
  office: () => [...wall(), ...window2(8), box(122, 78, 50, 3, WOOD, { stroke: LINE }), path("M128 77V63H134V77M137 77V60H143V77M147 77V66H152V77", "#CBD5E6", { stroke: LINE }), box(120, 176, 60, 5, WOOD, { stroke: LINE }), box(138, 152, 28, 19, "#B8C3D8", { stroke: LINE, rx: 1.5 }), path("M152 171V176", "none", { stroke: LINE, "stroke-width": 3 })],
  home: () => [...wall("#F6F1EA"), ...window2(118), box(-8, 168, 92, 42, "#D9CBBB", { rx: 9, stroke: LINE }), box(20, 74, 34, 26, PAPER, { stroke: LINE })],
  shop: () => [...wall("#F3EFE8"), ...[70, 112, 154].flatMap((y) => [box(4, y, 172, 3, WOOD, { stroke: LINE }), ...[12, 32, 52, 110, 130, 150].map((x, i) => box(x, y - 20 + (i % 3) * 3, 13, 20 - (i % 3) * 3, ["#CFE0F7", "#F7DDB5", "#CFE8D9"][i % 3], { stroke: LINE }))])],
  street: () => [el("rect", { width: W, height: H, fill: "#DCEBFF" }), ...[[0, 96, 42], [44, 70, 36], [104, 84, 34], [140, 60, 42]].map(([x, y, w]) => box(x, y, w, 220 - y, "#CBD5E6", { stroke: LINE })), el("rect", { y: 220, width: W, height: 100, fill: "#C3CBD9" }), path("M90 232V246M90 262V282M90 298V320", "none", { stroke: PAPER, "stroke-width": 4 })],
  factory: () => [...wall("#EDEFF2"), path("M0 50H180M0 62H180M30 50L45 62L60 50L75 62L90 50L105 62L120 50L135 62L150 50", "none", { stroke: LINE }), g(36, 178, 1.5, THING.machine()), g(146, 180, 1.3, THING.machine())],
  kitchen: () => [...wall("#F3F4EE"), box(0, 168, 180, 46, "#CBD5E6", { stroke: LINE }), box(8, 62, 70, 40, PAPER, { stroke: LINE }), path("M43 62V102M112 76H168M120 76V92M136 76V98M152 76V90", "none", { stroke: LINE, "stroke-width": 2 })],
  clinic: () => [...wall("#EAF4F4"), ...window2(10), path("M140 70V98M126 84H154", "none", { stroke: "#7FB8B8", "stroke-width": 8, "stroke-linecap": "butt" })],
  car: () => [el("rect", { width: W, height: H, fill: "#4B566B" }), path("M10 44H170L160 150H20z", "#DCEBFF"), box(0, 150, 180, 26, "#39435A", { stroke: "none" })],
  outdoors: () => [el("rect", { width: W, height: H, fill: "#DCEBFF" }), path("M0 180Q50 140 100 176T180 160V320H0z", "#CFE8D9", { stroke: LINE }), g(28, 168, 1.6, THING.plant())],
};
export const PLACES = [...Object.keys(PLACE), "card"];

// ---------- people ----------
// One person around the middle of the neck, in units where the head is 18 high. Left and right are as seen on screen.
const HAND = { down: [17, 58], hold: [9, 30], chest: [4, 22], face: [17, 0], up: [22, -22], out: [12, 16], open: [25, 24], table: [17, 40], far: [32, 40], chin: [5, 3], point: [9, 12] };
export const HANDS = Object.keys(HAND);
const LIMB = (d, c, w) => [path(d, "none", { stroke: INK, "stroke-width": w + 2 * K }), path(d, "none", { stroke: c, "stroke-width": w })];
function arm(side, at, shirt, wide, sit) {
  const [hx0, hy0] = HAND[at] ?? HAND.down, hy = at === "hold" && sit ? 23 : hy0, hx = at === "hold" && wide ? 15 : hx0, x = side * hx, sx = side * 12.5, bend = hy < 10 ? [side * 23, 24] : [side * (at === "far" ? 22 : 19), Math.min(34, hy + 8)];
  return { limb: LIMB(`M${sx} 13L${bend[0]} ${bend[1]}L${x} ${hy}`, shirt, 7), hand: dot(x, hy, at === "out" || at === "point" ? 5.4 : 3.9, SKIN), x, y: hy };
}
function face(look, mood) {
  const d = look === "left" ? -2.4 : look === "right" ? 2.4 : 0, y = look === "down" ? 1.6 : 0;
  if (look === "away") return [dot(0, -9, 9.4, HAIR)];
  const mouth = { smile: `M${d - 3} ${-4.6 + y}Q${d} ${-1.6 + y} ${d + 3} ${-4.6 + y}`, talk: "", serious: `M${d - 2.6} ${-3.8 + y}H${d + 2.6}`, worried: `M${d - 2.6} ${-3 + y}Q${d} ${-5.4 + y} ${d + 2.6} ${-3 + y}` }[mood] ?? "";
  return [el("ellipse", { cx: 0, cy: -9, rx: 8, ry: 9.6, fill: SKIN, stroke: INK }), path("M-8.3 -9Q-9.6 -19.6 0 -19.8T8.3 -9Q7.4 -14.6 2 -15T-5.6 -14.2Q-7.6 -13 -8.3 -9z", HAIR, { "stroke-width": 0.6 }),
    ...[-3, 3].flatMap((x) => [look === "down" ? path(`M${x + d - 1.1} ${-8.4 + y}h2.2`) : dot(x + d, -9 + y, 0.95, INK, { stroke: "none" }), path(mood === "worried" ? `M${x + d - 1.5} ${-11.6 + y - Math.sign(x) * -0.5}l3 ${Math.sign(x) * 0.9}` : `M${x + d - 1.5} ${-11.8 + y}h3`, "none", { "stroke-width": 0.8 })]),
    mouth ? path(mouth, "none", { "stroke-width": 0.9 }) : el("ellipse", { cx: d, cy: -3.9 + y, rx: 2, ry: 1.5, fill: "#8A3B34" })];
}
function person(p, x, y, s, i, sit, seen) {
  K = 1.5 / s; const none = (k) => !k || k === "none", two = !none(p.holdsLeft) && !none(p.holdsRight), both = p.left === "hold" && p.right === "hold" && !two && !(none(p.holdsLeft) && none(p.holdsRight)), shirt = i ? SHIRT2 : SHIRT, L = arm(-1, p.left, shirt, !both, sit), R = arm(1, p.right, shirt, !both, sit), room = 86 / s;
  // A thing in the hand stays inside the picture and beside the face, and the fingers hold its lower edge, so what is written on it can be read.
  const held = (a, kind, text, side, at) => { if (none(kind) || at === "table" || at === "far") return null; const flat = ["paper", "card", "board", "laptop"].includes(kind), w = Math.min(flat ? 21 : 13, at === "face" ? room - 9.5 : 21), cx = at === "face" ? side * (9.5 + w / 2) : side * Math.max(two && at === "hold" ? w / 2 + 0.6 : 0, Math.min(Math.abs(a.x), room - w / 2)); const cy = a.y - w * (flat ? 0.4 : 0.8), hh = w * (flat ? 0.36 : 0.85); seen?.(side, { x: x + cx * s, y: y + cy * s, w: (w / 2) * s, h: hh * s }); return { px: cx, el: thing(kind, cx, a.y - w * (flat ? 0.4 : 0.8), w / 40 * (flat ? 1 : 1.5), text, side * 2) }; };
  const a = both ? null : held(L, p.holdsLeft, p.textLeft, -1, p.left), b = both ? null : held(R, p.holdsRight, p.textRight, 1, p.right), grip = (h, o, side) => (o ? dot(o.px + side * 3, h.y + 1.5, 3.4, SKIN) : h.hand);
  if (both) for (const k of [-1, 1]) seen?.(k, { x, y: y + (sit ? 15 : 21) * s, w: 14.5 * s, h: 10.5 * s });
  const out = g(x, y, s, sit ? null : [path("M-10 50L-8 104H-1.5L0 62L1.5 104H8L10 50z", "#4A5266"), path("M-9 104H-1M1 104H9", "none", { "stroke-width": 3.4 })],
    path("M-3.4 -2V6H3.4V-2z", SKIN), path(`M-15 11Q-13 6 -4 5Q0 9 4 5Q13 6 15 11L12 ${sit ? 60 : 54}H-12z`, shirt), L.limb, R.limb, face(p.look, p.mood),
    both ? thing(none(p.holdsLeft) ? p.holdsRight : p.holdsLeft, 0, sit ? 15 : 21, 0.68, none(p.holdsLeft) ? p.textRight : p.textLeft) : [a?.el, b?.el], both ? [-12, 12].map((h) => dot(h, sit ? 25 : 31, 3.4, SKIN)) : [grip(L, a, -1), grip(R, b, 1)]);
  K = 1; return out;
}
const SCALE = { Wide: [1.5, 138], Full: [1.95, 104], Medium: [2.9, 166], Close: [4.1, 192], Detail: [5.4, 205] };
const CODE = { ECU: "Detail", CU: "Close", MCU: "Close", MS: "Medium", MWS: "Medium", MLS: "Medium", WS: "Wide", FS: "Full", LS: "Wide", EWS: "Wide" };
const PLACEAT = { left: 50, center: 90, right: 130 };

/** What to draw when nobody has said it: read from the words of the shot. Simpler than the real one, never empty. */
export function guess(x) {
  const t = `${x.scene} ${x.action} ${x.comp}`.toLowerCase(), card = /graphic|made in the edit|no filming|dark card/.test(t) && !/\byou\b|\byour\b/.test(`${x.action}`.toLowerCase()), top = x.angle === "Top";
  const place = card ? "card" : /street|road|market/.test(t) ? "street" : /shop|store|counter/.test(t) ? "shop" : /factory|machine|warehouse/.test(t) ? "factory" : /kitchen|restaurant|cafe/.test(t) ? "kitchen" : /home|sofa|bedroom/.test(t) ? "home" : /office|desk|meeting|laptop/.test(t) ? "office" : "plain";
  const kind = /note|paper|letter|bill/.test(t) ? "paper" : /phone in|holds? (the|your|a) phone|screen of/.test(t) ? "phone" : /laptop/.test(t) ? "laptop" : /product|bottle/.test(t) ? "product" : "none";
  return { place, table: /table|desk|counter/.test(t) && !/stand/.test(t), people: card || top || /^(ECU|Detail)$/.test(x.size) ? [] : [{ at: "center", look: "camera", mood: "talk", left: kind === "none" ? "down" : "hold", right: kind === "none" ? "open" : "hold", holdsLeft: kind, textLeft: "", holdsRight: "none", textRight: "" }], things: kind !== "none" && (top || /^(ECU|Detail)$/.test(x.size)) ? [{ kind, x: 50, y: 52, size: 55, text: "" }] : [], hand: top ? "right" : "none", words: "top", tone: "white", camera: "still", light: { kind: "none", from: "front", bounce: "none" }, hook: { what: "", at: "none", thing: 0 }, motion: [] };
}
const SIDE = 24;
// ---------- marks: yellow is light, violet is what moves, red is the camera, blue rings the hook ----------
const stroke = (q, c, w, o = {}) => path(q, "none", { stroke: c, "stroke-width": w, ...o });
/** An arrow with a white edge, so it can be seen on every ground. */
function arrow(x1, y1, x2, y2, c, w = 3.2, bend = 0) {
  const mx = (x1 + x2) / 2 - (y2 - y1) * bend, my = (y1 + y2) / 2 + (x2 - x1) * bend, a = Math.atan2(y2 - my, x2 - mx), h = 4 + w * 1.7, p = (t) => `${(x2 - h * Math.cos(a + t)).toFixed(1)} ${(y2 - h * Math.sin(a + t)).toFixed(1)}`, q = `M${x1} ${y1}Q${mx} ${my} ${x2} ${y2}M${p(0.55)}L${x2} ${y2}L${p(-0.55)}`;
  return [stroke(q, PAPER, w + 2.6), stroke(q, c, w)];
}
const LAMP = {
  window: () => [box(-10, -12, 20, 24, "#FFF6DA", { stroke: AMBER, "stroke-width": 2 }), stroke("M0 -12V12M-10 0H10", AMBER, 1.5)],
  sun: () => [stroke("M0 -15V-11M0 11V15M-15 0H-11M11 0H15M-10.6 -10.6L-7.8 -7.8M7.8 7.8L10.6 10.6M-10.6 10.6L-7.8 7.8M7.8 -7.8L10.6 -10.6", AMBER, 2.2), dot(0, 0, 7.5, YELLOW, { stroke: AMBER, "stroke-width": 2 })],
  lamp: () => [path("M-5 5Q-10 0 -8 -6T0 -13T8 -6T5 5z", YELLOW, { stroke: AMBER, "stroke-width": 2 }), stroke("M-4 9H4M-2.500 12.500H2.500", AMBER, 2)],
  soft: () => [box(-12, -10, 24, 20, "#FFF6DA", { rx: 2, stroke: AMBER, "stroke-width": 2 }), stroke("M-6 -4H6M-6 0H6M-6 4H6", AMBER, 1.2)],
};
const LIGHTNAME = { window: "Window light", sun: "Sunlight", lamp: "Lamp", soft: "Soft light" };
export const LAMPS = ["none", ...Object.keys(LAMP)], SIDES = ["left", "right", "front", "behind", "above"], CAMERA = ["still", "in", "out", "left", "right", "up", "down", "follow", "zoom"], WAYS = ["closer", "away", "left", "right", "up", "down", "apart", "together", "turn"];
export const PARTS = ["none", "body", "leftHand", "rightHand", "bothHands", "thing"];
const CAMNAME = { in: "Camera moves in", out: "Camera moves back", left: "Camera turns left", right: "Camera turns right", up: "Camera tilts up", down: "Camera tilts down", follow: "Camera follows" };
const lit = (d) => d.place !== "card" && d.light && LAMP[d.light.kind];
/** Where the hook or the movement is: the real places of the things in this picture. */
const spots = (m, at) => (m.at === "bothHands" ? [at.leftHand, at.rightHand] : m.at === "thing" ? [at[m.thing]] : [at[m.at]]).filter((q) => q && q.x > 4 && q.x < W - 4 && q.y > 4 && q.y < H - 14);
/** One mark beside the light, so a picture is understood at once. In the opening that is the hook prop. After it, it is what moves, then the hook, then the camera. A zoom made in the edit is nothing to film, so it is not marked. */
function chosen(d, n) {
  const hook = d.hook?.what && d.place !== "card" ? d.hook : null, move = (d.motion ?? []).find((m) => WAYS.includes(m.way)), none = { hook: null, moves: [], cam: "still" };
  return hook && (n <= 2 || !move) ? { ...none, hook } : move ? { ...none, moves: [move] } : CAMNAME[d.camera] ? { ...none, cam: d.camera } : none;
}
function marks(d, at, side, pic, out, n) {
  const c0 = chosen(d, n);
  if (side && lit(d)) {
    const lamp = (x, y) => g(x, y, 0.95, LAMP[d.light.kind]()), L = -SIDE / 2, R = W + SIDE / 2, k = side === "left" ? 1 : -1;
    if (side === "left" || side === "right") { const x = k > 0 ? L : R; out.append(...arrow(x + k * 5, 92, x + k * 27, 105, AMBER, 2.8), lamp(x, 73)); }
    else if (side === "front") out.append(...arrow(L + 8, 280, 20, 254, AMBER, 2.8), lamp(L, 298));
    else if (side === "behind") out.append(...arrow(R - 5, 78, W - 20, 100, AMBER, 2.8), lamp(R, 60));
    else out.append(...arrow(R - 4, 32, W - 16, 56, AMBER, 2.8), lamp(R, 15));
  }
  if (c0.hook) for (const q of new Set(spots(c0.hook, at))) { const x = Math.max(3, q.x - q.w - 4), y = Math.max(3, q.y - q.h - 4), w = Math.min(W - 3, q.x + q.w + 4) - x, h = Math.min(H - 3, q.y + q.h + 4) - y; pic.append(...[[PAPER, 6], [BLUE, 3]].map(([c, sw]) => box(x, y, w, h, "none", { rx: 5, stroke: c, "stroke-width": sw }))); }
  for (const m of c0.moves) {
    const all = spots(m, at), all2 = all.length ? all : [{ x: 90, y: 210, w: 30, h: 20 }], both = m.way === "apart" || m.way === "together", L = Math.min(...all2.map((q) => q.x - q.w)), R = Math.max(...all2.map((q) => q.x + q.w)), T = Math.min(...all2.map((q) => q.y - q.h)), B = Math.max(...all2.map((q) => q.y + q.h)), mid = (L + R) / 2, low = Math.min(H - 12, B + 13), put = (...a) => pic.append(...arrow(...a));
    if (both) { const n = m.way === "apart" ? 1 : -1, a = n > 0 ? 8 : 40, b = n > 0 ? 40 : 8; put(mid - a, low, mid - b, low, MOVE, 3.6); put(mid + a, low, mid + b, low, MOVE, 3.6); }
    else if ((m.way === "up" || m.way === "down") && R - L > W - 36) { const y = Math.max(34, T - 6); m.way === "up" ? put(mid, y, mid, y - 30, MOVE, 3.6) : put(mid, y - 30, mid, y, MOVE, 3.6); }
    else if (m.way === "up" || m.way === "down") for (const q of all2.length > 1 ? all2 : [all2[0]]) { const out2 = q.x < 90 ? q.x - q.w - 9 : q.x + q.w + 9, x = out2 < 8 || out2 > W - 8 ? (q.x < 90 ? q.x + q.w + 9 : q.x - q.w - 9) : out2, [a, b] = m.way === "up" ? [q.y + 18, q.y - 18] : [q.y - 18, q.y + 18]; put(x, a, x, b, MOVE, 3.6); }
    else if (m.way === "left") put(mid + 19, low, mid - 19, low, MOVE, 3.6); else if (m.way === "right") put(mid - 19, low, mid + 19, low, MOVE, 3.6);
    else if (m.way === "turn" && m.at === "body" && at.body === all2[0] && T > 200) put(66, 106, 114, 106, MOVE, 3.6, -0.35);
    else if (m.way === "turn") put(mid - 18, Math.max(16, T - 3), mid + 18, Math.max(16, T - 3), MOVE, 3.6, -0.5);
    else { const top = Math.min(H - 36, B + 10); m.way === "closer" ? put(mid, top, mid, top + 29, MOVE, 5.5) : put(mid, top + 29, mid, top, MOVE, 5.5); }
  }
  const R = (...a) => arrow(...a, RED, 3);
  pic.append(...({ in: [...R(6, 8, 24, 32), ...R(174, 8, 156, 32), ...R(6, 312, 24, 288), ...R(174, 312, 156, 288)], out: [...R(24, 32, 6, 8), ...R(156, 32, 174, 8), ...R(24, 288, 6, 312), ...R(156, 288, 174, 312)], left: R(138, 24, 42, 24), right: R(42, 24, 138, 24), up: R(170, 236, 170, 84), down: R(170, 84, 170, 236), follow: [...R(54, 24, 84, 24), ...R(96, 24, 126, 24)] }[c0.cam] ?? []));
}
const first = (t) => t.charAt(0).toUpperCase() + t.slice(1);
/** The marks of one shot in words: its colour and what it says. */
export function notes(x) {
  const d = x.draw; if (!d) return []; const c = chosen(d, x.n), from = { left: "from the left", right: "from the right", front: "in front of you", behind: "behind you", above: "from above" }, l = d.light;
  return [lit(d) ? [AMBER, `${LIGHTNAME[l.kind]} ${from[l.from] ?? ""}${l.bounce === "left" || l.bounce === "right" ? `, white card on the ${l.bounce}` : ""}`] : null, c.hook ? [BLUE, `Hook: ${c.hook.what}`] : null, ...c.moves.map((m) => (m.what ? [MOVE, first(m.what)] : null)), CAMNAME[c.cam] ? [RED, CAMNAME[c.cam]] : null].filter(Boolean);
}
/** What the colours mean, only for what is seen. */
export function legend(shots) {
  const seen = new Set(shots.flatMap((x) => notes(x).map((n) => n[0]))); return [[AMBER, "Light"], [BLUE, "Hook prop"], [MOVE, "You or a thing moves"], [RED, "Camera moves"]].filter(([c]) => seen.has(c));
}
/** How large the words on screen are, and how high their box is. */
const worded = (text) => { const size = text.length > 46 ? 10.5 : text.length > 22 ? 13 : 16; return { size, h: fit(text, Math.floor(138 / (size * 0.54)), 4).length * size * 1.18 + 12 }; };
/** One panel. x is the shot, x.draw what is in the picture. */
export function panel(x) {
  const d = x.draw ?? guess(x), size = SCALE[x.size] ? x.size : CODE[x.size] ?? "Medium", top = x.angle === "Top", card = d.place === "card", light = `${x.light}`.toLowerCase(), people = (d.people ?? []).slice(0, 3);
  // The picture lies in the middle. The lamps stand beside it, as they do on the set.
  const out = el("svg", { viewBox: `${-SIDE} 0 ${W + 2 * SIDE} ${H}`, class: "frame", role: "img", "aria-label": `Shot ${x.n}. ${[x.action, x.text && `On screen: ${x.text}`].filter(Boolean).join(" ")}` });
  const svg = el("svg", { x: 0, y: 0, width: W, height: H, viewBox: `0 0 ${W} ${H}` }), where = {}; out.append(svg);
  const dark = card && d.tone !== "white"; UNDER = dark ? PAPER : INK;
  if (card) svg.append(el("rect", { width: W, height: H, fill: dark ? "#16213A" : "#F4F6FB" }), path(Array.from({ length: 8 }, (_, i) => `M0 ${i * 40 + 20}H180M${i * 24 + 6} 0V320`).join(""), "none", { stroke: dark ? "#26334F" : "#E1E7F2", "stroke-width": 0.7 }));
  else if (top) svg.append(el("rect", { width: W, height: H, fill: d.table === false ? "#F4F6FB" : WOOD }), path("M0 70H180M0 158H180M0 246H180", "none", { stroke: "#B8926A", "stroke-width": 0.8, opacity: d.table === false ? 0 : 1 }));
  else { const zoom = size === "Close" ? 1.25 : size === "Detail" ? 1.5 : 1; svg.append(el("g", { transform: `translate(${90 - 90 * zoom} ${100 - 100 * zoom}) scale(${zoom})`, opacity: size === "Wide" || size === "Full" ? 1 : 0.75 }, (PLACE[d.place] ?? PLACE.plain)())); }
  const side = card || !d.light || d.light.kind === "none" ? "" : d.light.from, sun = side === "left" ? 0 : side === "right" ? W : null; if (sun != null) svg.append(path(`M${sun} 20L${Math.abs(sun - 118)} 320H${sun}z`, YELLOW, { stroke: "none", opacity: 0.2 }));
  if (side === "behind") svg.append(dot(90, 128, 70, YELLOW, { stroke: "none", opacity: 0.55 }));
  const tableY = size === "Wide" ? 214 : size === "Full" ? 216 : size === "Close" ? 274 : 252, [s0, y0] = SCALE[size], tilt = x.angle === "High" ? 10 : x.angle === "Low" ? -14 : 0, s = people.length > 1 ? s0 * (people.length > 2 ? 0.58 : 0.72) : s0;
  // In front of a person things lie low, behind them they stand on the wall.
  const things = (d.things ?? []).slice(0, 6).map((t) => ({ ...t, y2: num(t.y, 50, 4, 96) * 3.2, size: num(t.size, 30, 16, 90) })), put = (t) => thing(t.kind, num(t.x, 50, 6, 94) * 1.8, t.y2, (num(t.size, 30, 10, 90) * 1.8) / 42, t.text);
  // Nothing lies under the words: what is too high in an empty picture moves down together.
  const tall = (q) => q.size * 0.9 * (q.kind === "sheet" ? 1.35 : q.kind === "phone" || q.kind === "pin" ? 1.1 : 0.72), floor0 = x.text && d.words === "top" ? 42 + worded(x.text).h + 8 : 0, over = people.length ? 0 : Math.max(0, ...things.map((q) => floor0 - (q.y2 - tall(q)))), lowest = Math.max(0, ...things.map((q) => q.y2 + tall(q))); if (over) things.forEach((q) => { q.y2 += Math.min(over, Math.max(0, 306 - lowest)); });
  const behind = people.length && !top ? things.filter((t) => t.y2 < tableY - 6 && t.behind) : []; svg.append(...behind.map(put));
  people.forEach((p, i) => svg.append(person(p, people.length > 1 ? PLACEAT[p.at] ?? 90 : p.at === "left" ? 66 : p.at === "right" ? 114 : 90, (people.length > 1 ? y0 + (size === "Wide" || size === "Full" ? 22 : 8) : y0) + tilt, s, i, !!d.table, i ? null : (k, b) => { where[k < 0 ? "leftHand" : "rightHand"] = b; }))); if (people.length) where.body = { x: 90, y: 236, w: 30, h: 20 };
  if (d.table && !top && !card) svg.append(box(-4, tableY, W + 8, 8, WOOD), el("rect", { y: tableY + 8, width: W, height: H, fill: "#B8926A" }));
  // Hands that lie on the table are in front of it.
  if (d.table && !top && !card) people.forEach((p, i) => { const px = people.length > 1 ? PLACEAT[p.at] ?? 90 : p.at === "left" ? 66 : p.at === "right" ? 114 : 90, room = people.length > 1 ? 24 : 60; for (const [side, at, kind, text] of [[-1, p.left, p.holdsLeft, p.textLeft], [1, p.right, p.holdsRight, p.textRight]]) if (at === "table" || at === "far") { const hx = px + side * Math.min(room, (at === "far" ? 22 : 15) * s), w = Math.min(50, 17 * s); if (kind && kind !== "none") { svg.append(thing(kind, hx, tableY + 10 + w * 0.42, w / 40, text)); if (!i) where[side < 0 ? "leftHand" : "rightHand"] = { x: hx, y: tableY + 10 + w * 0.42, w: w / 2, h: w * 0.36 }; } svg.append(...LIMB(`M${hx} ${tableY - 14}V${tableY + 3}`, i ? SHIRT2 : SHIRT, 6 * s), dot(hx, tableY + 6, 3.6 * s, SKIN)); } });
  svg.append(...things.filter((t) => !behind.includes(t)).map(put));
  const hand = (side) => { const at = things.find((t) => (side < 0 ? t.x <= 50 : t.x >= 50)) ?? things.at(-1), hx = (at ? num(at.x, 50, 6, 94) * 1.8 : 90) + side * 24, hy = at ? at.y2 + at.size * 1.8 * (at.kind === "sheet" ? 0.66 : 0.36) + 6 : 200; where[side < 0 ? "leftHand" : "rightHand"] = where.body = { x: hx + side * 4, y: hy + 18, w: 17, h: 22 }; return [...LIMB(`M${90 + side * 62} 326L${hx + side * 8} ${hy + 16}`, SHIRT, 24), path(`M${hx + side * 14} ${hy + 20}Q${hx + side * 18} ${hy + 2} ${hx + side * 4} ${hy - 2}L${hx - side * 10} ${hy - 12}Q${hx - side * 15} ${hy - 9} ${hx - side * 10} ${hy - 4}L${hx - side * 4} ${hy + 4}Q${hx - side * 8} ${hy + 14} ${hx - side * 2} ${hy + 22}z`, SKIN)]; };
  if (d.hand === "left" || d.hand === "both") svg.append(...hand(-1)); if (d.hand === "right" || d.hand === "both") svg.append(...hand(1));
  // The words as they will be read, above the face and clear of Instagram's own buttons.
  if (x.text && d.words !== "none") {
    const fill = { white: PAPER, blue: BLUE, red: RED, dark: "#16213A" }[d.tone] ?? PAPER, { size, h } = worded(x.text), y = d.words === "low" ? 214 - h : d.words === "middle" ? 150 - h / 2 : 42;
    svg.append(box(14, y, 152, h, card && dark ? "none" : fill, { rx: 6, stroke: card && dark ? "none" : INK, "stroke-width": 0.8 }), words(x.text, 20, y + 4, 140, h - 8, { size, weight: 800, fill: fill === PAPER && !(card && dark) ? INK : PAPER }));
  }
  things.forEach((q, i) => { where[i + 1] = { x: num(q.x, 50, 6, 94) * 1.8, y: q.y2, w: q.size * 0.9, h: tall(q) }; });
  marks(d, where, side, svg, out, x.n); out.append(box(0.5, 0.5, W - 1, H - 1, "none", { stroke: LINE, rx: 3 })); return out;
}
