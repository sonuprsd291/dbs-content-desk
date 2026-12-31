import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";
process.env.CONTENT_HUB_DATA = mkdtempSync(path.join(os.tmpdir(), "motion-"));
const { insert, one, patch } = await import("../src/db.ts"), K = await import("../src/looks.ts"), M = await import("../src/motion.ts"), V = await import("../src/video.ts"), R = await import("../src/reels.ts");
const { startLook, lookText } = await import("../src/look.ts"), { skinOf } = await import("../src/skins.ts"), { contrast } = await import("../src/design.ts");
const add = (name: string, o = {}) => one("SELECT * FROM profiles WHERE id=?", Number(insert("profiles", { workspace_id: 1, name, kind: "business", color: "#0A7F5A", language: "english", token: name, ...o })))!;

test("every brand has the house look, drawn in its own colours", () => {
  const a = add("Brand A"), b = add("Brand B"); for (const p of [a, b]) { const x = K.startLookOf(p.id); assert.equal(x.by, "house"); assert.equal(x.recipe.mark, "serif"); assert.equal(x.recipe.guide, "trail"); K.startLookOf(p.id); assert.equal(K.looksOf(p.id).length, 1); }
  assert.deepEqual(M.fixRecipe(M.HOUSE.recipe, 1).tone, M.HOUSE.recipe.tone);
});
test("a recipe from outside is always made whole", () => {
  const r = M.fixRecipe({ tone: "purple", words: "drop", change: 99 }, 4); assert.equal(r.words, "drop"); assert.equal(r.change, 4); assert.ok(Object.hasOwn(M.CHOICES.tone, r.tone)); assert.deepEqual(M.fixRecipe(null, 4), M.startRecipe(4));
  assert.ok(M.RecipeOut.safeParse(r).success); for (const k of Object.keys(M.CHOICES)) assert.equal(new RegExp(`${k}: `).test(M.choiceText()), !["letters", "icons"].includes(k)); assert.deepEqual([M.fixRecipe({ letters: "poster", icons: "full" }, 4).letters, M.fixRecipe({ icons: "full" }, 4).icons], [M.startRecipe(4).letters, "one"]); // the brand decides these
});
test("new looks from references are kept for this business alone, and differ from each other", () => {
  const p = add("Learner"), q = add("Neighbour"), same = M.startRecipe(3), ids = K.keepLooks(p.id, [1, 2, 3].map((n) => ({ name: `Look ${n}`, idea: "Big words", refs: [7, 8], recipe: same })), false), got = K.looksOf(p.id).filter((x) => ids.includes(x.id));
  assert.equal(got.length, 3); for (const a of got) { assert.deepEqual(a.refs, [7, 8]); for (const b of got) if (a !== b) assert.ok(M.alike(a.recipe, b.recipe) <= 5); }
  assert.equal(K.looksOf(q.id).length, 0); assert.throws(() => K.dropLook(q.id, ids[0]));
});
test("characters or motion graphics: old videos keep theirs, the last choice comes back, a deleted look falls back", async () => {
  const p = add("Chooser"), old = Number(insert("reels", { profile_id: p.id, topic: "Old", way: "voice" })), row = (id: number) => one("SELECT * FROM reels WHERE id=?", id)!;
  assert.equal(K.drawOf(row(old)), "people"); assert.equal(K.lookFor(p, row(old)).motion, undefined);
  R.choseDraw(p.id, "motion"); const id = Number(R.addReel(one("SELECT * FROM profiles WHERE id=?", p.id), { topic: "New", way: "voice" })); assert.equal(K.drawOf(row(id)), "motion"); assert.ok(K.lookFor(p, row(id)).motion);
  const [n] = K.keepLooks(p.id, [{ name: "Loud", idea: "", refs: [], recipe: M.startRecipe(9) }], false); patch("reels", id, { look_id: n }); assert.equal(K.chosenLook(row(id)).id, n);
  await K.dropLook(p.id, n); assert.equal(K.chosenLook(row(id)).by, "house"); const first = K.startLookOf(p.id).id; assert.throws(() => K.dropLook(p.id, first), /only look/);
  const [m] = K.keepLooks(p.id, [{ name: "Calm", idea: "", refs: [], recipe: M.startRecipe(4) }], false); await K.dropLook(p.id, first); assert.equal(K.startLookOf(p.id).id, m); assert.deepEqual(K.looksOf(p.id).map((x) => x.id), [m]); assert.equal(K.chosenLook(row(id)).id, m);
  assert.match(lookText(K.lookFor(p, row(id))), /without characters/); assert.equal(K.drawOf({ ...row(id), way: "film" }), "");
});
test("a script of their own is kept word for word and waits for approval", () => {
  const p = add("Writer"), text = "HOOK: Stop doing this\n\nSay it like this.  Two spaces stay.", id = Number(R.addReel(p, { topic: "Mine", way: "voice", script: `\n${text}\n` })), r = R.reelFull(one("SELECT * FROM reels WHERE id=?", id));
  assert.equal(r.script, text); assert.equal(r.stage, "scripted"); assert.equal(r.mine, 1); assert.equal(R.reelFull(one("SELECT * FROM reels WHERE id=?", Number(R.addReel(p, { topic: "Empty", script: "  " })))).stage, "idea");
});
test("the voice gets the spoken words of a pasted script, however it was written", async () => {
  const { ownWords } = await import("../src/voice.ts"), say = "Your bakery is full at nine.\nBy six, half is left.";
  assert.equal(ownWords(say), say); assert.equal(ownWords("**Hook (0-3s):** \"Your bakery is full at nine.\"\n[close shot of the tray]\nVisual: an empty shop\nthe light goes out\nBody:\n- By six, half is left. [pause]\nMusic: soft\nCaption: Come by\n#bread #fresh"), say);
  assert.equal(ownWords("0-3s: Your bakery is full at nine.\n3-6s: By six, half is left."), say); assert.equal(ownWords("1. Your bakery is full at nine.\n2. By six, half is left."), say); assert.equal(ownWords("Remember this: bread sells at five."), "Remember this: bread sells at five."); assert.equal(ownWords("आपकी दुकान खाली क्यों है?"), "आपकी दुकान खाली क्यों है?");
  const p = add("Speaker"); assert.equal(R.reelFull(one("SELECT * FROM reels WHERE id=?", Number(R.addReel(p, { topic: "x", script: say })))).voiceStart.text, say);
});
test("nobody is drawn in motion graphics, and Claude is told so", () => {
  const v: any = structuredClone(video), scene = (from: string, kind: string, o = {}) => ({ from, to: from, kind, title: "", rows: [{ line: from, text: "one simple question", value: "ROHAN shocked", mark: "key" as const, icon: "none" as const }], art: "", turn: false, full: true, person: "hidden", mood: "problem", act: "none", place: "none", photo: "", ...o });
  const plan: any = { lines: v.items.slice(0, 4).map((x: any) => ({ id: x.id, text: x.text, key: "", zoom: "none", cover: null })), hook: "H", hook_icons: [], hook_until: "1-0", ask: "", note: "", scenes: [scene("1-0", "people"), scene("1-1", "act", { act: "crowd" }), scene("1-2", "phrase")] };
  const a = structuredClone(v); V.applyPlan(a, plan, "", "", [], false); assert.deepEqual(a.scenes.map((x: any) => x.kind), ["phrase"]);
  const b = structuredClone(v); V.applyPlan(b, plan, "", "", [], true); assert.ok(b.scenes.some((x: any) => x.kind === "people"));
  const made = V.pages(video, brand(COLOURS[0]), V.layout(video), "", { ...startLook(1), make: "cards", motion: M.startRecipe(1) } as any); assert.doesNotMatch(JSON.stringify(made.files), /ROHAN|x\.mp4/);
});

// ---------- every choice, in many brand colours ----------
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
for (const [part, all] of [["the first half", 0], ["the second half", 1]] as [string, number][]) test(`${part} of all choices can be drawn in every brand colour`, () => {
  const base = M.startRecipe(1), list = (Object.keys(M.CHOICES) as (keyof typeof M.CHOICES)[]).flatMap((k) => Object.keys(M.CHOICES[k]).map((v) => ({ ...base, [k]: v }))).concat(Array.from({ length: 24 }, (_, i) => M.startRecipe(i))).filter((_, i) => i % 2 === all);
  for (const [n, r] of list.entries()) for (const c of [COLOURS[n % COLOURS.length], COLOURS[(n + 3) % COLOURS.length]]) {
    const b = brand(c), l: any = { ...startLook(1), make: "cards", motion: r }, S = skinOf(l), made = V.pages(video, b, V.layout(video), "assets/logo.svg", l, { "shop.jpg": "assets/p.jpg", "shop.jpg|free": n % 2 ? "assets/p-free.png" : "assets/p-low.png" }), where = `${JSON.stringify(r)} ${c[0]}`;
    for (const f of Object.values(S.floors(b)) as any[]) { assert.ok(contrast(f.ink, f.bg) >= 4.5, `${where} ${f.name}: words ${contrast(f.ink, f.bg).toFixed(1)}`); for (const m of ["none", "key", "bad", "good"]) { const t = S.tag(m, f, b); assert.ok(contrast(t.fg, t.bg) >= 3, `${where} ${f.name} ${m}: tag ${contrast(t.fg, t.bg).toFixed(1)}`); if (r.mark !== "box") assert.ok(contrast(t.bg, f.bg) >= 3, `${where} ${f.name} ${m}: strong word ${contrast(t.bg, f.bg).toFixed(1)}`); } }
    for (const [file, html] of Object.entries(made.files) as [string, string][]) {
      const at = `${where} ${file}`, bad = /.{0,70}(NaN|undefined|Infinity|\[object).{0,30}/.exec(html); assert.equal(bad?.[0] ?? "", "", at); assert.doesNotMatch(html, /repeat:-|duration:-/, at);
      const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1])); for (const m of html.matchAll(/tl\.(?:to|from|fromTo|set)\("#([\w-]+)/g)) assert.ok(ids.has(m[1]), `${at}: nothing is called #${m[1]}`);
    }
  }
});
test("a look joins several references, never one alone", () => {
  assert.deepEqual(K.joined([{ refs: [1, 2, 2, 99] }, { refs: [3] }, { refs: [3, 3, 99] }], [1, 2, 3]), [{ refs: [1, 2] }]); assert.throws(() => K.keepLooks(add("Alone").id, [], false), /share/);
});
test("new looks are made by themselves with enough new references, once, and only when it is allowed", async () => {
  const L = await import("../src/learn.ts"), fs = await import("node:fs"), p = add("Alone maker");
  const teach = (n: number, ad = 0) => { for (let i = 0; i < n; i++) { const id = Number(insert("refs", { profile_id: p.id, title: "x", learn: "", ad, study: JSON.stringify({ edit: "fast", visuals: "bold" }) })), f = L.refFile(id, "sheet"); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, "x"); } };
  teach(4); teach(4, 1); assert.equal(K.looksDue(p.id, false), false); teach(1); assert.equal(K.looksDue(p.id, false), true); assert.equal(K.looksDue(p.id, true), false);
  K.setAlone(p.id, false); assert.equal(K.looksDue(p.id, false), false); K.setAlone(p.id, true);
  K.looked(p.id, false); assert.equal(K.looksDue(p.id, false), false); teach(7); assert.equal(K.looksDue(p.id, false), false); teach(1); assert.equal(K.looksDue(p.id, false), true);
});
test("previews are made again when the brand changes, once", async () => {
  const fs = await import("node:fs"), p = add("New colours"), read = () => one("SELECT * FROM profiles WHERE id=?", p.id); const x = K.startLookOf(p.id)!; assert.equal(K.oldPreviews(read()), false); // nothing is made that nobody has seen yet
  fs.mkdirSync(K.LOOKS, { recursive: true }); fs.writeFileSync(K.lookFile(x.id, "mp4"), "x"); K.drawnNow(read()); assert.equal(K.oldPreviews(read()), false); patch("profiles", p.id, { color: "#AA1122" }); assert.equal(K.oldPreviews(read()), true); K.drawnNow(read()); assert.equal(K.oldPreviews(read()), false);
});
test("words that say no themselves never get a line through them", async () => {
  const { studioScene } = await import("../src/studio.ts"), l: any = { ...startLook(1), make: "cards", motion: { ...M.startRecipe(1), tone: "light", wrong: "strike" } }, S = skinOf(l), b = brand(COLOURS[0]);
  const draw = (text: string, said: string) => studioScene(l, b, S.floors(b).light, "s1", { from: "1-0", to: "1-0", kind: "phrase", title: "", rows: [{ line: "1-0", text, value: "", mark: "bad", icon: "none" }], art: "", turn: false, full: true } as any, [{ id: "1-0", text: said, key: "", zoom: "none", s: 0, e: 3, words: said.split(" ").map((_, i) => i * 0.2) }] as any, { x: 80, y: 270, w: 920, h: 1130 }, 0, 3).html;
  assert.doesNotMatch(draw("No access", "and it says he has no access."), /s1-w0-b/); assert.match(draw("More clicks", "You do not need more clicks."), /s1-w0-b/);
});
test("a look saved before the captions, the line and the screens stays as it was", () => {
  const { caption, guide, screen, ...old } = M.startRecipe(3) as any, r: any = M.fixRecipe(old); for (const k of ["caption", "guide", "screen"] as const) assert.equal(r[k], Object.keys(M.CHOICES[k])[0]);
});
test("captions follow the voice, a line runs through the video, and chats stand on a phone that names nobody", () => {
  const l: any = { ...startLook(1), make: "cards", motion: { ...M.startRecipe(1), caption: "spoken", guide: "steps", screen: "phone" } }, b = brand(COLOURS[0]), made: any = V.pages(video, b, V.layout(video), "assets/logo.svg", l, {});
  const files = Object.entries(made.files) as [string, string][]; assert.ok(files.some(([f]) => /guide/.test(f))); const chat = files.map(([, h]) => h).find((h) => /Messages<\/b>/.test(h)); if (video.scenes.some((x: any) => x.kind === "chat")) assert.ok(chat);
});
test("the closing card says the ask of its own script, and the saved one only without it", () => {
  const p: any = { cta: "Send us a message", goal: "leads", language: "English" };
  assert.equal(V.endOf(p, { script: "HOOK\nWho owns your page?\n\nCTA\nCheck who owns your page today", topic: "x" } as any), "Check who owns your page today"); assert.equal(V.endOf(p, { script: "HOOK\nWho?", topic: "x" } as any), "Send us a message");
});
