import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
process.env.CONTENT_HUB_DATA = mkdtempSync(path.join(tmpdir(), "content-hub-test-"));
const V = await import("../src/video.ts");
const { startLook, apart, alike, fixLook, colours } = await import("../src/look.ts"), { art } = await import("../src/scenes.ts"), { contrast } = await import("../src/design.ts");
const words = (t: string, at: number) => t.split(" ").map((x, i) => ({ t: x, s: at + i * 0.4, e: at + i * 0.4 + 0.35 }));
const src = (t: string, at: number) => { const w = words(t, at); return { s: at, e: w.at(-1)!.e, text: t, words: w }; };
const clips = () => [{ id: 1, name: "a", file: "a.mp4", ready: true, length: 12, lines: [src("one two three", 1), src("four five six", 2.3), src("seven eight", 6)] }, { id: 2, name: "b", file: "b.mp4", ready: true, length: 9, lines: [] }];
const item = (id: string, text: string, more = {}) => ({ id, text, key: "", zoom: "none" as const, cover: null, ...more });
const base = (items: any[]) => ({ next: 3, clips: clips(), music: null, hook: "Hook", hookUntil: "", items, scenes: [], ask: "Ask", note: "", warn: "", by: "", at: "", length: 0, stale: false }) as any;
const brand = { name: "N <b>", handle: "", website: "", main: "#003DFB", dark: "", accent: "", look: "bold", logo: null, logoDark: null, font: "" };

test("lines said without a pause stay joined, a real pause is cut", () => {
  const L = V.layout(base([item("1-0", "one two three"), item("1-1", "four five six"), item("1-2", "seven eight")]));
  assert.equal(L.pieces.length, 2); assert.ok(L.length < 4.2); assert.ok(L.placed.every((p, i, a) => p.e > p.s && (!i || p.s >= a[i - 1].e - 0.2)));
});
test("a removed line is not heard, and order can change", () => {
  const L = V.layout(base([item("1-2", "seven eight"), item("1-0", "one two three"), item("1-1", "x", { off: true })]));
  assert.deepEqual(L.pieces.map((p) => p.s > 5), [true, false]); assert.ok(L.pieces[1].e <= 2.3);
});
test("captions keep the time of the word, also after a spelling fix", () => {
  const L = V.layout(base([item("1-0", "ek do teen")])), g = V.captions(L.placed, L.length);
  assert.equal(g[0].words.map((w) => w.t).join(" "), "ek do teen"); assert.ok(Math.abs(g[0].s - L.placed[0].s) < 0.01);
  const more = V.captions(V.layout(base([item("1-0", "ek do teen chaar paanch chhe")])).placed, 5);
  assert.ok(more.length > 1 && more.every((x, i) => !i || x.s >= more[i - 1].e - 0.001));
});
test("Claude's plan: unknown lines, repeats and unsaid numbers are dropped, left out lines can come back", () => {
  const v = base([]), line = (id: string, text: string, cover: number | null = null) => ({ id, text, key: "", zoom: "punch" as const, cover });
  V.applyPlan(v, { lines: [line("1-0", "one 50"), line("1-0", "again"), line("9-9", "ghost"), line("1-1", "", 2)], hook: "H", hook_until: "1-0", ask: "", note: "", scenes: [{ from: "1-0", to: "1-0", kind: "list" as const, title: "Example", rows: [{ line: "1-0", text: "x", value: "999", mark: "none" as const }], art: "", turn: false, full: true }, { from: "1-0", to: "1-0", kind: "list" as const, title: "Example", rows: [{ line: "1-0", text: "x", value: "50", mark: "none" as const, icon: "none" }], art: "", turn: false, full: true }] } as any, "", "CTA");
  assert.deepEqual(v.items.map((x: any) => [x.id, !!x.off, x.cover]), [["1-0", false, null], ["1-1", false, 2], ["1-2", true, null]]);
  assert.equal(v.items[1].text, "four five six"); assert.equal(v.scenes.length, 1); assert.equal(v.ask, "CTA");
  assert.throws(() => V.applyPlan(v, { lines: [], hook: "", hook_icons: [], objects: [], hook_until: "", ask: "", note: "", scenes: [] }, "", ""));
});
test("words from the person are text, never code", () => {
  const v = base([item("1-0", "<script>x</script> two three")]); v.hook = "</template><img>";
  const f = V.pages(v, brand, V.layout(v), "", startLook(1)).files; assert.ok(!f["hook.html"].includes("<img>")); assert.equal(f["captions.html"].match(/<script>/g)!.length, 1); assert.ok(!f["end.html"].includes("N <b>"));
});
const A = await import("../src/voice.ts");
test("only the quoted words of the script are spoken", () => {
  const s = 'HOOK\nFirst line: "no"\n\nSCRIPT\n0-4s\n[Look up]\n"Suno zara? Bhai, yehi."\nScreen par: FREE\n"Sir, \'theek hai\'."\n\nSOUND\n"not this"';
  assert.equal(A.spoken(s), "Suno zara? Bhai, yehi.\nSir, 'theek hai'."); assert.deepEqual(A.voiceLines(A.spoken(s)), ["Suno zara?", "Bhai, yehi.", "Sir, 'theek hai'."]);
  assert.equal(A.spoken('HOOK\nx\n\nSCRIPT\nThe shop was shut. "Come back later."\nSo we left.\n\nSHOT NOTES\nno'), 'The shop was shut. "Come back later."\nSo we left.');
  assert.equal(A.spoken("SCRIPT\nGuard (not looking): Yes?\nVisitor: Hello."), ""); assert.equal(A.spoken("just notes"), "");
  assert.ok(A.voiceLines("ek do teen chaar ".repeat(20)).every((x) => x.length <= 60));
});
test("voice lines start and end at real pauses", () => {
  const at = A.align(["aaaaaaaaaa", "bbbbbbbbbb", "cccccccccc"], [{ s: 0, e: 0.2 }, { s: 2.6, e: 3 }, { s: 3.6, e: 3.7 }, { s: 5.4, e: 5.8 }, { s: 8, e: Infinity }], 8.5);
  assert.deepEqual(at.map((x) => [x.s, x.e]), [[0.2, 2.6], [3, 5.4], [5.8, 8]]);
});
test("with an AI voice the clips are pictures only", () => {
  const v = base([]); v.clips.unshift({ id: 9, name: "v", file: "v.mp4", ready: true, length: 9, voice: { name: "Kore", text: "" }, lines: [src("one two", 0), src("three", 2)] });
  V.plainPlan(v, { cta: "x" }, { script: "", topic: "T" }); assert.ok(v.items.every((x: any) => x.id.startsWith("9-") && [1, 2].includes(x.cover)));
});
test("long scripts are sent in parts, and every service is complete", () => {
  assert.deepEqual(A.chunks(["aaaa", "bbbb", "cccc"], 9), ["aaaa\nbbbb", "cccc"]);
  for (const x of A.servicesFor("hinglish")) assert.ok(x.id === "eleven" || (x.voices.length > 3 && x.key.length <= 4));
});
test("model prices are read from Claude's table, and a retired choice is replaced", async () => {
  const M = await import("../src/models.ts"), row = (n: string, a: string, b: string) => `| ${n} | ${a} / MTok | $5 / MTok | $8 / MTok | $0.20 / MTok<sup>2</sup> | ${b} / MTok |`;
  assert.deepEqual(M.readPrices([row("Claude Opus 5.6", "$4", "$20"), row("Claude Haiku 5.5 (for prompts up to 100,000 tokens)", "$0.10", "$0.50"), row("Claude Haiku 5.5 (for prompts over 100,000 tokens)", "$0.50", "$2.50"), row("Claude Opus 4 ([retired](x))", "$15", "$75")].join("\n")), { "Claude Opus 5.6": { in: 4, out: 20 }, "Claude Haiku 5.5": { in: 0.1, out: 0.5 } });
  M.choose("check", "claude-sonnet-5-6");
  assert.equal(M.modelFor("check").id, "claude-sonnet-5-6"); assert.equal(M.modelFor("script").id, M.START);
  assert.equal(M.modelFor("check", [{ id: "claude-sonnet-9", name: "Claude Sonnet 9", line: "sonnet", made: "2027", in: 2, out: 10 }]).id, "claude-sonnet-9");
  assert.throws(() => M.choose("check", "gpt")); assert.throws(() => M.choose("toString", "claude-sonnet-5-6"));
});
// Pauses of a real Sarvam voice. The words are nonsense of the same length as the ones that were spoken. The starts were checked against what the Mac's speech reader heard.
test("every line of a real AI voice is found where it is spoken", () => {
  const lines = A.voiceLines(`Badki lome napru taig obdke lamu nai? Poer, tagbu dakilmo nepa rutga bio.
Edaklm nupra tio, 'Geb, dakl mun pair tog be daku!' Ail moen partu gai, 'Boeda kul manp rtigo be daku.'
Laim no eapru tgaibo de kalm nu parit goebd kalu mani, 'Prote gbau dai.' Kol mneap rut aigobe da? Kul mnapi rtogbde kla mun partigo. Bedak lumani? Poreta guab diko?
El maunp rait gbo deka luma nio, pear tug badkli moen. Praut gai? Boed ka lumnaip rotega bu daik loe, ma nua io pera. Tug badiok lema, nupratig bode ak. Ual mionpr tea guba diok, leam nu aipo. Reta gub dakiol, menap rutgabid kole mnaup. Rat gibdo kealmu npa? Ritgbo?
Dek almu napirt goeb daukla, minp rot gebdakul manpi roe?
Tagbu? Dkali monpe rta, gubad kilome? Npaura.`);
  const gaps = [[2.5,3.07],[3.33,3.53],[5.0,5.63],[6.53,6.83],[7.22,7.5],[9.13,9.71],[12.99,13.54],[16.22,16.84],[17.63,18.37],[20.05,20.6],[22.55,23.14],[23.88,24.5],[25.38,25.95],[27.53,27.9],[28.89,29.47],[29.81,30.42],[32.01,32.32],[32.98,33.63],[35.63,36.2],[37.49,37.64],[38.4,38.99],[39.66,40.05],[41.41,42.05],[42.89,43.55],[43.92,44.53],[45.74,46.16],[47.68,48.27],[48.54,49.17],[49.89,50.16],[51.02,51.55],[52.13,52.32]].map(([s, e]) => ({ s, e }));
  assert.deepEqual(A.align(lines, gaps, 52.32).map((x) => x.s), [0, 3.07, 5.63, 9.71, 13.54, 16.84, 18.37, 20.6, 23.14, 24.5, 25.95, 29.47, 30.42, 33.63, 36.2, 38.99, 42.05, 43.55, 44.53, 48.27, 49.17, 51.55]);
});

test("a drawing keeps its shapes and loses everything else", () => {
  const a = art('<svg onload="x()"><g data-at="1-0" data-move="drop" onclick="x()"><path class="hit" d="M0 0L9 9" style="fill:url(http://x)"/><script>alert(1)</script><image href="http://x"/><text class="ink" x="4" y="5">Hi & <b>you</b></text></g><circle r="5" fill="red" cx="javascript:1"/>', "z", startLook(1), () => 1, 4)!;
  assert.ok(!/script|onclick|onload|http|image|style="(?!font-size:\d+px")|javascript|fill="/.test(a.html)); assert.match(a.html, /<path [^>]*class="hit"/); assert.equal((a.html.match(/<g/g) ?? []).length, (a.html.match(/<\/g>/g) ?? []).length);
  const w = art('<rect class="fillink" x="100" y="100" width="300" height="100"/><text class="fillink" x="250" y="160" text-anchor="middle" font-size="90">Three small red cars</text><text class="fillink" x="400" y="600">Hi</text><path d="M100 700l50 20h40v-30z"/>', "z", startLook(1), () => 0, 4)!;
  assert.match(w.html, /class="fillink t"/); assert.match(w.html, /class="ink t"/); assert.ok(Number(/font-size:(\d+)px/.exec(w.html)![1]) < 40); assert.ok(w.box[0] >= 0 && w.box[0] <= 64 && w.box[1] === 64 && w.box[3] === 692, String(w.box));
  assert.equal(art("no shapes", "z", startLook(1), () => 0, 4), null);
});
test("two clients never look alike, and every colour can be read", () => {
  const seen: any[] = []; for (let i = 1; i < 7; i++) { const l = apart(fixLook({ ...startLook(1), name: `c${i}` }, 1), seen); assert.ok(seen.every((o) => alike(l, o) <= 7), `client ${i}`); seen.push(l); }
  assert.ok(alike(apart(startLook(1), [startLook(1)]), startLook(1)) <= 5);
  for (const main of ["#003DFB", "#FFD400", "#111111", "#FFFFFF", "#D81E5B"]) for (let i = 0; i < 12; i++) for (const [turn, kind] of [[false, "swap"], [true, "swap"], [true, "brand"], [true, "calm"]] as const) { const c = colours({ ...startLook(i), turn: kind }, { ...brand, main } as any, turn); assert.ok(contrast(c.ink, c.bg) >= 4.5 && contrast(c.hit, c.bg) >= 3 && contrast(c.onHit, c.hit) >= 4.5 && contrast(c.soft, c.bg) >= 3, `${main} ${i} ${turn} ${JSON.stringify(c)}`); }
});
test("a voice never plays over an empty screen, and every style can draw every scene", () => {
  for (let i = 0; i < 12; i++) {
    const v = base([item("1-0", "one two three", { key: "two", zoom: "punch" }), item("1-1", "four five six"), item("1-2", "seven eight")]); v.clips = [{ ...clips()[0], voice: { name: "", text: "" } }];
    const rows = [{ line: "1-1", text: "a", value: "1/200", mark: "good" }, { line: "1-1", text: "b", value: "me", mark: "bad" }];
    for (const kind of ["draw", "chat", "list", "compare", "dots", "count", "words"]) {
      v.scenes = [{ from: "1-1", to: "1-1", kind, title: "T", rows, art: '<circle cx="9" cy="9" r="4"/>', turn: true, full: true }];
      const L = V.layout(v), all = V.fillScenes(v, L, startLook(i)); assert.deepEqual(all.flatMap((x: any) => [x.from, x.to]), ["1-0", "1-0", "1-1", "1-1", "1-2", "1-2"]);
      const made = V.pages(v, brand, L, "", startLook(i)); assert.ok(made.files["s2.html"] && made.files["end.html"] && true); assert.doesNotMatch(Object.entries(made.files).map(([f, t]) => `${kind} ${i} ${f} ${(/.{60}(?:NaN|undefined).{20}/.exec(t as string) ?? [""])[0]}`).join("|"), /NaN|undefined/);
      assert.ok(V.pickHits(made.hits, "none").length === 0 && V.pickHits(made.hits, "each").every((x, k, a) => !k || x.t - a[k - 1].t >= 0.16));
    }
  }
});
test("a voice flows evenly, in a speed a listener accepts, with pauses that follow the meaning", () => {
  const text = "Is this really the cheap one?\nYes, it is the cheap one for every shop here, and it stays. Look? No. One more line follows after this.", L = A.voiceLines(text); let at = 0;
  const lines = L.map((t: string, i: number) => { const d = t.length * (i % 2 ? 0.085 : 0.06), x = { s: at, e: at + d, text: t }; at += d + 0.57; return x; });
  const f = A.flow(lines, text, 3.2); assert.ok(f.every((x: any) => x.speed >= 0.88 && x.speed <= 1.25)); assert.equal(f.at(-1)!.gap, 0);
  assert.ok(f[0].gap > f[1].gap); assert.ok(new Set(f.map((x: any) => x.gap)).size >= 3); // a new thought gets more air than a comma
  const len = (p: any) => A.flow(lines, text, 3.2, p).reduce((a: number, x: any) => a + (x.e - x.s) / x.speed + x.gap, 0); assert.ok(len("calm") > len("auto") && len("auto") > len("quick"));
});
test("a voice is listened to in short pieces of whole lines, and no line is left out", async () => {
  const { pieces } = await import("../src/hear.ts"), L = [2, 3, 3, 3, 12, 1, 1, 1, 1, 1].reduce((a: any[], d) => { const s = a.at(-1)?.e ?? 0; return [...a, { s, e: s + d, text: "x" }]; }, []), g = pieces(L);
  assert.deepEqual(g.flat(), L.map((_: any, i: number) => i)); assert.ok(g.every((x) => x.length === 1 || (x.length <= 4 && L[x.at(-1)!].e - L[x[0]].s <= 9))); assert.deepEqual(pieces([]), []);
});
test("a new take of one line takes only its own place, and later lines move with it", () => {
  const L = [{ s: 0, e: 1 }, { s: 1.5, e: 2.5 }, { s: 3, e: 4 }], x = A.splice(L, 1, 4.2, 2);
  assert.deepEqual(x.lines[0], L[0]); assert.ok(x.a >= 1 && x.a <= 1.5 && x.z >= 2.5 && x.z <= 3); assert.ok(Math.abs(x.lines[1].e - x.lines[1].s - 2) < 1e-9);
  assert.ok(x.lines[1].s > L[0].e && x.lines[2].s > x.lines[1].e); assert.ok(Math.abs(x.lines[2].s - L[2].s - (x.length - 4.2)) < 1e-9);
  const first = A.splice(L, 0, 4.2, 1), last = A.splice(L, 2, 4.2, 1); assert.equal(first.a, 0); assert.equal(last.z, 4.2); assert.ok(last.length > last.lines[2].e);
});
test("a speaker's name before the quotes is understood, and words on screen are not spoken", () => {
  const s = 'SCRIPT\nOne person speaks.\n\n0-4s\n[Sheet scrolls. On "So", cut to your face.]\nYou: "We got leads. So how many paid?"\nOn screen, to the end: one line, "His leads".\nOn screen: "Paid?" big. Below it: "Tell me".\nOn screen: "Paid?"\nSmall label: "customers"\n[Closer]\nYou (quietly): "No bill, right?" [nods]\n"And the rest?"\n\nSOUND\nYou: "not this"';
  assert.equal(A.spoken(s), "We got leads. So how many paid?\nNo bill, right?\nAnd the rest?");
  const two = A.spoken('SCRIPT\nGuard: "Yes?"\nOn screen: "Gate 2"\nVisitor: "Hello."\n\nSOUND\nx'); assert.equal(two, "GUARD: Yes?\nVISITOR: Hello."); assert.deepEqual(A.rolesOf(two), ["GUARD", "VISITOR"]);
  assert.equal(A.spoken('SCRIPT\nमालिक: "कौन?"\nग्राहक: "मैं।"\n\nSOUND\nx'), "कौन?\nमैं।", "names the voice step cannot use are never read aloud");
});
test("a scene gives every person their own turns, and a held silence stays", () => {
  const s = "SCRIPT\nOne man plays both.\n[0-2s, stall]\nHELPER: Koi bhi chalegi.\n[2-3s, he writes]\n[3-5s, stall]\nHELPER: Kaam hai kya?\n[5-6s, office]\nOWNER: Bhai, nahi! Bas.\n[The word appears]\n\nSOUND\nx", t = A.spoken(s);
  assert.equal(t, "HELPER: Koi bhi chalegi.\n...\nHELPER: Kaam hai kya?\nOWNER: Bhai, nahi! Bas."); assert.deepEqual(A.rolesOf(t), ["HELPER", "OWNER"]);
  assert.deepEqual(A.turnsOf(t), [{ who: "HELPER", lines: ["Koi bhi chalegi.", "Kaam hai kya?"] }, { who: "OWNER", lines: ["Bhai, nahi!", "Bas."] }]);
  assert.doesNotMatch(A.unnamed(t), /HELPER|OWNER/); assert.deepEqual(A.turnsOf("Only words. FREE: yes"), []); assert.equal(A.unnamed("Plain words."), "Plain words.");
  let at = 0; const L = A.turnsOf(t).flatMap((x: any) => x.lines).map((text: string) => { const x = { s: at, e: at + 1, text }; at += 1.4; return x; }), f = A.flow(L, A.unnamed(t), 3); assert.ok(f[0].gap >= 0.4 && f[1].gap < 0.3);
  const T = A.turnsOf(t).flatMap((x: any) => x.lines.map((text: string) => ({ text, who: x.who }))).map((x: any, i: number) => ({ ...x, s: i * 1.6, e: i * 1.6 + 1.2 })), q = A.flow(T, A.unnamed(t), 3); assert.ok(q[0].gap >= 0.4 && q[1].gap < 0.2 && q.every((x: any) => x.speed <= 1.3));
});
test("a drawing can wait for one word, so a joke is not shown before it is said", async () => {
  const { moment } = await import("../src/scenes.ts"), L = [{ id: "2-7", text: "Bhaiya, helper ki vacancy hai?", key: "", zoom: "none", s: 8, e: 10, words: [8, 8.5, 9, 9.2, 9.8] }];
  assert.equal(moment(L, "2-7", 6), 2); assert.ok(Math.abs(moment(L, "2-7:VACANCY?", 6)! - 3.2) < 1e-9); assert.equal(moment(L, "2-7:nothing", 6), 2); assert.equal(moment(L, "9-9:x", 6), null);
  const big = art(`<g>${'<circle class="ink" cx="90" cy="90" r="40"/>'.repeat(30)}</g>`, "x", { enter: "draw" } as any, () => 0, 4)!; assert.ok(Math.max(...big.js.map((x) => Number(/,([\d.]+)\);$/.exec(x)?.[1] ?? 0))) < 0.3);
});

const K = await import("../src/studio.ts"), { ICONS } = await import("../src/icons.ts");
test("cards kit: every kind draws in every place, moves only what is there, and shows words as text", () => {
  for (const name in ICONS) assert.match(ICONS[name], /^<(rect|circle|path)/);
  const lines = [{ id: "1-0", text: "one two three", key: "two", zoom: "none", s: 0, e: 1.2, words: [0, 0.4, 0.8] }, { id: "1-1", text: "four five", key: "", zoom: "none", s: 1.2, e: 3, words: [1.2, 2] }];
  for (const kind of K.STUDIO_KINDS) for (const h of [325, 750, 1130]) for (const n of [0, 2, 4]) {
    const rows = Array.from({ length: n }, (_, i) => ({ line: i ? "1-1:five" : "1-0:two", text: "<img src=x>", value: "10", mark: (["none", "key", "bad", "good"] as const)[i], icon: ["none", "phone", "ghost", "bin"][i] }));
    const p = K.studioScene(startLook(1), brand as any, K.floors(brand as any).blue, "s1", { from: "1-0", to: "1-1", kind, title: "A <b>", rows, art: "", turn: false, full: true }, lines, { x: 0, y: 0, w: 900, h }, 0, 3, { photo: "a.png" });
    assert.ok(!p.html.includes("<img src=x>") && !p.html.includes("<b>") || kind === "list", kind); assert.doesNotMatch(p.html + p.css + p.js.join(""), /NaN|undefined|Infinity/, kind);
    for (const j of p.js) { const id = /"#([\w-]+)"/.exec(j)![1]; assert.ok(p.html.includes(`id="${id}"`), `${kind} ${id}`); assert.ok(Number(/,([\d.]+)\);$/.exec(j)![1]) <= 3.01, j); }
  }
});
test("cards kit: words can be read on every background of every brand, and two in a row differ", () => {
  for (const main of ["#003DFB", "#FFD400", "#111111", "#FFFFFF", "#D81E5B", "#7CE9FF"]) for (const f of Object.values(K.floors({ ...brand, main } as any))) { assert.ok(contrast(f.ink, f.bg) >= 4.5, `${main} ${f.name}`); assert.ok(contrast(f.onBox, f.box) >= 3, `${main} ${f.name} box`); assert.ok(contrast(f.box, f.bg) >= 1.8, `${main} ${f.name} box on ground ${f.box} ${f.bg}`); }
  for (const m of ["problem", "answer", "brand", "neutral"]) { const a = K.pickFloor(m, ""); assert.notEqual(K.pickFloor(m, a), a); }
});
test("filmed person: frame and corner move the picture and give it back, grey is only that scene", () => {
  const v = base([item("1-0", "one two three"), item("1-1", "four five six"), item("1-2", "seven eight")]), row = [{ line: "1-1:five", text: "x", value: "", mark: "none", icon: "phone" }];
  v.scenes = [{ from: "1-0", to: "1-0", kind: "phrase", title: "", rows: row, art: "", turn: false, full: false, person: "grey" }, { from: "1-1", to: "1-1", kind: "cards", title: "", rows: row, art: "", turn: false, full: false, person: "frame" }];
  const L = V.layout(v), m = V.pages(v, brand, L, "", startLook(1)); assert.equal(m.grey!.length, 1); assert.ok(m.files["b2.html"] && !m.files["b1.html"]);
  const go = m.files["index.html"].split("\n").filter((x) => x.includes('"#person"')); assert.equal(go.length, 2); assert.match(go[1], /\{x:0,y:0,scale:1,/);
});

const { ACTS } = await import("../src/acts.ts");
test("acted scenes: every one draws with one to four rows, moves only what is there, and ends in time", () => {
  const lines = [{ id: "1-0", text: "one two three four", key: "", zoom: "none", s: 0, e: 4, words: [0, 0.8, 1.6, 2.4] }];
  for (const act of [...ACTS, "ghost"]) for (const h of [325, 1130]) for (const len of [0.8, 2, 5]) for (const n of [1, 2, 4]) for (const value of ["", "100", "0"]) {
    const rows = Array.from({ length: n }, (_, i) => ({ line: `1-0:${["one", "two", "three", "four"][i]}`, text: "<b>Hey", value: i ? value : "100", mark: (["none", "bad", "good", "key"] as const)[i], icon: "none" }));
    const p = K.studioScene(startLook(1), brand as any, K.floors(brand as any).night, "s1", { from: "1-0", to: "1-0", kind: "act", act, title: "Example: x", rows, art: "", turn: false, full: true }, lines, { x: 0, y: 0, w: 920, h }, 0, len, {});
    assert.doesNotMatch(p.html + p.css + p.js.join(""), /NaN|undefined|Infinity|repeat:-/, act); assert.ok(!p.html.includes("<b>Hey"), act);
    for (const j of p.js) { const id = /"#([\w-]+)"/.exec(j)![1]; assert.ok(p.html.includes(`id="${id}"`) || id === "s1-box", `${act} ${id}`); if (len > 1) assert.ok(Number(/,([\d.]+)\);$/.exec(j)![1]) <= len, j); }
  }
});
test("backgrounds: the next one is another colour family where the mood allows it", () => { let b = "glow"; const seen = ["answer", "answer", "answer", "neutral", "neutral"].map((m) => (b = K.pickFloor(m, b))); assert.deepEqual(seen, ["light", "blue", "light", "blue", "light"]); });
test("backgrounds: a long run of problem scenes is never all dark", () => { let b = "glow"; const seen = Array.from({ length: 6 }, () => (b = K.pickFloor("problem", b))); for (let i = 1; i < 6; i++) assert.ok(!(["night", "deep"].includes(seen[i]) && ["night", "deep"].includes(seen[i - 1])), seen.join()); });
test("a direction in brackets inside a spoken line is never read aloud", () => { assert.equal(A.spoken("SCRIPT\nOWNER: Who is this?\nGOOGLE: [from outside] Sir, [smiles] new lead!\n\nSOUND\nx"), "OWNER: Who is this?\nGOOGLE: Sir, new lead!"); });
test("no words in capitals: short forms and spoken letters stay", () => {
  assert.equal(K.calm("MY NUMBER", "This is my number."), "My number"); assert.equal(K.calm("SEO or ROAS?"), "SEO or ROAS?"); assert.equal(K.calm("COUNTED"), "Counted"); assert.equal(K.calm("Meta Ads"), "Meta Ads"); assert.equal(K.calm("₹5,000 for WhatsApp"), "₹5,000 for WhatsApp");
});
test("a title never leaves one word alone on a line", () => {
  assert.deepEqual(K.even("Think of it like this", 19), ["Think of it", "like this"]); assert.deepEqual(K.even("And this lead?", 19), ["And this lead?"]);
});
test("an example phone number is never drawn", async () => {
  const { noPhone } = await import("../src/video.ts");
  assert.equal(noPhone("Phone: 9999999999"), ""); assert.equal(noPhone("+91 98765 43210"), ""); assert.equal(noPhone("₹30,000"), "₹30,000"); assert.equal(noPhone("Cost: 5000"), "Cost: 5000");
});
test("no client starts with, or learns, words in capitals", async () => {
  const { startLook, fixLook } = await import("../src/look.ts");
  for (let i = 1; i < 13; i++) assert.equal(startLook(i).upper, false); assert.equal(fixLook({ ...startLook(1), upper: true }, 1).upper, false);
});

test("cards kit: no scene begins empty, a short value is big, labels stay readable and a number stays after it is said", () => {
  const lines = [{ id: "1-0", text: "Only a few of them paid ₹25", key: "", zoom: "none", s: 0, e: 2.4, words: [0, 0.3, 0.6, 0.9, 1.2, 1.5, 2.1] }];
  const draw = (kind: any, rows: any[], act = "none") => K.studioScene(startLook(1), brand as any, K.floors(brand as any).blue, "s1", { from: "1-0", to: "1-0", kind, act, title: "", rows, art: "", turn: false, full: true }, lines, { x: 80, y: 270, w: 920, h: 1130 }, 0, 2.5);
  const row = (word: string, text: string, value: string, mark = "none", icon = "wallet") => ({ line: `1-0:${word}`, text, value, mark, icon }), when = (p: any, sel: string) => Number(/,([\d.]+)\);$/.exec(p.js.find((j: string) => j.includes(`"#${sel}"`))!)![1]);
  const card = draw("cards", [row("paid", "Customers", "?")]); assert.ok(when(card, "s1-c0") < 0.1); assert.ok(Number(/font-size:(\d+)px[^>]*>\?</.exec(card.html)![1]) > 150);
  assert.ok(when(draw("phrase", [row("paid", "They paid", "")]), "s1-w0-0") < 0.1);
  const crowd = draw("act", [row("Only", "leads", "100"), row("a", "customers", "20", "good")], "crowd"); assert.ok(when(crowd, "s1-l1") - when(crowd, "s1-l0") >= 0.75);
  const count = draw("count", [row("₹25", "each", "₹25", "key")]), lands = count.hits.filter((h) => h.kind === "thud").at(-1)!.t; assert.ok(2.5 - lands >= 1.1, String(lands));
});
test("a voice without the time of its words is noticed, so the video never runs ahead of it", () => {
  const line = (text: string, words: any[]) => ({ s: 0, e: 2, text, words }), clip = (...lines: any[]) => ({ id: 1, name: "AI voice", file: "v.mp4", ready: true, length: 4, lines }) as any, w = [{ t: "Hello", s: 0, e: 1 }];
  assert.equal(V.guessed(clip(line("Hello", w), line("There", []))), true); assert.equal(V.guessed(clip(line("Hello", w), line(" ", []))), false); assert.equal(V.guessed(null), false);
});
test("a quiet part that was shortened moves every later word forward, and nothing else changes", () => {
  const v = base([item("1-0", "one two three"), item("1-1", "four five six")]), was = V.layout(v); v.trims = [{ file: "a.mp4", s: 2.12, e: 2.28 }, { file: "other.mp4", s: 0, e: 9 }]; const L = V.layout(v), d = was.length - L.length;
  assert.equal(L.pieces.length, was.pieces.length + 1); assert.ok(Math.abs(d - 0.16) < 0.04, String(d)); assert.ok(Math.abs(L.placed[0].s - was.placed[0].s) < 0.001); assert.ok(Math.abs(was.placed[1].s - d - L.placed[1].s) < 0.001);
  const a = V.spokenAt(was).flatMap((x) => x.words), z = V.spokenAt(L).flatMap((x) => x.words); a.forEach((t, i) => assert.ok(Math.abs(t - (i > 2 ? d : 0) - z[i]) < 0.001, `word ${i}`));
  assert.ok(Math.abs(L.pieces.reduce((n, p) => n + p.e - p.s, 0) - L.length) < 1e-9); const m = V.sourceAt(L, L.placed[1].s + 0.1)!; assert.ok(Math.abs(m.t - 2.4) < 0.01); assert.equal(m.file, "a.mp4");
  v.trims = []; assert.deepEqual(V.layout(v), was);
});
test("the closing card stands still for its last second, and nothing new is heard on it", () => {
  const v = base([item("1-0", "one two three")]), L = V.layout(v); for (const l of [startLook(1), { ...startLook(1), make: "cards" }] as any[]) { const p = V.pages(v, brand, L, "", l); assert.match(p.files["end.html"], /window\.__timelines\["end"\] = held/); assert.ok(p.hits.every((x) => x.t <= L.length)); }
});
