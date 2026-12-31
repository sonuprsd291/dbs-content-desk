import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
process.env.CONTENT_HUB_DATA = mkdtempSync(path.join(tmpdir(), "content-hub-test-"));
const { FACES, PLACES, castOf, person, placeArt, whoIs } = await import("../src/people.ts"), { STAY } = await import("../src/write.ts");
const scene = (value: string, more = {}) => ({ kind: "people", rows: [{ value }], ...more });

test("a name with a face is read, and an unknown face becomes a calm one", () => {
  assert.deepEqual(whoIs("Owner: shocked"), { name: "owner", woman: false, face: "shocked" });
  assert.equal(whoIs("Asha (woman): happy")!.woman, true); assert.equal(whoIs("His wife: sad")!.woman, true);
  assert.equal(whoIs("Owner: dancing")!.face, "calm"); assert.equal(whoIs(""), null);
});
test("the same person keeps one drawing, two people never share one, and hidden scenes do not count", () => {
  const cast = castOf([scene("Owner: happy"), scene("Agency: proud"), scene("Owner: sad"), scene("Asha (woman): calm"), scene("Ghost: calm", { off: true })]);
  assert.deepEqual(Object.keys(cast), ["owner", "agency", "asha"]); assert.equal(new Set(Object.values(cast)).size, 3);
});
test("every person can be drawn with every face, and nothing is missing in the drawing", () => {
  const b: any = { main: "#003DFB", deep: "#0A1E66", soft: "#EAEFFF" };
  for (let k = 0; k < 6; k++) { const s = person(b, k, `p${k}`, [...FACES]); assert.ok(!/undefined|NaN|\{C\}/.test(s), `drawing ${k}`); for (let i = 0; i < FACES.length; i++) assert.ok(s.includes(`id="p${k}-f${i}"`), `face ${i} of ${k}`); }
});
test("every script is asked for the pain, a reason to finish and a reason to save", () => {
  assert.deepEqual(STAY.map((x) => x.name), ["Something happens by second two", "Whole story", "Pain in the first line", "Reason to finish", "Reason to save"]); assert.equal(STAY.reduce((a, x) => a + x.max, 0), 60);
});
test("every place can be drawn", () => { for (const p of PLACES) assert.ok(!/undefined|NaN/.test(placeArt(p, "#FFE1DC")), p); });
test("a line with only dots in a script is a silence", async () => {
  const { spoken } = await import("../src/voice.ts"); assert.equal(spoken('SCRIPT\nYou: "It was gone."\n...\nYou: "He called them."\n\nSOUND\nnone').split("\n")[1], "...");
});
