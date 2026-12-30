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
test("everything one page file asks of another is really there", async () => {
  const fs = await import("node:fs"), dir = new URL("../public/", import.meta.url), text = (f: string) => fs.readFileSync(new URL(f, dir), "utf8");
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".js"))) for (const m of text(f).matchAll(/^import \{([^}]+)\} from "\.\/([\w-]+\.js)"/gm)) for (const n of m[1].split(",").map((x) => x.trim().split(" as ")[0]).filter(Boolean))
    assert.ok(new RegExp(`export (async )?(const|let|function) ${n}\\b|export (const|let) [^;]*\\b${n} =|export \\{[^}]*\\b${n}\\b`).test(text(m[2])), `${f} asks ${m[2]} for ${n}`);
});
test("every missing fact is asked once and lands in every place", async () => {
  const fs = await import("node:fs"), src = fs.readFileSync(new URL("../public/reels.js", import.meta.url), "utf8"), part = src.slice(src.indexOf("const GAP"), src.indexOf("const typed")).replace(/export /g, ""), { blanksOf, fillBlanks, dropOptional, claimOf } = new Function(`${part}; return { blanksOf, fillBlanks, dropOptional, claimOf };`)();
  const show = (l: any[]) => l.map((g) => `${g.maybe ? "skip " : ""}${g.claim ? "claim " : ""}${g.pieces.map((p: any) => (p.key ? `<${p.name}>` : p)).join("")}`);
  const t = 'Proof: [ADD: dates] and [ADD: orders]\nYou: "It was in [ADD: Dates]."\n[Frame one: a sheet.]'; assert.deepEqual(show(blanksOf(t)), ["It was in <Dates>.", "Proof: <dates> and <orders>"]); assert.deepEqual(blanksOf(""), []);
  assert.equal(fillBlanks(t, { dates: "June $& 1" }), 'Proof: June $& 1 and [ADD: orders]\nYou: "It was in June $& 1."\n[Frame one: a sheet.]');
  // Every sentence is shown once, a claim is a yes or no, and optional lines can be skipped.
  const s = 'You: "You message us, we [ADD: what you ask for], and you get [ADD: call or report] in [ADD: real time]."\nYou: "Look first. The check is free. [ADD: no need to hire us, only if true]"\nOptional numbers: Add them if you can. Say: "From [ADD: start date] to [ADD: end date], it got 90 calls." Good ones: [ADD: real number]. Fine.\nProof check: Say how many were good: [ADD: real number].\nYou: "You message us, we [ADD: what you ask for], and you get [ADD: call or report] in [ADD: real time]."', all = blanksOf(s);
  assert.deepEqual(show(all), ["You message us, we <what you ask for>, and you get <call or report> in <real time>.", "claim The check is free. <no need to hire us, only if true>", "skip From <start date> to <end date>, it got 90 calls.", "skip Good ones: <real number>."]); assert.equal(claimOf("no need to hire us, only if true"), "No need to hire us.");
  const put = fillBlanks(dropOptional(s, all), { "what you ask for": "look at your ads", "call or report": "a report", "real time": "in a day.", "no need to hire us, only if true": "-" }); assert.doesNotMatch(put, /ADD|Optional|in in/); assert.match(put, /we look at your ads, and you get a report in a day\."/); assert.match(put, /The check is free\."/); assert.match(put, /good: not given\./); assert.deepEqual(blanksOf(put), []);
});

test("the welcome never shows a style that is not offered any more", async () => {
  const { ready } = await import("../src/world.ts"); for (const m of readFileSync("public/start.js", "utf8").matchAll(/"\/worlds\/([a-z]+)(\d)\.jpg"/g)) assert.ok(ready({ id: m[1], kind: Number(m[2]) }), m[0]);
});
