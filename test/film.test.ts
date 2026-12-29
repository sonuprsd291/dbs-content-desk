import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
// A stand-in for Blender: it draws the picture, and after "bad" is made it also prints an error, yet always ends as if all went well.
const dir = mkdtempSync(path.join(tmpdir(), "content-hub-test-")), blender = path.join(dir, "blender"), bad = path.join(dir, "bad");
writeFileSync(blender, `#!/bin/sh\nfor a in "$@"; do case "$a" in *.json) l="$a";; esac; done\nout=$(sed 's/.*"out":"\\([^"]*\\)".*/\\1/' "$l"); echo picture > "$out"\n[ -e "${bad}" ] && echo "Traceback (most recent call last):" && echo "NameError: arm"\necho "DONE 0"; exit 0\n`); chmodSync(blender, 0o755);
process.env.BLENDER = blender; process.env.CONTENT_HUB_DATA = dir;
const { faceFor } = await import("../src/film.ts"), { fixCast } = await import("../src/cast.ts");
const b: any = { main: "#0A7F5A", accent: "#FFC83D" }, c = fixCast({ people: [{ name: "Asha" }] }), pictures = () => readdirSync(path.join(dir, "cast", "clips")).filter((x) => x.endsWith(".png")).length;

test("a picture with an error inside is refused and not kept, a good one is", async () => {
  assert.ok(existsSync(await faceFor(c.people[0], "happy", "", c, b))); assert.equal(pictures(), 1);
  writeFileSync(bad, ""); await assert.rejects(faceFor(c.people[0], "sad", "", c, b), /could not be filmed.*NameError/); assert.equal(pictures(), 1);
});
