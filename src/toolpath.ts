// The programs in the app's own folder come before any others on this computer.
import { existsSync, readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const TOOLS = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "tools");
/** The letters of a brand that has no font of its own. */
export const ROOT_FONT = path.join(TOOLS, "../public/fonts/PlusJakartaSans.ttf");
const bin = path.join(TOOLS, "bin");
if (existsSync(bin) && !process.env.PATH?.startsWith(bin)) process.env.PATH = `${bin}:${process.env.PATH ?? ""}`;
// HyperFrames only uses programs inside the app when it is told exactly where they are.
for (const x of ["ffmpeg", "ffprobe"]) if (existsSync(path.join(bin, x))) process.env[`HYPERFRAMES_${x.toUpperCase()}_PATH`] ||= path.join(bin, x);
/** The browser that draws the videos. */
function find(d: string, deep = 0): string | null {
  if (!existsSync(d) || deep > 7) return null; const all = readdirSync(d, { withFileTypes: true }), hit = all.find((e) => e.isFile() && /^(chrome-headless-shell|Google Chrome for Testing)$/.test(e.name)); if (hit) return path.join(d, hit.name);
  for (const e of all) if (e.isDirectory()) { const f = find(path.join(d, e.name), deep + 1); if (f) return f; } return null;
}
export const BROWSER = find(path.join(TOOLS, "chrome"));
/** While the app is being built, HyperFrames keeps the same browser in the home folder. */
export const findBrowser = () => find(path.join(os.homedir(), ".cache/hyperframes/chrome"));
