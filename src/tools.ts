// Puts the separate programs inside the app's own folder, so that a copy of this folder works on another Mac with the same kind of chip.
// Run: npm run bottles, then npm run tools. FFmpeg and Whisper come from there, built for macOS 26. The rest is copied from this Mac. Nothing is downloaded here.
import { execFileSync } from "node:child_process";
import { chmodSync, copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, realpathSync, renameSync, rmSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { TOOLS } from "./toolpath.ts";

const run = (cmd: string, ...a: string[]) => execFileSync(cmd, a, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const BOTTLES = path.join(TOOLS, "../dist/bottles"); if (!existsSync(BOTTLES)) throw new Error("Run npm run bottles first.");
const only = (d: string) => path.join(d, readdirSync(d)[0]), part = (name: string) => only(path.join(BOTTLES, name));
/** Every library that was fetched for the older macOS, by its name. */
const fetched = new Map(readdirSync(BOTTLES).flatMap((x) => { const d = path.join(part(x), "lib"); return existsSync(d) ? readdirSync(d).filter((f) => f.endsWith(".dylib")).map((f) => [f, path.join(d, f)] as const) : []; }));
const system = (f: string) => f.startsWith("/usr/lib/") || f.startsWith("/System/");
const next = `${TOOLS}.new`, bin = path.join(next, "bin"), lib = path.join(next, "lib");

/** The libraries a program asks for, and the folders where it looks for them. */
function asks(file: string) {
  const self = path.dirname(file), at = (p: string) => p.replace("@loader_path", self).replace("@executable_path", self);
  const paths = [...run("otool", "-l", file).matchAll(/cmd LC_RPATH[\s\S]*?path (.+?) \(offset/g)].map((m) => at(m[1]));
  const names = run("otool", "-L", file).split("\n").slice(1).map((x) => x.trim().split(" (compat")[0]).filter((x) => x && !system(x) && path.basename(x) !== path.basename(file));
  return names.map((name) => { const older = fetched.get(path.basename(name)); if (older) return { name, found: realpathSync(older) }; const all = name.startsWith("@rpath/") ? [...paths, self, path.join(self, "../lib")].map((p) => path.join(p, name.slice(7))) : [at(name)], found = all.find((p) => existsSync(p)); if (!found) throw new Error(`${path.basename(file)} needs ${name}, and it is not on this Mac.`); return { name, found: realpathSync(found) }; });
}
const done = new Set<string>();
/** Copies one file and everything below it, and makes each one look beside itself. */
function take(from: string, to: string, up: string) {
  if (done.has(to)) return; done.add(to);
  const needs = asks(from); copyFileSync(from, to); chmodSync(to, 0o755);
  const change = needs.flatMap(({ name, found }) => { const own = path.basename(name); take(found, path.join(lib, own), "@loader_path"); return ["-change", name, `${up}/${own}`]; });
  if (to.startsWith(lib)) change.push("-id", `@loader_path/${path.basename(to)}`);
  if (change.length) run("install_name_tool", ...change, to);
  run("codesign", "--force", "--sign", "-", to);
}

rmSync(next, { recursive: true, force: true }); mkdirSync(bin, { recursive: true }); mkdirSync(lib);
for (const [x, from] of [["ffmpeg", "ffmpeg"], ["ffprobe", "ffmpeg"], ["whisper-cli", "whisper.cpp"]]) { take(realpathSync(path.join(part(from), "bin", x)), path.join(bin, x), "@loader_path/../lib"); console.log(`${x} is in`); }
take(realpathSync(process.execPath), path.join(bin, "node"), "@loader_path/../lib"); console.log("node is in");
// Whisper loads its engines, such as the one for the graphics chip, from the folder it stands in.
const engines = path.join(part("ggml"), "libexec"); for (const f of readdirSync(engines).filter((x) => /\.(so|dylib)$/.test(x))) take(realpathSync(path.join(engines, f)), path.join(bin, f), "@loader_path/../lib");
const chrome = path.join(os.homedir(), ".cache/hyperframes/chrome"); if (existsSync(chrome)) { cpSync(chrome, path.join(next, "chrome"), { recursive: true, verbatimSymlinks: true }); console.log("the browser that draws the videos is in"); }
// Nothing in it may ask for a newer macOS than the app itself.
for (const d of [bin, lib]) for (const f of readdirSync(d)) { const min = Number(/minos (\d+)/.exec(run("otool", "-l", path.join(d, f)))?.[1] ?? 0); if (min > 26) throw new Error(`${f} needs macOS ${min}.`); }
const old = path.join(TOOLS, "bin", "yt-dlp"); if (existsSync(old)) copyFileSync(old, path.join(bin, "yt-dlp"));
rmSync(TOOLS, { recursive: true, force: true }); renameSync(next, TOOLS);
const size = (d: string): number => readdirSync(d, { withFileTypes: true }).reduce((a, e) => a + (e.isDirectory() ? size(path.join(d, e.name)) : e.isFile() ? statSync(path.join(d, e.name)).size : 0), 0);
console.log(`Ready: ${Math.round(size(TOOLS) / 1e6)} MB in the tools folder.`);
