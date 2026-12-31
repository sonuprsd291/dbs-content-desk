// Makes a filmed video in one of the fourteen editing styles: takes the pictures apart, finds the person, mixes the sound and draws every picture.
// It all happens on this Mac and costs nothing. The pictures lie in one folder while the video is made and are deleted afterwards.
import { spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, readFile, rm, statfs, writeFile } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { DATA, ROOT } from "./db.ts";
import type { Brand } from "./design.ts";
import { ff, hasSound, kit, probe } from "./media.ts";
import { gridOf } from "./beat.ts";
import { loudOf } from "./verify.ts";
import { BED, RATE, type Stereo, effects, loudness, stepOf, tune, wav } from "./sound.ts";
import { type Beats, type Plan, STYLES, type StyleKey, coloursOf, signs } from "./styles.ts";
import { BROWSER, findBrowser } from "./toolpath.ts";
import type { Video, layout } from "./video.ts";

type Lay = ReturnType<typeof layout>;
const HERE = path.join(ROOT, "src/styles"), n3 = (x: number) => String(Math.max(0, Math.round(x * 1000) / 1000));

// ---------- the sound ----------
/** The instruments of a style, and how loud its music is beside the usual. The notes are always the brand's own. */
const MUSIC: Record<StyleKey, [string, number, number]> = { fast: ["parts", 0, 2], straight: ["glass", 0, -8], build: ["wood", 1, -2], show: ["glass", 1, -2], split: ["stitch", 1, 0], proof: ["fold", 1, -1], cinema: ["glass", 2, -1], diary: ["grown", 1, 0], beat: ["parts", 0, 0], before: ["toy", 1, 0], hands: ["wood", 2, 0], eyes: ["grown", 0, 0], story: ["wood", 2, 0], retro: ["wood", 0, 0] };
const TAU = Math.PI * 2, blank = (s: number): Stereo => ({ l: new Float32Array(Math.ceil(s * RATE)), r: new Float32Array(Math.ceil(s * RATE)) }), chance = (s: number) => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
/** Drums, bass and chords on a steady beat, in the key of the brand. The drums stop where the video slows down. */
export function drums(length: number, stop: number, step: number, seed: number): Stereo {
  const o = blank(length), rnd = chance(seed + 7), low = 2 ** ((((seed * 5) % 7) - 3) / 12), root = [55, 55, 43.65, 49].map((x) => x * low), put = (t: number, len: number, f: (u: number) => [number, number]) => { const s = Math.round(t * RATE); for (let i = 0; i < len * RATE && s + i < o.l.length; i++) { const [l, r] = f(i / RATE); o.l[s + i] += l; o.r[s + i] += r; } };
  for (let b = 0; b * step < stop - 0.01; b++) { const t = b * step, bar = Math.floor(b / 4) % 4;
    put(t, 0.3, (u) => { const v = Math.sin(TAU * (48 * u + 4 * (1 - Math.exp(-u * 38)))) * Math.exp(-u * 11) * 0.8; return [v, v]; }); if (b % 2) put(t, 0.18, (u) => { const x = (rnd() * 2 - 1) * Math.exp(-u * 26) * 0.32 + Math.sin(TAU * 190 * u) * Math.exp(-u * 30) * 0.2; return [x, x]; });
    let p = 0; for (const h of [0, 0.5, 0.75]) put(t + h * step, 0.05, (u) => { const x = rnd() * 2 - 1, y = (x - p) * Math.exp(-u * (h === 0.5 ? 55 : 90)) * (h === 0.5 ? 0.16 : 0.08); p = x; return [y * 0.8, y]; });
    for (const h of b % 4 === 3 ? [0, 0.5, 0.75] : [0, 0.5]) put(t + h * step, 0.22, (u) => { const f = root[bar] * (h === 0.75 ? 1.5 : 1), v = (Math.sin(TAU * f * u) + 0.4 * Math.sin(2 * TAU * f * u) + 0.15 * Math.sin(3 * TAU * f * u)) * Math.exp(-u * 7) * 0.34 * Math.min(1, u * 200); return [v, v]; }); }
  const ch = [[0, 3, 7, 10], [0, 3, 7, 12], [0, 4, 7, 11], [0, 4, 7, 9]]; for (let q = 0; q * 4 * step < length; q++) for (const [j, k] of ch[q % 4].entries()) { const late = q * 4 * step >= stop - 0.01, f = root[q % 4] * 4 * 2 ** (k / 12); put(q * 4 * step + (late ? 0 : step / 2), late ? 2.6 : 0.7, (u) => { const v = (Math.sin(TAU * f * u) + 0.3 * Math.sin(2 * TAU * f * u) * Math.exp(-u * 6)) * Math.exp(-u * (late ? 1.3 : 5)) * 0.075 * Math.min(1, u * 120); return [v * (j % 2 ? 1 : 0.6), v * (j % 2 ? 0.6 : 1)]; }); }
  const tail = 0.6 * RATE, n = o.l.length; for (let i = 0; i < tail && i < n; i++) { o.l[n - 1 - i] *= i / tail; o.r[n - 1 - i] *= i / tail; } return o;
}
/** The quiet running of an old film projector. */
function projector(length: number): Stereo { const o = blank(length), rnd = chance(5); let a = 0; for (let i = 0; i < o.l.length; i++) { const p = ((i / RATE) * 18) % 1; a += 0.35 * (rnd() * 2 - 1 - a); o.l[i] = o.r[i] = Math.exp(-p * 16) * a * 0.5 + Math.exp(-((p + 0.5) % 1) * 22) * a * 0.22 + a * 0.03; } return o; }
/** The time between two beats of a song, and where the first one is. Found from the moments where it gets louder. */
export async function beatOf(file: string): Promise<{ step: number; first: number }> {
  const none = { step: 0.5, first: 0 }, dir = await mkdtemp(path.join(os.tmpdir(), "ch-beat-")), f = path.join(dir, "a.raw");
  try {
    await ff("-t", "40", "-i", file, "-vn", "-ac", "1", "-ar", "11025", "-f", "f32le", f); const b = await readFile(f); return beatIn(new Float32Array(b.buffer, b.byteOffset, Math.floor(b.length / 4)), 11025);
  } catch { return none; } finally { await rm(dir, { recursive: true, force: true }); }
}
export function beatIn(x: Float32Array, rate: number): { step: number; first: number } {
  const hop = Math.round(rate / 100), n = Math.floor(x.length / hop); if (n < 400) return { step: 0.5, first: 0 }; const e = Array.from({ length: n }, (_, i) => { let s = 0; for (let k = i * hop; k < (i + 1) * hop; k++) s += x[k] * x[k]; return Math.log(1e-6 + s / hop); }), up = e.map((v, i) => Math.max(0, v - (e[i - 1] ?? v))), mean = up.reduce((a, v) => a + v, 0) / n, u = up.map((v) => v - mean);
  let best = 50, top = -Infinity; for (let lag = 36; lag <= 80; lag++) { let s = 0; for (const m of [1, 2, 4]) for (let i = 0; i + lag * m < n; i++) s += (u[i] * u[i + lag * m]) / (n - lag * m); s *= Math.exp(-0.5 * (Math.log2(lag / 50) / 0.7) ** 2); if (s > top) { top = s; best = lag; } }
  // Finer than one hundredth: the beat that fits the whole song.
  let step = best, first = 0, high = -Infinity; for (let l = best - 0.6; l <= best + 0.6; l += 0.02) for (let o = 0; o < l; o++) { let s = 0; for (let t = o; t < n; t += l) s += up[Math.round(t)] ?? 0; s /= n / l; if (s > high) { high = s; step = l; first = o; } } return { step: step / 100, first: first / 100 };
}
/** The beats under a video: of the person's own song, or of the brand's tune. None where only the clips themselves are heard. */
export async function beatsFor(k: StyleKey, v: Video, dir: string, seed: number): Promise<Beats | undefined> {
  if (k === "beat") return; const own = v.music && path.join(dir, v.music.file);
  if (own) { const b = await beatOf(own), song = Number((await probe(own).catch(() => null))?.duration) || Infinity; return (length) => gridOf(b.step, b.first, length, song); }
  if ((k === "hands" || k === "eyes") && (await Promise.all(v.clips.map((c) => hasSound(path.join(dir, c.file))))).some(Boolean)) return;
  if (STYLES[k].talk && v.tune === false) return; const [world, kind] = MUSIC[k]; return (length) => gridOf(stepOf(world, kind, seed, length), 0, length);
}
const VOICE = "highpass=f=90,afftdn=nr=10:nf=-40:tn=1,equalizer=f=240:t=q:w=1:g=-1.5,equalizer=f=3200:t=q:w=1.2:g=2,acompressor=threshold=-24dB:ratio=2.6:attack=6:release=130:makeup=2";
async function mixSound(v: Video, dir: string, work: string, plan: Plan, L: Lay | null, brand: { seed: number }, beat: { step: number; first: number }) {
  const all = plan.length + plan.end, args: string[] = [], g: string[] = [], bus: string[] = []; let n = 0; const add = (...a: string[]) => { args.push(...a); return n++; };
  const [world, kind, louder] = MUSIC[plan.style], own = v.music, real = plan.shots.some((x) => x.hear), last = plan.shots.at(-1)!;
  if (L) {
    L.pieces.forEach((p, i) => { const k = add("-ss", n3(p.s), "-t", n3(p.e - p.s), "-i", path.join(dir, p.clip.file)), d = p.e - p.s; g.push(`[${k}:a]aresample=48000,aformat=channel_layouts=stereo,apad=whole_dur=${n3(d)},atrim=0:${n3(d)},afade=t=in:d=0.012,afade=t=out:st=${n3(d - 0.014)}:d=0.014[a${i}]`); });
    g.push(`${L.pieces.map((_, i) => `[a${i}]`).join("")}concat=n=${L.pieces.length}:v=0:a=1,${VOICE},loudnorm=I=-16:TP=-2:LRA=8,aresample=48000,apad=whole_dur=${n3(all)},asplit[vo][duck]`); bus.push("[vo]");
  } else if (real) {
    plan.shots.forEach((x, i) => { const c = v.clips.find((q) => q.id === x.clip)!, d = x.e - x.s, k = add("-ss", n3(x.from), "-t", n3(d), "-i", path.join(dir, c.file)); g.push(`[${k}:a]aresample=48000,aformat=channel_layouts=stereo,apad=whole_dur=${n3(d)},atrim=0:${n3(d)},afade=t=in:d=0.03,afade=t=out:st=${n3(d - (x === last ? 0.4 : 0.04))}:d=${x === last ? 0.4 : 0.04}[a${i}]`); });
    g.push(`${plan.shots.map((_, i) => `[a${i}]`).join("")}concat=n=${plan.shots.length}:v=0:a=1,highpass=f=60,dynaudnorm=f=300:g=11:m=10:p=0.7,apad=whole_dur=${n3(all)}[real]`); bus.push("[real]");
  }
  // Clips without any sound would leave a silent video, so then the brand's tune plays.
  const loud = real ? await Promise.all([...new Set(plan.shots.map((x) => x.clip))].map((id) => hasSound(path.join(dir, v.clips.find((q) => q.id === id)!.file)))) : [], music = real ? !!own || !loud.some(Boolean) : own || v.tune !== false || !L; let under = false;
  if (music) {
    if (own) { const k = add("-stream_loop", "-1", ...(plan.style === "beat" ? ["-ss", n3(beat.first)] : []), "-i", path.join(dir, own.file)); g.push(`[${k}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:${n3(all)},loudnorm=I=${BED}:TP=-3,aresample=48000,afade=t=in:d=0.05,afade=t=out:st=${n3(all - 1.2)}:d=1.2[bed]`); }
    else { const f = path.join(work, "bed.wav"), s = plan.style === "beat" ? drums(all, plan.shots.at(-1)!.s, beat.step, brand.seed) : tune(world, kind, brand.seed, plan.length, plan.end, [{ t: 0, mood: "neutral" }], false); if (plan.style === "beat") { const k = Math.min(10 ** ((BED - loudness(s)) / 20), 1); for (let i = 0; i < s.l.length; i++) { s.l[i] *= k; s.r[i] *= k; } } if (plan.style === "retro") { const p = projector(all); for (let i = 0; i < Math.min(p.l.length, s.l.length); i++) { s.l[i] += p.l[i] * 0.16; s.r[i] += p.r[i] * 0.16; } } await wav(f, s); g.push(`[${add("-i", f)}:a]anull[bed]`); }
    under = true; g.push(L ? `[bed]volume=${louder}dB,highpass=f=90,equalizer=f=2200:t=q:w=1.1:g=-4[soft];[soft][duck]sidechaincompress=threshold=0.06:ratio=2.2:attack=25:release=350[low]` : `[bed]volume=${real ? -8 : 0}dB[low]`); bus.push("[low]");
  }
  if (L && !under) g.push("[duck]anullsink");
  if (plan.hits.length && !real) { const f = path.join(work, "fx.wav"); await wav(f, effects(world, kind, brand.seed, plan.hits, all, true)); g.push(`[${add("-i", f)}:a]volume=${L ? 0 : -3}dB[fx]`); bus.push("[fx]"); }
  g.push(`${bus.join("")}${bus.length > 1 ? `amix=inputs=${bus.length}:duration=first:normalize=0,` : ""}loudnorm=I=-14.5:TP=-1.5:LRA=9,aresample=48000,alimiter=limit=0.84:level=false[o]`);
  await ff(...args, "-filter_complex", g.join(";"), "-map", "[o]", "-t", n3(all), path.join(work, "mix.wav"));
  // One pass is not exact on short music, so the finished mix is measured and brought to its place.
  const at = (await loudOf(path.join(work, "mix.wav"))).lufs; await ff("-i", path.join(work, "mix.wav"), "-af", `${at > -60 ? `volume=${(-14 - at).toFixed(2)}dB,` : ""}aresample=192000,alimiter=limit=0.8:level=false:attack=2:release=60,aresample=48000,apad,atrim=0:${n3(all)}`, "-c:a", "aac", "-b:a", "192k", path.join(work, "sound.m4a"));
}

// ---------- the pictures ----------
const JPG = ["-q:v", "3", "-pix_fmt", "yuvj420p"];
async function each<T>(list: T[], many: number, fn: (x: T) => Promise<unknown>) { const left = [...list]; await Promise.all(Array.from({ length: Math.min(many, left.length) }, async () => { for (let x = left.shift(); x !== undefined; x = left.shift()) await fn(x); })); }
async function takeApart(v: Video, dir: string, work: string, plan: Plan, L: Lay | null) {
  const jobs: (() => Promise<unknown>)[] = plan.shots.map((x) => async () => {
    const to = path.join(work, `x${x.n}`), d = x.e - x.s; await mkdir(to); if (x.still) return ff("-loop", "1", "-framerate", "1", "-t", "1", "-i", x.still, "-frames:v", "1", "-vf", "scale=1600:1600:force_original_aspect_ratio=decrease", ...JPG, path.join(to, "%05d.jpg"));
    const c = v.clips.find((q) => q.id === x.clip)!, slow = x.speed < 0.75 ? ",minterpolate=fps=30:mi_mode=blend" : ""; await ff("-ss", n3(x.from), "-t", n3(d * x.speed + 0.1), "-i", path.join(dir, c.file), "-an", "-vf", `setpts=(PTS-STARTPTS)/${n3(x.speed)}${slow},fps=30,tpad=stop_mode=clone:stop_duration=${n3(d)}`, "-frames:v", String(x.frames), ...JPG, path.join(to, "%05d.jpg"));
  });
  if (L) jobs.unshift(async () => { const to = path.join(work, "m"), files = [...new Set(L.pieces.map((p) => p.clip.file))]; await mkdir(to); await ff(...files.flatMap((f) => ["-i", path.join(dir, f)]), "-filter_complex", `${L.pieces.map((p, i) => `[${files.indexOf(p.clip.file)}:v]trim=${p.s.toFixed(6)}:${p.e.toFixed(6)},setpts=PTS-STARTPTS[v${i}]`).join(";")};${L.pieces.map((_, i) => `[v${i}]`).join("")}concat=n=${L.pieces.length}:v=1:a=0,fps=30,tpad=stop_mode=clone:stop_duration=0.5[o]`, "-map", "[o]", "-frames:v", String(plan.main.n), ...JPG, path.join(to, "%05d.jpg")); });
  await each(jobs, 3, (f) => f());
  // A clip can end a picture early. What is there counts.
  for (const x of plan.shots) { const n = readdirSync(path.join(work, `x${x.n}`)).length; if (!n) throw new Error("One of your extra clips could not be read. Remove it, or add it again."); x.frames = n; }
  if (L) plan.main.n = readdirSync(path.join(work, "m")).length;
}

// ---------- the browser that draws ----------
const TYPE: Record<string, string> = { html: "text/html", js: "text/javascript", json: "application/json", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", svg: "image/svg+xml", ttf: "font/ttf", otf: "font/otf", woff: "font/woff", woff2: "font/woff2" };
const PAGE = `<!doctype html><meta charset="utf-8"><style>*{margin:0}body{background:#000}canvas{display:block}</style><canvas width="1080" height="1920"></canvas><script src="film.js"></script>`;
/** Draws all pictures in several windows at once. Each window fills its own piece of the video, and the pieces are joined without losing anything. */
export async function drawAll(work: string, frames: number, fps: number, step: (part: number) => void) {
  const bin = BROWSER ?? findBrowser(); if (!bin) throw new Error("The browser that draws the videos is missing. Install Content Desk again.");
  const many = Math.max(1, Math.min(4, Math.floor(os.availableParallelism() / 3), Math.ceil(frames / 60))), parts = Array.from({ length: many }, (_, i) => ({ a: Math.floor((frames * i) / many), b: Math.floor((frames * (i + 1)) / many) })); let done = 0, fail: (e: Error) => void = () => {}; const broken = new Promise<never>((_, no) => { fail = no; }); broken.catch(() => {});
  const enc = parts.map((_, i) => { const p = spawn("ffmpeg", ["-hide_banner", "-v", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(fps), "-i", "-", "-vf", "scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-g", "30", "-threads", "3", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", path.join(work, `part${i}.mp4`)], { stdio: ["pipe", "ignore", "pipe"] }); let bad = ""; p.stderr.on("data", (d) => { bad += d; }); p.stdin.on("error", () => {}); const end = new Promise<void>((ok, no) => { p.on("error", no); p.on("exit", (c) => (c ? no(new Error(bad.trim().split("\n").at(-1) || "The video could not be written.")) : ok())); }); end.catch(fail); return { p, end }; });
  const server = http.createServer((q, r) => { void (async () => { const u = decodeURIComponent((q.url ?? "/").split("?")[0]).slice(1), out = /^out\/(\d+)\/(\d+)$/.exec(u);
    if (out && q.method === "POST") { const all: Buffer[] = []; for await (const c of q) all.push(c as Buffer); const e = enc[Number(out[1])]; if (!e.p.stdin.write(Buffer.concat(all))) await Promise.race([new Promise((ok) => e.p.stdin.once("drain", ok)), e.end]); done++; if (done % 15 === 0) step(done / frames); r.writeHead(200).end(); return; }
    if (u === "") { r.writeHead(200, { "content-type": "text/html" }).end(PAGE); return; } const f = u === "film.js" ? path.join(HERE, "film.js") : path.join(work, u); if (u !== "film.js" && !f.startsWith(work + path.sep)) { r.writeHead(404).end(); return; }
    r.writeHead(200, { "content-type": TYPE[path.extname(f).slice(1)] ?? "application/octet-stream" }).end(await readFile(f)); })().catch(() => { if (!r.headersSent) r.writeHead(404); r.end(); }); });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok)); const home = await mkdtemp(path.join(os.tmpdir(), "ch-draw-")), site = `http://127.0.0.1:${(server.address() as any).port}/`;
  const chrome = spawn(bin, ["--headless", "--remote-debugging-port=0", "--no-first-run", "--hide-scrollbars", "--use-mock-keychain", "--password-store=basic", "--disable-background-networking", "--disable-component-update", "--disable-sync", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--no-default-browser-check", `--user-data-dir=${home}`, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  let ws: WebSocket | undefined;
  try {
    const url = await new Promise<string>((ok, no) => { let t = ""; chrome.stderr.on("data", (d) => { t += d; const m = /ws:\/\/\S+/.exec(t); if (m) ok(m[0]); }); chrome.on("error", no); chrome.on("exit", () => { no(new Error("The browser that draws the videos did not start.")); fail(new Error("The browser that draws the videos stopped.")); }); });
    ws = new WebSocket(url); await new Promise((ok, no) => { ws!.addEventListener("open", ok); ws!.addEventListener("error", () => no(new Error("The browser that draws the videos did not answer."))); }); let n = 0; const wait = new Map<number, { ok: (x: any) => void; no: (e: Error) => void }>();
    ws.addEventListener("message", (e) => { const m = JSON.parse(String(e.data)), w = wait.get(m.id); if (w) { wait.delete(m.id); if (m.error) w.no(new Error(m.error.message)); else w.ok(m.result); } }); const send = (method: string, params: object = {}, sessionId?: string) => new Promise<any>((ok, no) => { const id = ++n; wait.set(id, { ok, no }); ws!.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })); });
    await Promise.race([broken, Promise.all(parts.map(async ({ a, b }, i) => {
      const { browserContextId } = await send("Target.createBrowserContext"), { targetId } = await send("Target.createTarget", { url: "about:blank", browserContextId }), { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
      const js = async (t: string) => { const r = await send("Runtime.evaluate", { expression: t, awaitPromise: true, returnByValue: true }, sessionId); if (r.exceptionDetails) throw new Error(`The picture could not be drawn: ${String(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text).split("\n")[0].slice(0, 200)}`); return r.result.value; };
      await send("Page.enable", {}, sessionId); await send("Page.navigate", { url: site }, sessionId); for (let q = 0; ; q++) { if (await js("typeof window.run === 'function'").catch(() => false)) break; if (q > 200) throw new Error("The browser that draws the videos is too slow. Close other programs and try again."); await new Promise((ok) => setTimeout(ok, 50)); }
      await js("ready()"); await js(`run(${i},${a},${b})`); enc[i].p.stdin.end(); await enc[i].end;
    }))]);
  } finally { ws?.close(); chrome.kill(); for (const e of enc) if (e.p.exitCode === null) e.p.kill(); server.closeAllConnections(); server.close(); await new Promise((ok) => (chrome.exitCode === null && chrome.signalCode === null ? chrome.once("exit", ok) : ok(0))); await rm(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }).catch(() => {}); }
  return many;
}

/** The whole video. Returns how long it is. */
export async function filmStyle(o: { v: Video; dir: string; plan: Plan; lay: Lay | null; brand: Brand; seed: number; beat?: { step: number; first: number }; out: string; say?: (t: string) => void }) {
  const { v, dir, plan, brand: b, out, say = () => {} } = o, work = path.join(dir, "drawing"), L = o.lay; plan.end = plan.ad ? 3 : 2.2; const total = plan.length + plan.end, frames = Math.round(total * plan.fps);
  await rm(work, { recursive: true, force: true }); const room = await statfs(DATA), free = room.bavail * room.bsize, need = (plan.main.n + plan.shots.reduce((a, x) => a + x.frames, 0)) * 420_000 + 600e6; if (free < need) throw new Error(`Your Mac is almost full. This video needs ${Math.ceil(need / 1e8) / 10} GB free while it is made. Delete something, then try again.`);
  await mkdir(path.join(work, "keep"), { recursive: true });
  try {
    say("Taking your clips apart"); const sound = mixSound(v, dir, work, plan, L, { seed: o.seed }, o.beat ?? { step: 0.5, first: 0 }); sound.catch(() => {}); await takeApart(v, dir, work, plan, L);
    const cutOut = plan.style === "straight" || plan.style === "proof"; let faces: ([number, number, number, number] | null)[] = []; if (L && !v.clips.some((c) => c.voice)) { say(cutOut ? "Cutting you out of the background" : "Finding your face"); await mkdir(path.join(work, "p")); faces = JSON.parse(await kit("people", path.join(work, "m"), path.join(work, "p"), cutOut ? "1" : "0")).faces; }
    const seen = faces.filter((f) => !!f), mid = (i: number) => seen.map((f) => f[i]).sort((x, y) => x - y)[Math.floor(seen.length / 2)], asked = faces.filter((_, i) => cutOut || i % 3 === 0).length, person = seen.length > asked * 0.4;
    const pic = async (x: Brand["logo"], name: string) => { if (!x || !existsSync(x.f)) return ""; const n = name + path.extname(x.f).toLowerCase(); await copyFile(x.f, path.join(work, "keep", n)); return n; }, light = await pic(b.logo ?? b.logoDark, "logo"), dark = await pic(b.logoDark ?? b.logo, "logo-dark"), own = b.font && existsSync(b.font) ? `brand${path.extname(b.font)}` : ""; if (own) await copyFile(b.font, path.join(work, "keep", own)); await copyFile(path.join(ROOT, "public/fonts/PlusJakartaSans.ttf"), path.join(work, "keep/jakarta.ttf"));
    await writeFile(path.join(work, "plan.json"), JSON.stringify({ ...plan, main: { ...plan.main, faces, person, cut: cutOut && person, usual: seen.length ? [mid(0), mid(1), mid(3)] : [0.5, 0.36, 0] }, c: coloursOf(b), icons: signs(plan, b), font: own, name: b.name, site: b.website || (b.handle ? `@${b.handle}` : ""), logo: light ? { light, dark, plate: !b.logo || !!b.logo.solid, plateDark: !b.logoDark } : null }));
    say("Drawing your video"); const many = await drawAll(work, frames, plan.fps, (x) => say(`Drawing your video, ${Math.min(99, Math.round(x * 100))}%`)); await sound;
    await writeFile(path.join(work, "parts.txt"), Array.from({ length: many }, (_, i) => `file 'part${i}.mp4'`).join("\n")); await ff("-f", "concat", "-safe", "0", "-i", path.join(work, "parts.txt"), "-i", path.join(work, "sound.m4a"), "-map", "0:v", "-map", "1:a", "-c", "copy", "-t", n3(total), "-movflags", "+faststart", out);
    return total;
  } finally { await rm(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
}
