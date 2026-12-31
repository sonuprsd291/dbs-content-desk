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
