import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";
process.env.CONTENT_HUB_DATA = mkdtempSync(path.join(os.tmpdir(), "world-"));
const { WORLDS, hideWorld, keepWorld, pickWorld, saveWorld, worldOf, worldsForScreen, worldsGone } = await import("../src/world.ts"), { insert, patch } = await import("../src/db.ts");
const V = await import("../src/video.ts"), { startLook, partsOf, ideaOf } = await import("../src/look.ts"), { SKINS, skinOf } = await import("../src/skins.ts"), { contrast } = await import("../src/design.ts"), { lookOf } = await import("../src/learn.ts"), { plainCast, saveCast, castOfBrand } = await import("../src/cast.ts");

const TRADE: [string, string][] = [["Perfume shop", "studio"], ["Carton packaging", "fold"], ["Herbal skin care", "fold"], ["Laptop repair service center", "studio"], ["Handmade clothes", "stitch"], ["Coaching classes", "studio"], ["Marketing agency", "toy"], ["Plant-based water bottles", "fold"], ["NGO for girls", "studio"], ["Jewellery", "studio"], ["Dental clinic", "studio"]], every = () => true;
test("a brand gets a world that suits its trade", () => { for (const [niche, id] of TRADE) assert.equal(pickWorld({ id: 3, name: "Asha", niche, offers: "" }, [], every).id, id, niche); });
test("21 brands never share a world and a variation, also when they sell the same", () => {
  for (const same of [false, true]) { const used: any[] = []; for (let i = 0; i < 21; i++) used.push(pickWorld({ id: i + 1, name: `B${i}`, niche: same ? "Perfume shop" : TRADE[i % TRADE.length][0], offers: "" }, used, every)); assert.equal(new Set(used.map((w) => w.id + w.kind)).size, 21); }
  assert.ok(WORLDS[pickWorld({ id: 99, name: "x" }, Object.keys(WORLDS).flatMap((id) => [0, 1, 2].map((kind) => ({ id, kind }))), every).id], "more brands than designs still get one");
  for (const [niche] of TRADE) assert.deepEqual(pickWorld({ id: 5, name: "x", niche }, [], (w: any) => w.id === "toy" && !w.kind), { id: "toy", kind: 0 }, "a world whose people cannot be built is never given away");
});
test("a world stays once something is made in it, and an old cast stays in the toy studio", () => {
  const add = (name: string, niche: string) => Number(insert("profiles", { workspace_id: 1, name, niche, kind: "business", color: "#0A7F5A", language: "english", token: name })), a = add("A", ""), old = add("Old", "Perfume shop");
  patch("profiles", old, { characters: JSON.stringify({ people: [{ name: "Kabir" }] }) }); assert.deepEqual(worldOf({ id: old }), { id: "toy", kind: 0 });
  patch("profiles", a, { niche: "Perfume shop" }); assert.equal(worldOf({ id: a }).id, "studio"); keepWorld({ id: a }); patch("profiles", a, { niche: "Marketing agency" }); assert.equal(worldOf({ id: a }).id, "studio");
  const b = add("B", "Perfume shop"); assert.notDeepEqual(worldOf({ id: b }), worldOf({ id: a })); assert.throws(() => saveWorld(b, { id: "moon", kind: 0 }));
  saveWorld(b, { id: "stitch", kind: 2 }); assert.deepEqual([lookOf({ id: b, workspace_id: 1 }).world, lookOf({ id: b, workspace_id: 1 }).kind], ["stitch", 2]);
  const c = saveCast(b, plainCast({ id: b, niche: "Perfume shop", name: "B" }, { main: "#5A1846", accent: "#D8B36C", dark: "" } as any), "x"); assert.ok(c); assert.equal(castOfBrand({ id: b })!.world, "stitch");
  const s = worldsForScreen({ id: b }); assert.equal(s.filter((x) => x.on).length, 1); assert.equal(s.find((x) => x.id === "studio")!.kinds[worldOf({ id: a }).kind].by, "A");
  assert.deepEqual(s.map((x) => x.id).sort(), ["fold", "stitch", "studio", "toy"], "the four that were taken out are not offered"); const g = add("G", "Shop"); saveWorld(g, { id: "glass", kind: 1 }); const own = worldsForScreen({ id: g }).find((x) => x.id === "glass")!; assert.ok(own.on && own.kinds.length === 1, "who has one keeps it");
});
test("outside the toy studio the world decides letters, surface and corners, and Claude reads what it looks like", () => { const l = { ...startLook(1), world: "glass", kind: 0 }; assert.deepEqual(Object.keys(partsOf(l)), ["make", "place", "sound"]); assert.match(ideaOf(l), /gold/); assert.equal(Object.keys(partsOf(startLook(1))).length, 6); });
test("a style that is taken out for one brand is gone there only, is not suggested again, and can come back", () => {
  const add = (name: string, niche: string) => Number(insert("profiles", { workspace_id: 1, name, niche, kind: "business", color: "#0A7F5A", language: "english", token: name })), a = add("Studio A", "Websites and branding agency"), b = add("Studio B", "Marketing agency"), ids = (id: number) => worldsForScreen({ id }).map((w) => w.id), why = (id: number) => worldsForScreen({ id }).filter((w) => w.why).map((w) => w.id);
  saveWorld(a, { id: "studio", kind: 0 }); saveWorld(b, { id: "stitch", kind: 1 }); const before = why(a);
  hideWorld(a, "toy"); hideWorld(a, "fold"); assert.deepEqual(ids(a).sort(), ["stitch", "studio"]); assert.ok(ids(b).includes("toy") && ids(b).includes("fold"), "another brand keeps them");
  assert.deepEqual(why(a), before.filter((x) => !["toy", "fold"].includes(x)), "nothing else moves up in their place"); assert.throws(() => hideWorld(a, "studio"), /uses that style now/); assert.throws(() => hideWorld(a, "moon"));
  const n = add("Studio C", "Marketing agency"), first = worldOf({ id: n }).id; hideWorld(n, first === "toy" ? "fold" : "toy"); assert.notEqual(worldOf({ id: n }).id, first === "toy" ? "fold" : "toy");
  assert.deepEqual(worldsGone({ id: a }).map((w) => w.name), ["Toy studio", "Paper"]); hideWorld(a, "fold", true); assert.ok(ids(a).includes("fold")); assert.ok(!ids(a).includes("toy"));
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

for (const world of Object.keys(WORLDS)) test(`${world}: every scene can be drawn in every brand colour`, () => {
  assert.ok(SKINS.includes(world)); const seen = new Set<string>();
  for (const kind of [0, 1, 2]) for (const c of COLOURS) {
    const b = brand(c), l: any = { ...startLook(kind + 1), make: "cards", world, kind }, K = skinOf(l), L = V.layout(video), made = V.pages(video, b, L, "assets/logo.svg", l, { "shop.jpg": "assets/p.jpg" }, { scenes: { "1-0": { file: "x.mp4", moves: [] } }, face: "assets/f.png" } as any), where = `${world}${kind} ${c[0]}`;
    seen.add(K.type.css + K.floors(b).blue?.bg);
    for (const f of Object.values(K.floors(b)) as any[]) { assert.ok(contrast(f.ink, f.bg) >= 4.5, `${where} ${f.name}: words on the ground ${contrast(f.ink, f.bg).toFixed(1)}`); assert.ok(contrast(f.onBox, f.box) >= 3, `${where} ${f.name}: words in the box ${contrast(f.onBox, f.box).toFixed(1)}`); }
    for (const j of K.joins) { const last = j("#a").filter((x: string) => /clipPath|maskImage/i.test(x)).at(-1); if (last) assert.match(last, /(clipPath|maskImage):"none"/i, `${where}: a cut ends with the whole picture`); }
    for (const [file, html] of Object.entries(made.files) as [string, string][]) {
      const at = `${where} ${file}`, bad = /.{0,70}(NaN|undefined|Infinity|\[object).{0,30}/.exec(html); assert.equal(bad?.[0] ?? "", "", at); assert.doesNotMatch(html, /repeat:-|duration:-/, at);
      const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1])); for (const m of html.matchAll(/tl\.(?:to|from|fromTo|set)\("#([\w-]+)/g)) assert.ok(ids.has(m[1]), `${at}: nothing is called #${m[1]}`);
    }
  }
  assert.ok(seen.size > 1, "the three variations differ");
});
test("every world has its own letters, corners, cuts and arrangement", () => {
  const all = [...Object.keys(WORLDS).map((world) => [world, 0]), ["toy", 1], ["toy", 2]].map(([world, kind]) => skinOf({ ...startLook(1), type: "weights", world, kind } as any)); for (const f of [(k: any) => k.type.css, (k: any) => k.cards, (k: any) => k.joins[0]("#a").join(""), (k: any) => String(k.ways[0]("#a", 0, 0, 1)), (k: any) => String(k.row("#a", 0, 0))]) assert.equal(new Set(all.map(f)).size, all.length);
});
test("the style screen puts what suits the business first and says why", async () => {
  const { suited } = await import("../src/world.ts"), id = Number(insert("profiles", { workspace_id: 1, name: "M", niche: "Marketing agency for shops", kind: "business", color: "#0A7F5A", language: "english", token: "mk" }));
  const s = worldsForScreen({ id }); assert.deepEqual(s.slice(0, 3).map((w) => w.id), ["toy", "fold", "stitch"]); assert.deepEqual(s.filter((w) => w.best).map((w) => w.id), ["toy"]); assert.match(s[0].why, /marketing/); assert.equal(s.length, 4);
  assert.equal(suited({ niche: "Dental clinic" })[0].id, "studio"); assert.equal(suited({ niche: "Laptop repair" })[0].id, "studio"); assert.deepEqual(suited({ niche: "" }), []);
});
