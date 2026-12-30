// Fetches FFmpeg and Whisper, with every library they need, and the two libraries of Node that this Mac only has for its own macOS, as Homebrew builds them for an older macOS. So the app also opens there, not only on the macOS it was built on.
// Run: npm run bottles, then npm run tools. Homebrew on this Mac is not changed. Every file is checked against its published fingerprint.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { TOOLS } from "./toolpath.ts";

const TAG = "arm64_tahoe", to = path.join(TOOLS, "../dist/bottles"), seen = new Map<string, any>(); // tahoe is macOS 26
rmSync(to, { recursive: true, force: true }); mkdirSync(to, { recursive: true });
async function look(name: string) {
  if (seen.has(name)) return; seen.set(name, null);
  const r = await fetch(`https://formulae.brew.sh/api/formula/${name}.json`); if (!r.ok) throw new Error(`${name} was not found.`);
  const j: any = await r.json(); seen.set(name, j); await Promise.all(j.dependencies.map(look));
}
await Promise.all(["ffmpeg", "whisper.cpp", "sqlite", "zstd"].map(look)); let sum = 0;
await Promise.all([...seen].map(async ([name, j]) => {
  const f = j.bottle.stable.files[TAG] ?? j.bottle.stable.files.all; if (!f) throw new Error(`${name} has no build for this macOS.`);
  const r = await fetch(f.url, { headers: { authorization: "Bearer QQ==" } }); if (!r.ok) throw new Error(`${name} could not be fetched (${r.status}).`);
  const b = Buffer.from(await r.arrayBuffer()); if (createHash("sha256").update(b).digest("hex") !== f.sha256) throw new Error(`${name} did not arrive unchanged.`);
  const z = path.join(to, `${name}.tar.gz`); writeFileSync(z, b); execFileSync("tar", ["-xzf", z, "-C", to]); rmSync(z); sum += b.length; console.log(name, j.versions.stable);
}));
console.log(`Ready: ${seen.size} parts, ${Math.round(sum / 1e6)} MB.`);
