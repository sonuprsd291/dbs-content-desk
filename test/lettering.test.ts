import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
process.env.CONTENT_HUB_DATA = mkdtempSync(path.join(tmpdir(), "content-hub-letters-"));
const T = await import("../src/lettering.ts"), S = await import("../src/studio.ts"), C = await import("../src/scenes.ts"), V = await import("../src/video.ts"), { startLook } = await import("../src/look.ts"), { WORLDS } = await import("../src/world.ts"), { ROOT_FONT } = await import("../src/toolpath.ts");
const brand: any = { name: "Asha", handle: "", website: "", main: "#003DFB", dark: "", accent: "#FF9E2C", look: "", logo: null, logoDark: null, font: "" }, say = (g: any) => g.words.map((w: any) => w.t).join(" ");
const group = (t: string, s = 0, e = 2, key = "") => ({ s, e, words: t.split(" ").map((x) => ({ t: x, key: x === key })) });

test("captions have one size in each look, 5 to 8 percent high, without feet and with kerning", () => {
  for (const id of Object.keys(WORLDS)) for (const kind of [0, 1, 2]) for (const words of [2, 4, 6]) {
    const css = S.studioCaptions({ ...startLook(1), make: "cards", world: id, kind, words } as any, brand), sizes = [...css.matchAll(/font-size:([\d.]+)px/g)].map((m) => +m[1]);
    assert.equal(new Set(sizes).size, 1, `${id}${kind}`); assert.ok(sizes[0] * 0.69 >= T.CAPS[0] && sizes[0] * 0.75 <= T.CAPS[1], `${id}${kind} ${sizes[0]}`); assert.doesNotMatch(css, /Playfair|Garamond|"Hand"|, ?serif/, `${id}${kind}`); assert.match(css, /font-kerning:normal;text-rendering:geometricPrecision/);
  }
  for (const type of ["weights", "serif", "condensed", "heavy", "hand", "mono"]) { const css = C.captionCss({ ...startLook(1), type, words: 4 } as any, { ink: "#fff", hit: "#fd0", onHit: "#000", bg: "#123" } as any); assert.doesNotMatch(css, /Playfair|"Hand"/, type); assert.equal(new Set([...css.matchAll(/font-size:(\d+)px/g)].map((m) => m[1])).size, 1); }
  const cap = T.capOf(ROOT_FONT); assert.ok(cap > 0.65 && cap < 0.76, String(cap)); assert.equal(T.capOf("/not/there.ttf"), 0.7);
});
test("a long line is made shorter, and without Claude it is split at a comma or a linking word", () => {
  const fits = (t: string) => t.length <= 18, g = group("Leads come in, but nobody buys", 0, 3, "nobody"), two = T.oneLine([g], fits);
  assert.deepEqual(two.map(say), ["Leads come in,", "but nobody buys"]); assert.equal(two[0].e, two[1].s); assert.equal(two[1].e, 3); assert.ok(two[1].words[1].key);
  assert.deepEqual(T.oneLine([g], fits, { [say(g)]: "Leads, nobody buys" }).map(say), ["Leads, nobody buys"]); assert.ok(T.oneLine([g], fits, { [say(g)]: "Leads, nobody buys" })[0].words[1].key, "the strong word stays strong");
  assert.equal(T.oneLine([g], fits, { [say(g)]: "Still much too long for it" }).length, 2, "an answer that does not fit is not used"); assert.deepEqual(T.halve(group("Averyveryverylongsingleword"), fits).length, 1);
  assert.deepEqual(T.halve(group("one two three four five six seven eight nine"), fits).flatMap((x) => x.words).length, 9, "no word is lost");
});
test("a shorter line never changes a number or a not", () => { assert.ok(T.honest("You lost 20 leads in one week", "20 leads lost in a week")); assert.ok(!T.honest("You lost 20 leads in one week", "You lost leads")); assert.ok(!T.honest("You do not need more leads", "You need more leads")); assert.ok(!T.honest("Aapko leads nahi chahiye bhai", "Aapko leads chahiye")); assert.ok(!T.honest("Short", "Longer than it")); });
test("a caption and the words of a scene never arrive together", () => {
  const list = [group("a b", 0, 1), group("c d", 1, 2), group("e f", 2, 2.4), group("g h", 4, 5)], x = T.inTurn(list, [1.1, 2.1, 6]);
  assert.deepEqual(x.map((y) => [y.s, y.still]), [[0, false], [1.4, false], [2, true], [4, false]]); assert.equal(x[0].e, 1.4, "the one before stays until then"); for (const y of x) if (!y.still) for (const b of [1.1, 2.1, 6]) assert.ok(Math.abs(y.s - b) >= T.APART - 1e-6);
});
test("the captions of a video fit on one line", () => { const l = { ...startLook(1), make: "cards", words: 6 } as any, fits = S.capFits(l, brand), text = "Your leads are coming every single day but nobody is really buying", w = text.split(" ").map((t, i) => ({ t, s: i * 0.3, e: i * 0.3 + 0.2 })), src = { s: 0, e: 4, text, words: w }, G = V.capsOf({}, { placed: [{ item: { id: "1-0", text, key: "", zoom: "none", cover: null }, src, s: 0, e: 4 }], length: 4.2 } as any, l, brand); assert.ok(G.every((g) => fits(say(g)))); assert.equal(G.map(say).join(" "), text); });
