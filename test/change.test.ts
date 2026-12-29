import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.CONTENT_HUB_DATA = mkdtempSync(join(tmpdir(), "hub-change-"));
const { changeLines } = await import("../src/write.ts"), { jobOf, modelFor } = await import("../src/models.ts"), { setSetting } = await import("../src/db.ts");
const old = "HOOK\nold hook\n\nSCRIPT\nYou: \"One.\"\nYou: \"Two.\"\nCTA\nMessage us.";

test("only the named lines change, whatever order the changes come in", () => {
  assert.equal(changeLines(old, [{ from: 6, to: 6, text: "" }, { from: 2, to: 2, text: "new hook\nsecond line" }]), "HOOK\nnew hook\nsecond line\n\nSCRIPT\nYou: \"One.\"\nCTA\nMessage us.");
});
test("a line number copied into the new text is taken out", () => {
  assert.equal(changeLines(old, [{ from: 2, to: 2, text: "2| new hook" }]).split("\n")[1], "new hook");
});
test("changes that do not fit are refused as a whole", () => {
  for (const bad of [[], [{ from: 0, to: 1, text: "x" }], [{ from: 8, to: 9, text: "x" }], [{ from: 3, to: 2, text: "x" }], [{ from: 1, to: 3, text: "x" }, { from: 3, to: 4, text: "y" }], [{ from: 1.5, to: 2, text: "x" }]]) assert.throws(() => changeLines(old, bad));
});
test("changing scripts and planning shots starts on Sonnet, and the person's choice wins", () => {
  assert.equal(jobOf("revise"), "plan"); assert.equal(jobOf("shots"), "plan"); assert.equal(jobOf("script"), "write");
  assert.match(modelFor("revise").id, /sonnet/); assert.match(modelFor("script").id, /opus/);
  setSetting("model_plan", "claude-opus-5-6"); assert.equal(modelFor("shots").id, "claude-opus-5-6");
});
