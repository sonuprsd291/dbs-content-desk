import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";
process.env.CONTENT_HUB_DATA = mkdtempSync(path.join(os.tmpdir(), "world-"));
const { TOY, sharedPeople, toToys } = await import("../src/world.ts"), { insert, one, patch } = await import("../src/db.ts");
const V = await import("../src/video.ts"), { startLook, partsOf, ideaOf } = await import("../src/look.ts"), { skinOf } = await import("../src/skins.ts"), { contrast } = await import("../src/design.ts"), { lookOf } = await import("../src/learn.ts"), { castToShare, plainCast, saveCast, castOfBrand } = await import("../src/cast.ts");

const add = (name: string, niche = "Shop") => Number(insert("profiles", { workspace_id: 1, name, niche, kind: "business", color: "#0A7F5A", language: "english", token: name })), B: any = { main: "#5A1846", accent: "#D8B36C", dark: "" };
test("every brand uses the toy studio, and brands from other styles come over to the same people", () => {
  const a = add("Old style"), b = add("Toys"), c = add("New"), folk = (id: number) => castOfBrand({ id })?.people.map((m) => m.name);
  patch("profiles", a, { world: '{"id":"studio","kind":0}', characters: JSON.stringify({ world: "studio", kind: 0, people: [{ name: "Meera" }] }) }); saveCast(b, plainCast({ id: b, niche: "Shop", name: "Toys" }, B), "x");
  assert.equal(toToys(), 1); assert.deepEqual(folk(a), folk(b)); assert.deepEqual(JSON.parse(one("SELECT world FROM profiles WHERE id=?", a)!.world), TOY); assert.equal(toToys(), 0, "only once");
  assert.equal(folk(c), undefined); assert.deepEqual(castToShare({ id: c })!.people.map((m) => m.name), folk(b)); assert.equal(sharedPeople(b).people.length, folk(a)!.length);
  assert.equal(lookOf({ id: a, workspace_id: 1 }).world, "toy"); assert.equal(Object.keys(partsOf(startLook(1))).length, 6); assert.match(ideaOf(startLook(1)), /./);
});
test("without toy people to share, a brand from another style keeps its own names", () => {
  for (const x of ["Old style", "Toys"]) patch("profiles", Number(one("SELECT id FROM profiles WHERE name=?", x)!.id), { characters: "" }); const a = add("Alone"); patch("profiles", a, { characters: JSON.stringify({ world: "fold", kind: 2, people: [{ name: "Kabir" }] }) });
  toToys(); assert.equal(castOfBrand({ id: a })!.people[0].name, "Kabir"); assert.equal(castOfBrand({ id: a })!.world, "toy");
});

// ---------- every design, in many brand colours ----------
const COLOURS: [string, string][] = [["#003DFB", "#FF9E2C"], ["#5A1846", "#D8B36C"], ["#FFD400", "#111111"], ["#0B4D3A", ""], ["#FF7FB0", "#7CE9FF"], ["#101010", "#FFFFFF"], ["#F4F1E8", "#C65D1E"]];
const brand = ([main, accent]: [string, string]): any => ({ name: "Asha & Co", handle: "", website: "asha.in", main, dark: "", accent, look: "", logo: { f: "x", w: 300, h: 70 }, logoDark: null, font: "" });
const row = (i: number, text: string, value = "", mark = "none", icon = "") => ({ line: `1-${i}`, text, value, mark, icon });
const SC: any[] = [
  { kind: "people", title: "Where did the money go?", mood: "problem", rows: [{ ...row(0, "", "ROHAN shocked"), icon: "phone" }] }, { kind: "phrase", title: "", mood: "problem", rows: [row(1, "Only a few of them"), row(1, "picked up", "", "bad", "missed")] },
  { kind: "cards", title: "He checked the list", mood: "neutral", rows: [row(2, "Names", "100", "none", "people"), row(2, "Real", "12", "good", "phone"), row(2, "Wasted", "₹18,000", "bad", "money")] }, { kind: "cards", title: "", mood: "problem", rows: [row(3, "A much longer name", "", "bad", "phone"), row(3, "Short", "", "none", "ring"), row(3, "Two", "9", "key", ""), row(3, "Four", "", "good", "shop")] },
  { kind: "cards", title: "Two of them", mood: "answer", rows: [row(4, "Names", "100", "none", "people"), row(4, "", "", "bad", "phone")] }, { kind: "flow", title: "One clear path", mood: "answer", rows: [row(5, "The form", "", "none", "phone"), row(5, "The call", "", "key", "ring"), row(5, "The visit", "", "none", "shop")] },
  { kind: "search", title: "", mood: "neutral", rows: [row(6, "good shop near me"), row(6, "Your shop", "4.8", "good")] }, { kind: "compare", title: "Same money", mood: "problem", rows: [row(7, "Before", "12 buyers", "bad", "down"), row(7, "After", "25 buyers", "good", "up")] },
  { kind: "chat", title: "", mood: "neutral", rows: [row(8, "Where are my buyers?", "me"), row(8, "We are working on it", "them")] }, { kind: "count", title: "", mood: "problem", rows: [row(9, "never real buyers", "90%", "bad", "miss")] },
  { kind: "keep", title: "Ask this", mood: "answer", rows: [row(10, "Who called?", "", "none", "phone"), row(10, "Which ad?", "", "none", "eye")] }, { kind: "list", title: "What changed", mood: "problem", rows: [row(11, "No lists", "", "bad"), row(11, "One page", "", "good")] },
  { kind: "photo", title: "The real shop", mood: "neutral", pic: "shop.jpg", rows: [row(12, "Monday", "", "key")] }, { kind: "brand", title: "Built step by step", mood: "neutral", rows: [] }, { kind: "act", act: "stamp", title: "", mood: "problem", rows: [row(14, "every day", "Wasted", "bad")] },
];
const lines = SC.map((_, i) => { const w = "He asked them one simple question today".split(" "); return { s: i * 2.4, e: i * 2.4 + 2.2, text: w.join(" "), words: w.map((t, k) => ({ t, s: i * 2.4 + k * 0.28, e: i * 2.4 + k * 0.28 + 0.24 })) }; });
const video: any = { next: 2, clips: [{ id: 1, name: "v", file: "v.mp4", ready: true, length: SC.length * 2.4 + 0.4, voice: { name: "x", text: "" }, lines }], music: null, hook: "He paid for leads, and got nothing", hookIcons: [], hookUntil: "", ask: "Ask us", note: "", warn: "", by: "", at: "", length: 0, stale: false, items: lines.map((x, i) => ({ id: `1-${i}`, text: x.text, key: "simple", zoom: "none", cover: null })), scenes: SC.map((x, i) => ({ from: `1-${i}`, to: `1-${i}`, act: "none", art: "", turn: false, full: true, place: "", person: "hidden", ...x })) };

const world = "toy"; test(`${world}: every scene can be drawn in every brand colour`, () => {
  const seen = new Set<string>();
  for (const kind of [0]) for (const c of COLOURS) {
    const b = brand(c), l: any = { ...startLook(kind + 1), make: "cards", world, kind }, K = skinOf(l), L = V.layout(video), made = V.pages(video, b, L, "assets/logo.svg", l, { "shop.jpg": "assets/p.jpg" }, { scenes: { "1-0": { file: "x.mp4", moves: [] } }, face: "assets/f.png" } as any), where = `${world}${kind} ${c[0]}`;
    seen.add(K.type.css + K.floors(b).blue?.bg);
    for (const f of Object.values(K.floors(b)) as any[]) { assert.ok(contrast(f.ink, f.bg) >= 4.5, `${where} ${f.name}: words on the ground ${contrast(f.ink, f.bg).toFixed(1)}`); assert.ok(contrast(f.onBox, f.box) >= 3, `${where} ${f.name}: words in the box ${contrast(f.onBox, f.box).toFixed(1)}`); }
    for (const j of K.joins) { const last = j("#a").filter((x: string) => /clipPath|maskImage/i.test(x)).at(-1); if (last) assert.match(last, /(clipPath|maskImage):"none"/i, `${where}: a cut ends with the whole picture`); }
    for (const [file, html] of Object.entries(made.files) as [string, string][]) {
      const at = `${where} ${file}`, bad = /.{0,70}(NaN|undefined|Infinity|\[object).{0,30}/.exec(html); assert.equal(bad?.[0] ?? "", "", at); assert.doesNotMatch(html, /repeat:-|duration:-/, at);
      const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1])); for (const m of html.matchAll(/tl\.(?:to|from|fromTo|set)\("#([\w-]+)/g)) assert.ok(ids.has(m[1]), `${at}: nothing is called #${m[1]}`);
    }
  }
  assert.ok(seen.size > 1);
});
