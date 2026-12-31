import { test } from "node:test"; import assert from "node:assert/strict"; import { mkdtempSync, readFileSync } from "node:fs"; import os from "node:os"; import path from "node:path";
process.env.CONTENT_HUB_DATA = mkdtempSync(path.join(os.tmpdir(), "hub-"));
const { ICON_NAMES } = await import("../src/icons.ts"), S = await import("../src/studio.ts"), M = await import("../src/motion.ts"), { startLook } = await import("../src/look.ts"), { skinOf } = await import("../src/skins.ts");
const source = readFileSync(new URL("../public/three/objects.js", import.meta.url), "utf8"), built = readFileSync(new URL("../public/three/desk3d.min.js", import.meta.url), "utf8"), b: any = { name: "Shop", main: "#0A7F5A", accent: "", dark: "", font: "" };
test("every icon has a 3D object, and the built file has it too", () => {
  const list = source.slice(source.indexOf("export const OBJECTS")), made = source.slice(source.indexOf("const MAKE"), source.indexOf("export const OBJECTS"));
  for (const n of ICON_NAMES) { const m = new RegExp(`\\b${n}: \\["([a-z]+)"`).exec(list); assert.ok(m, n); assert.match(made, new RegExp(`\\n  ${m[1]}\\(c`), m[1]); assert.ok(built.includes(`${n}:["${m[1]}"`), `${n} is missing in the built file`); }
  assert.match(built, /three\.js authors|Three\.js/i); // the licence note stays
});
test("only a look with solid objects draws in 3D, and the flat icon stays underneath", () => {
  const l: any = { ...startLook(1), motion: M.HOUSE.recipe }, flat: any = { ...l, motion: { ...M.HOUSE.recipe, objects: "flat" } }, f = skinOf(l).floors(b).night, row = { line: "1-0", text: "They spend on ads", value: "", mark: "key", icon: "none" };
  const draw = (x: any) => S.studioScene(x, b, f, "s1", { from: "1-0", to: "1-0", kind: "phrase", title: "", rows: [row], art: "", turn: false, full: true } as any, [{ id: "1-0", text: "They spend on ads", key: "", s: 0, e: 3, words: [0, 0.4, 0.8, 1.2] }] as any, { x: 80, y: 270, w: 920, h: 1130 }, 0, 3);
  const a = draw(l), z = draw(flat); assert.match(a.js.join(""), /Desk3D\.put\(tl,.*"megaphone"/); assert.match(a.html, /id="s1-big"[^]*<svg/); assert.doesNotMatch(z.js.join(""), /Desk3D/);
  assert.equal(M.fixRecipe({ tone: "dark" }, 3).objects, "flat", "looks from before stay as they were");
  assert.match(S.studioHook(l, b, f, "Tried an agency and got no results", [], 2, true).js.join(""), /"down"/);
});
test("every story prop can be drawn, with one row and with five, in light and dark", async () => {
  const { PROPS } = await import("../src/props.ts"), l: any = { ...startLook(1), motion: M.HOUSE.recipe }, looks = [l, { ...l, motion: { ...M.startRecipe(5), cards: "glass" } }, { ...l, motion: { ...M.startRecipe(2), cards: "solid" } }];
  for (const act of PROPS) for (const n of [1, 2, 5]) for (const k of looks) for (const name of ["night", "light", "blue"]) for (const [len, value] of [[0.8, ""], [4, "2,00,000"], [4, "92"]] as [number, string][]) {
    const rows = Array.from({ length: n }, (_, i) => ({ line: "1-0", text: i ? "Second thing <b>" : "Neha", value, mark: ["none", "good", "bad", "key", "good"][i], icon: i % 2 ? "ring" : "none" })), f = skinOf(k).floors(b)[name];
    const s = S.studioScene(k, b, f, "s1", { from: "1-0", to: "1-0", kind: "act", act, title: "The next morning", rows, art: "", turn: false, full: true } as any, [{ id: "1-0", text: "one two three", key: "", s: 0, e: len, words: [0, 0.2, 0.4] }] as any, { x: 80, y: 270, w: 920, h: 1130 }, 0, len), all = s.html + s.js.join("") + s.css, at = `${act} ${n} ${name} ${len}`;
    assert.doesNotMatch(all, /NaN|undefined|Infinity|\[object|duration:-|<b>"/, at); const ids = [...s.html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]); assert.equal(new Set(ids).size, ids.length, `${at}: an id twice`); for (const m of s.js.join("").matchAll(/(?:to|from|fromTo|set)\("#([\w-]+)"/g)) assert.ok(ids.includes(m[1]), `${at}: ${m[1]}`);
  }
});

test("things made for one video are read from their lines, and nothing else gets through", async () => {
  const { readOwn, useOwn } = await import("../src/own.ts");
  const gift = readOwn({ name: "Gift Box", like: "box", parts: "box 0 -0.3 0 2 1.4 2 main\nbox 0 0.55 0 2.2 0.35 2.2 light;tube 0.1 second 0,0.7,0 0.6,1.2,0 0.1,0.8,0\nbox 1 2\nalert(1) 3 3\nplate 0.2 dark 0,0 1,0\nball 0 0 0 99 main turn 0 45 0" })!;
  assert.equal(gift.name, "gift-box"); assert.deepEqual(gift.parts.map((x) => x.s), ["box", "box", "tube", "ball"]); assert.equal(gift.parts[3].n[3], 6); assert.deepEqual(gift.parts[3].t, [0, 45, 0]);
  assert.equal(readOwn({ name: "x", like: "", parts: "nothing here" }), null); assert.equal(readOwn({ name: "phone", like: "phone", parts: "ball 0 0 0 1 main" }), null);
  const l: any = { ...startLook(1), motion: M.HOUSE.recipe }, f = skinOf(l).floors(b).blue, scene = () => S.studioScene(l, b, f, "s1", { from: "1-0", to: "1-0", kind: "act", act: "show", title: "The gift", rows: [{ line: "1-0", text: "Ready", value: "", mark: "none", icon: "gift-box" }], art: "", turn: false, full: true } as any, [{ id: "1-0", text: "one two three", key: "", s: 0, e: 3, words: [0, 0.2, 0.4] }] as any, { x: 80, y: 270, w: 920, h: 1130 }, 0, 3).js.join("");
  useOwn([gift]); assert.match(scene(), /"s":"tube"/); useOwn([]); assert.doesNotMatch(scene(), /"s":"tube"/);
});
