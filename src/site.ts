// Reads the brand from a website: colours, letters and logo. The page is opened in the app's own browser and measured, as a visitor sees it.
// Nothing is changed until the person has looked at it and pressed the button. No Claude credit is used.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { lookup } from "node:dns/promises";
import { mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { isIP } from "node:net";
import os from "node:os";
import path from "node:path";
import { BRAND } from "./brand.ts";
import { one, patch, setSetting, setting } from "./db.ts";
import { kit } from "./media.ts";
import { BROWSER, findBrowser } from "./toolpath.ts";

export type Seen = { c: string; n: number; dark?: boolean };
export type Site = { address: string; colors: string[]; main: string; dark: string; accent: string; logo: { f: string; w: number; h: number; solid?: boolean } | null; font: { name: string; f: string } | null };
const key = (id: number) => `site:${id}`;
export const siteOf = (id: number): Site | null => { const v = setting(key(id)); return v ? JSON.parse(v) : null; };

// ---------- the address ----------
const inside = (ip: string) => /^(0|10|127)\.|^169\.254\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|^::1?$|^f[cd]|^fe80|^::ffff:/i.test(ip);
export function address(text: string): URL {
  let u: URL; try { u = new URL(/^https?:\/\//i.test(text.trim()) ? text.trim() : `https://${text.trim()}`); } catch { throw new Error("Write the address of the website, for example example.com"); }
  if (!/^https?:$/.test(u.protocol) || u.username || u.port || !/\.[a-z][a-z0-9-]+$/i.test(u.hostname) || isIP(u.hostname) || /\.(local|internal|localhost|test|lan|home)$/i.test(u.hostname)) throw new Error("Write the address of the website, for example example.com");
  return u;
}
/** Only websites on the internet, never something on this network. */
async function open(u: URL) { const to = await lookup(u.hostname, { all: true }).catch(() => []); if (!to.length) throw new Error("This website was not found. Check the address and your internet."); if (to.some((x) => inside(x.address))) throw new Error("This address is not a website on the internet."); return u; }

// ---------- what the measurements mean ----------
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const strength = (h: string) => { const v = rgb(h); return Math.max(...v) - Math.min(...v); }, bright = (h: string) => { const [r, g, b] = rgb(h); return (r * 0.299 + g * 0.587 + b * 0.114) / 255; };
const far = (a: string, b: string) => { const x = rgb(a), y = rgb(b); return Math.hypot(...x.map((v, i) => v - y[i])); };
/** The green of a WhatsApp button belongs to WhatsApp, not to the brand. */
const CHAT = ["#25D366", "#1DA851", "#20BD5A", "#128C7E"];
/** The colour used most for buttons and marks is the main one, the deepest used one is the dark one, and a clearly different one is the highlight. */
export function choose(seen: Seen[], logo: string[] = []) {
  const all: Seen[] = []; for (const s of [...seen].sort((a, b) => b.n - a.n)) { const near = all.find((x) => far(x.c, s.c) < 18); if (near) near.n += s.n; else all.push({ ...s }); }
  for (const x of all) if (strength(x.c) > 45 && logo.some((l) => far(l, x.c) < 40)) x.n *= 1.6;
  const strong = all.filter((x) => strength(x.c) > 45 && bright(x.c) > 0.1 && !CHAT.some((g) => far(g, x.c) < 24)).sort((a, b) => b.n - a.n), fromLogo = logo.find((l) => strength(l) > 45);
  const main = strong[0]?.c ?? fromLogo ?? all.find((x) => bright(x.c) < 0.5)?.c ?? "", dark = all.filter((x) => bright(x.c) < 0.24 && x.c !== main && x.c !== "#000000").sort((a, b) => b.n - a.n)[0]?.c ?? "", accent = strong.find((x) => x.c !== main && x.c !== dark && far(x.c, main) > 90 && strength(x.c) > 90 && bright(x.c) > 0.3 && !CHAT.some((g) => far(g, x.c) < 24))?.c ?? "";
  return { main, dark, accent, colors: [...new Set([main, dark, accent, ...strong.map((x) => x.c), ...logo, ...all.map((x) => x.c)].filter(Boolean))].slice(0, 10) };
}
const PLAIN = /^(-apple-system|blinkmacsystemfont|system-ui|ui-.*|sans-serif|serif|monospace|cursive|inherit|initial|arial|helvetica( neue)?|times( new roman)?|georgia|verdana|tahoma|trebuchet ms|courier( new)?|segoe ui|sf pro.*|.*emoji.*|.*icons?.*|font ?awesome.*)$/i;
/** The first real font in a list from a website. Builders hide the name inside their own one. */
export function fontName(list: string) {
  for (const raw of list.split(",")) { const x = raw.trim().replace(/^["']|["']$/g, "").replace(/^_+/, "").replace(/_[0-9a-f]{5,}$/i, "").replace(/_/g, " ").replace(/[ -]?(variable|vf|fallback)\b.*$/i, "").replace(/([a-z])([A-Z])/g, "$1 $2").trim(); if (x && x.length < 50 && !PLAIN.test(x)) return x; }
  return "";
}
/** Google's list of the files of one font: the one with all weights, else the bold one. */
export function fontFile(meta: string) {
  const f = [...meta.matchAll(/fonts\s*\{([^}]*)\}/g)].map((m) => ({ file: /filename:\s*"([^"]+)"/.exec(m[1])?.[1] ?? "", style: /style:\s*"(\w+)"/.exec(m[1])?.[1], w: Number(/weight:\s*(\d+)/.exec(m[1])?.[1] ?? 400) })).filter((x) => x.style === "normal" && /^[\w\[\],.-]+\.ttf$/.test(x.file));
  return f.find((x) => /\[.*wght.*\]/.test(x.file))?.file ?? f.sort((a, b) => Math.abs(a.w - 700) - Math.abs(b.w - 700))[0]?.file ?? "";
}

// ---------- reading ----------
/** Runs inside the page. */
const MEASURE = `(() => {
  const hex = (t) => { const m = /rgba?\\(([\\d.]+), ([\\d.]+), ([\\d.]+)(?:, ([\\d.]+))?\\)/.exec(t); return !m || (m[4] !== undefined && +m[4] < .6) ? "" : "#" + [1,2,3].map((i) => Math.round(+m[i]).toString(16).padStart(2, "0")).join("").toUpperCase(); };
  const add = (m, k, n) => { if (k) m.set(k, (m.get(k) || 0) + n); }, colours = new Map(), heads = new Map(), texts = new Map();
  for (const e of [...document.body.querySelectorAll("*")].slice(0, 6000)) {
    const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue; const s = getComputedStyle(e); if (s.visibility === "hidden" || +s.opacity < .3) continue;
    const bg = hex(s.backgroundColor), own = [...e.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim()), button = e.matches("button,[role=button],input[type=submit],a") && r.height > 24 && r.height < 110 && r.width < 520;
    if (bg) add(colours, bg, button ? 9 : Math.min(8, Math.sqrt(r.width * r.height) / 160));
    for (const g of (s.backgroundImage.match(/rgba?\\([^)]*\\)/g) || []).slice(0, 3)) add(colours, hex(g), 2);
    if (own) { const big = parseFloat(s.fontSize) >= 26 || /^H[1-3]$/.test(e.tagName); add(colours, hex(s.color), big ? 3 : .4); add(big ? heads : texts, s.fontFamily, big ? 2 : 1); }
    if (e.tagName === "path" || e.tagName === "circle") add(colours, hex(s.fill), .3);
  }
  const top = (m) => [...m].sort((a, b) => b[1] - a[1]).map((x) => x[0]), theme = document.querySelector("meta[name=theme-color]")?.content; if (/^#[0-9a-f]{6}$/i.test(theme || "")) add(colours, theme.toUpperCase(), 6);
  const mark = (e) => [e.id, e.getAttribute("class"), e.getAttribute("alt"), e.getAttribute("src"), e.parentElement?.getAttribute("class"), e.closest("a")?.getAttribute("class"), e.getAttribute("aria-label")].join(" ");
  const logos = [...document.querySelectorAll("img,svg")].map((e) => { const r = e.getBoundingClientRect(), t = mark(e), head = !!e.closest("header,nav,[class*=header],[class*=navbar]"), home = (() => { const a = e.closest("a"); return !!a && a.host === location.host && a.pathname === "/"; })(); return { e, r, n: (/logo|brand/i.test(t) ? 4 : 0) + (head ? 2 : 0) + (home ? 3 : 0) + (r.top < 160 ? 1 : 0) }; }).filter((x) => x.r.width >= 24 && x.r.height >= 14 && x.r.height < 260 && x.r.top < 400 && x.n >= 5).sort((a, b) => b.n - a.n);
  const l = logos[0]?.e; let logo = null;
  if (l) { if (l.tagName === "IMG") logo = { src: l.currentSrc || l.src }; else { const c = l.cloneNode(true), r = l.getBoundingClientRect(); c.setAttribute("xmlns", "http://www.w3.org/2000/svg"); c.setAttribute("width", r.width * 4); c.setAttribute("height", r.height * 4); if (!c.getAttribute("viewBox")) c.setAttribute("viewBox", "0 0 " + r.width + " " + r.height); const col = getComputedStyle(l).color; c.setAttribute("color", col); logo = { svg: c.outerHTML.replace(/currentColor/gi, hex(col) || "#000000") }; } }
  return { colours: [...colours].map(([c, n]) => ({ c, n })).sort((a, b) => b.n - a.n).slice(0, 40), heads: top(heads).slice(0, 4), texts: top(texts).slice(0, 3), logo, at: location.href, size: document.body.innerText.length };
})()`;

async function measure(u: URL) {
  const bin = BROWSER ?? findBrowser(); if (!bin) throw new Error("The app's browser is missing. Install Content Desk again.");
  const home = await mkdtemp(path.join(os.tmpdir(), "ch-site-")), chrome = spawn(bin, ["--headless", "--remote-debugging-port=0", "--no-first-run", "--hide-scrollbars", "--mute-audio", "--use-mock-keychain", "--password-store=basic", "--disable-background-networking", "--disable-component-update", "--disable-sync", "--no-default-browser-check", `--user-data-dir=${home}`, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  let ws: WebSocket | undefined, clock: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([new Promise<never>((_, no) => { clock = setTimeout(() => no(new Error("This website takes too long to open. Try again later.")), 50_000); }), (async () => {
      const at = await new Promise<string>((ok, no) => { let t = ""; chrome.stderr.on("data", (d) => { t += d; const m = /ws:\/\/\S+/.exec(t); if (m) ok(m[0]); }); chrome.on("error", no); chrome.on("exit", () => no(new Error("The app's browser did not start."))); });
      ws = new WebSocket(at); await new Promise((ok, no) => { ws!.addEventListener("open", ok); ws!.addEventListener("error", () => no(new Error("The app's browser did not answer."))); });
      let n = 0, loaded = () => {}; const load = new Promise<void>((ok) => { loaded = ok; }), wait = new Map<number, { ok: (x: any) => void; no: (e: Error) => void }>();
      ws.addEventListener("message", (e) => { const m = JSON.parse(String(e.data)), w = wait.get(m.id); if (m.method === "Page.loadEventFired") loaded(); if (w) { wait.delete(m.id); if (m.error) w.no(new Error(m.error.message)); else w.ok(m.result); } });
      const send = (method: string, params: object = {}, sessionId?: string) => new Promise<any>((ok, no) => { const id = ++n; wait.set(id, { ok, no }); ws!.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })); });
      const { targetId } = await send("Target.createTarget", { url: "about:blank" }), { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
      await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false }, sessionId); await send("Page.enable", {}, sessionId);
      const went = await send("Page.navigate", { url: u.href }, sessionId); if (went.errorText) throw new Error("This website could not be opened. Check the address and your internet.");
      await Promise.race([load, new Promise((ok) => setTimeout(ok, 20_000))]); await new Promise((ok) => setTimeout(ok, 1500));
      const r = await send("Runtime.evaluate", { expression: MEASURE, returnByValue: true }, sessionId); if (r.exceptionDetails || !r.result?.value) throw new Error("This website could not be read."); return r.result.value as { colours: Seen[]; heads: string[]; texts: string[]; logo: { src?: string; svg?: string } | null; at: string; size: number };
    })()]);
  } finally { clearTimeout(clock); ws?.close(); chrome.kill(); await new Promise((ok) => (chrome.exitCode === null && chrome.signalCode === null ? chrome.once("exit", ok) : ok(0))); await rm(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }).catch(() => {}); }
}
async function get(u: URL, max: number) {
  let at = u; for (let i = 0; i < 4; i++) { await open(at); const r = await fetch(at, { redirect: "manual", signal: AbortSignal.timeout(20_000) }); if (r.status >= 300 && r.status < 400 && r.headers.get("location")) { at = address(new URL(r.headers.get("location")!, at).href); continue; } if (!r.ok) return null; if (Number(r.headers.get("content-length") ?? 0) > max) return null; const b = Buffer.from(await r.arrayBuffer()); return b.length > max ? null : { b, type: r.headers.get("content-type") ?? "" }; } return null;
}
async function logoOf(id: number, l: { src?: string; svg?: string } | null, base: string) {
  if (!l) return null; const raw = path.join(BRAND, `site-${id}-raw`), out = `site-${id}-${randomBytes(4).toString("hex")}.png`; let file = "";
  try {
    if (l.svg) await writeFile(file = `${raw}.svg`, l.svg.slice(0, 2e6));
    else if (/^data:image\//.test(l.src ?? "")) { const m = /^data:image\/([a-z]+)[^,]*?(;base64)?,(.*)$/s.exec(l.src!); if (!m) return null; await writeFile(file = `${raw}.${m[1] === "jpeg" ? "jpg" : m[1]}`, m[2] ? Buffer.from(m[3], "base64") : decodeURIComponent(m[3])); }
    else { const u = address(new URL(l.src!, base).href), g = await get(u, 8e6); if (!g) return null; await writeFile(file = `${raw}${/svg/.test(g.type) ? ".svg" : /png/.test(g.type) ? ".png" : /webp/.test(g.type) ? ".webp" : /jpe?g/.test(g.type) ? ".jpg" : path.extname(u.pathname).toLowerCase() || ".png"}`, g.b); }
    const j = JSON.parse(await kit("logo", file, path.join(BRAND, out))); return { pic: { f: out, w: j.w, h: j.h, solid: j.solid }, colors: j.colors as string[] };
  } catch { await rm(path.join(BRAND, out), { force: true }); return null; } finally { if (file) await rm(file, { force: true }); }
}
/** Free fonts are taken from Google's own open collection. For a bought font only the name is shown, so nobody uses one without its licence. */
async function fontOf(id: number, name: string) {
  if (!name) return null; const slug = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const dir of ["ofl", "apache", "ufl"]) { const base = `https://raw.githubusercontent.com/google/fonts/main/${dir}/${slug}/`, m = await get(new URL(`${base}METADATA.pb`), 1e6).catch(() => null), file = m && fontFile(m.b.toString("utf8")); if (!file) continue; const g = await get(new URL(base + encodeURIComponent(file)), 12e6).catch(() => null); if (!g) continue; const f = `site-${id}-${randomBytes(4).toString("hex")}.ttf`; await writeFile(path.join(BRAND, f), g.b); return { name, f }; }
  return { name, f: "" };
}
export async function readSite(p: any, text: string, say: (t: string) => void = () => {}) {
  const u = await open(address(text)); say("Opening your website"); const m = await measure(u); await open(address(m.at));
  if (!m.colours.length || m.size < 20) throw new Error("This website shows nothing to read. It may block visitors like this app. Add the colours and logo yourself.");
  say("Finding the logo and the letters"); const name = [...m.heads, ...m.texts].map(fontName).find(Boolean) ?? "", [logo, font] = await Promise.all([logoOf(p.id, m.logo, m.at), fontOf(p.id, name)]);
  await forget(p.id); const got: Site = { address: u.host + u.pathname.replace(/\/$/, ""), ...choose(m.colours, logo?.colors ?? []), logo: logo?.pic ?? null, font }; setSetting(key(p.id), JSON.stringify(got)); return got;
}
/** Puts away what was found and not used. */
export async function forget(id: number) { const x = siteOf(id); setSetting(key(id), ""); for (const f of [x?.logo?.f, x?.font?.f]) if (f) await rm(path.join(BRAND, f), { force: true }); }
/** Saves what the person kept, with their own corrections. */
export async function useSite(p: any, b: any) {
  const x = siteOf(p.id); if (!x) throw new Error("Read the website again first."); const o: Record<string, any> = { website: x.address.slice(0, 80) }, old: string[] = [];
  for (const k of ["color", "dark", "accent"]) { const c = String(b[k] ?? "").toUpperCase(); if (!c) continue; if (!/^#[0-9A-F]{6}$/.test(c)) throw new Error("Pick a colour."); o[k] = c; }
  const keep = async (col: string, f: string, more: object) => { const to = randomBytes(10).toString("hex") + path.extname(f); await rename(path.join(BRAND, f), path.join(BRAND, to)); if (p[col]) old.push(JSON.parse(p[col]).f); o[col] = JSON.stringify({ f: to, ...more }); };
  if (b.logo === true && x.logo) { const { f, ...more } = x.logo; await keep("logo", f, more); o.nologo = 0; } if (b.font === true && x.font?.f) await keep("font", x.font.f, { name: x.font.name });
  o.found = JSON.stringify([...new Set([...x.colors, ...JSON.parse(p.found || "[]")])].slice(0, 12)); patch("profiles", p.id, o); await forget(p.id); for (const f of old) await rm(path.join(BRAND, f), { force: true });
  return one("SELECT * FROM profiles WHERE id=?", p.id);
}
export const isSiteFile = (name: string) => { const m = /^site-(\d+)-[0-9a-f]{8}\.png$/.exec(name); return !!m && siteOf(Number(m[1]))?.logo?.f === name; };
