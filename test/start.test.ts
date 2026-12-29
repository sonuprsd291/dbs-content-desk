import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync, readdirSync } from "node:fs";
const server = readFileSync("src/server.ts", "utf8");
test("every page file that another one uses is really served", () => {
  for (const f of readdirSync("public").filter((x) => x.endsWith(".js"))) for (const m of readFileSync(`public/${f}`, "utf8").matchAll(/from "\.\/([a-z]+\.js)"/g)) assert.ok(server.includes(`"/${m[1]}"`), `${f} uses ${m[1]}, but the server does not serve it`);
});
test("the welcome uses only pictures that are there", () => {
  const have = readdirSync("public/worlds"); for (const m of readFileSync("public/start.js", "utf8").matchAll(/"\/worlds\/([a-z]+\d\.jpg)"/g)) assert.ok(have.includes(m[1]), m[1]);
});
test("the page and the Mac app know the same words", () => {
  const app = readFileSync("mac/ContentDesk.swift", "utf8"), page = ["app", "common", "start"].map((f) => readFileSync(`public/${f}.js`, "utf8")).join("\n");
  for (const m of page.matchAll(/\bmac\("([a-z]+)"/g)) assert.ok(app.includes(`case "${m[1]}":`), m[1]);
  for (const m of app.matchAll(/page\("([a-z]+)"/g)) assert.ok(page.includes(`what === "${m[1]}"`), m[1]);
});
test("Settings and every part of the Brand page can be opened by their address", () => {
  const desk = readFileSync("public/desk.js", "utf8"), brand = readFileSync("public/brand.js", "utf8"), app = readFileSync("public/app.js", "utf8");
  assert.match(desk, /PAGES = new Set\(\[[^\]]*"settings"/);
  const parts = [...brand.match(/PARTS9 = \[(.*?)\], WHERE/s)![1].matchAll(/\["([a-z]*)", "/g)].map((m) => m[1]);
  for (const m of brand.match(/WHERE = \{([^}]*)\}/)![1].matchAll(/: "([a-z]*)"/g)) assert.ok(parts.includes(m[1]), m[1]);
  const shown = app.match(/const show = \{([\s\S]*?)\n  return/)![1]; for (const m of app.match(/const parts = \[\[([\s\S]*?)\n  const at/)![1].matchAll(/\["?([a-z]+)", "[A-Z]/g)) assert.ok(shown.includes(`${m[1]}: () =>`), m[1]);
});
