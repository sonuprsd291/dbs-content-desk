import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
process.env.CONTENT_HUB_DATA = mkdtempSync(path.join(os.tmpdir(), "ch-site-test-"));
const { insert, one, setSetting } = await import("../src/db.ts"), S = await import("../src/site.ts"), { BRAND } = await import("../src/brand.ts");

test("only addresses of websites are opened", () => {
  assert.equal(S.address("example.com/shop").href, "https://example.com/shop"); assert.equal(S.address(" http://www.example.in ").hostname, "www.example.in");
  for (const x of ["", "hello", "localhost", "127.0.0.1", "http://192.168.1.1", "http://[::1]", "file:///etc/hosts", "https://me:pw@example.com", "example.com:4310", "printer.local"]) assert.throws(() => S.address(x), x);
});
test("the button colour is the main one, WhatsApp green is not the brand, greys are never the highlight", () => {
  const x = S.choose([{ c: "#FFFFFF", n: 60 }, { c: "#0B0B0F", n: 30 }, { c: "#1746FF", n: 25 }, { c: "#4A5578", n: 20 }, { c: "#25D366", n: 40 }, { c: "#FFB800", n: 4 }]);
  assert.deepEqual([x.main, x.dark, x.accent], ["#1746FF", "#0B0B0F", "#FFB800"]); assert.equal(S.choose([{ c: "#FFFFFF", n: 9 }, { c: "#111111", n: 5 }], ["#E4002B"]).main, "#E4002B"); assert.equal(S.choose([{ c: "#FFFFFF", n: 9 }]).main, "");
});
test("the name of the font is found behind what website builders make of it", () => {
  assert.equal(S.fontName('"__Plus_Jakarta_Sans_a1b2c3", sans-serif'), "Plus Jakarta Sans"); assert.equal(S.fontName('-apple-system, "Segoe UI", Arial'), ""); assert.equal(S.fontName('"Inter Variable", Inter'), "Inter"); assert.equal(S.fontName("Poppins, sans-serif"), "Poppins");
  const f = (style: string, w: number, file: string) => `fonts {\n style: "${style}"\n weight: ${w}\n filename: "${file}"\n}\n`;
  assert.equal(S.fontFile(f("italic", 400, "A-Italic[wght].ttf") + f("normal", 400, "A[wght].ttf")), "A[wght].ttf"); assert.equal(S.fontFile(f("normal", 400, "P-Regular.ttf") + f("normal", 700, "P-Bold.ttf")), "P-Bold.ttf"); assert.equal(S.fontFile(f("normal", 700, "../x.ttf")), "");
});
test("nothing changes before it is used, corrections win, and what is not used is put away", async () => {
  const id = Number(insert("profiles", { name: "Shop", kind: "shop", token: "t1", language: "english", goal: "leads", weekly: 3, color: "#111111" })), read = () => one("SELECT * FROM profiles WHERE id=?", id), found = () => { for (const f of ["site-9-0a0b0c0d.png", "site-9-0a0b0c0d.ttf"]) writeFileSync(path.join(BRAND, f), "x"); setSetting(`site:${id}`, JSON.stringify({ address: "shop.example.com", colors: ["#AA0000"], main: "#AA0000", dark: "", accent: "", logo: { f: "site-9-0a0b0c0d.png", w: 10, h: 5 }, font: { name: "Inter", f: "site-9-0a0b0c0d.ttf" } })); };
  found(); assert.equal(read().color, "#111111"); await S.forget(id); assert.ok(!existsSync(path.join(BRAND, "site-9-0a0b0c0d.png"))); await assert.rejects(S.useSite(read(), {}));
  found(); await assert.rejects(S.useSite(read(), { color: "red" })); await S.useSite(read(), { color: "#bb1122", logo: true, font: false }); const p = read();
  assert.equal(p.color, "#BB1122"); assert.equal(p.website, "shop.example.com"); assert.ok(existsSync(path.join(BRAND, JSON.parse(p.logo).f))); assert.equal(p.font, ""); assert.ok(!existsSync(path.join(BRAND, "site-9-0a0b0c0d.ttf"))); assert.equal(S.siteOf(id), null);
});
