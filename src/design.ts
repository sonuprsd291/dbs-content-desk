import { drawImages, inkOn, lum } from "./media.ts";

type Pic = { f: string; w: number; h: number; solid?: boolean } | null;
export type Brand = { name: string; handle: string; website: string; main: string; dark: string; accent: string; look: string; logo: Pic; logoDark: Pic; font: string };
type Layer = Record<string, any>;

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c: number[]) => "#" + c.map((x) => Math.round(Math.min(255, Math.max(0, x))).toString(16).padStart(2, "0")).join("").toUpperCase();
export const mix = (a: string, b: string, k: number) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * k)); };
export const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** The first colour that can be read on this background. */
export const readable = (on: string, ...tries: string[]) => tries.find((c) => c && contrast(c, on) >= 3) ?? inkOn(on);
export const bright = (on: string, ...tries: string[]) => tries.find((c) => c && contrast(c, on) >= 5) ?? inkOn(on);
export const darkOf = (b: Brand) => b.dark || (contrast(b.main, "#FFFFFF") >= 3.5 ? mix(b.main, "#05070F", 0.72) : "#121316");

/** Two background colours that the same text colour can be read on, whatever the brand colour is. */
export function ground(b: Brand): { a: string; z: string; fg: string } {
  const deep = darkOf(b);
  if (contrast(b.main, "#FFFFFF") >= 3.5) return { a: deep, z: b.main, fg: "#FFFFFF" };
  if (b.dark && contrast(b.dark, "#FFFFFF") >= 4.5) return { a: b.dark, z: mix(b.dark, b.main, 0.16), fg: "#FFFFFF" };
  return { a: b.main, z: mix(b.main, "#FFFFFF", 0.22), fg: "#0E131A" };
}

/** A fact worth showing big: exactly one price, percent or large number in a short line. */
export function bigNumber(text: string) {
  const all = text.match(/₹\s?\d[\d,.]*\s?(?:lakh|crore|k|L|Cr)?\b|\b\d[\d,.]*\s?(?:%|x\b|k\b|lakh\b|crore\b|rupees\b|rupaye\b|\+)/gi) ?? [];
  return all.length === 1 && text.length <= 120 && !/^\d+\.?$/.test(all[0]) ? all[0].trim() : "";
}
/** The word that carries the line: a number, else the longest word. */
export function keyWord(text: string) {
  const w = text.split(/\s+/).map((x) => x.replace(/^["'(]+|["'),.!?:;]+$/g, ""));
  return w.find((x) => /\d/.test(x)) ?? [...w].sort((a, b) => b.length - a.length).find((x) => x.length > 5) ?? "";
}

/** Logo in a box. On a dark background it uses the light version, or sits on a white plate. */
export function logoLayers(b: Brand, dark: boolean, x: number, y: number, maxW: number, maxH: number, center = false, white = false): Layer[] {
  const pic = dark ? b.logoDark ?? b.logo : b.logo;
  if (!pic) return [{ type: "text", x: center ? x - maxW / 2 : x, y: y - 6, w: maxW, h: maxH + 12, text: b.name, size: Math.min(40, maxH * 0.8), minSize: 20, weight: 800, color: dark ? "#FFFFFF" : "#0E131A", valign: "middle", align: center ? "center" : "left" }];
  // Square logos get more height than long ones, so both look the same size.
  if (pic.w / pic.h < 4) { const grow = maxH * 1.6; y -= (grow - maxH) / 2; maxH = grow; }
  const k = Math.min(maxW / pic.w, maxH / pic.h), w = pic.w * k, h = pic.h * k, left = center ? x - w / 2 : x, top = y + (maxH - h) / 2;
  const plate = pic.solid ? !white : dark && !b.logoDark;
  const back = plate ? [{ type: "rect", x: left - 18, y: top - 14, w: w + 36, h: h + 28, radius: 16, color: "#FFFFFF" }] : [];
  return [...back, { type: "image", x: left, y: top, w, h, file: pic.f, fit: "contain", color: "#000000" }];
}

const W = 1080, H = 1350, M = 84;
export function slide(b: Brand, text: string, i: number, n: number, label: string, photo?: string) {
  const cover = i === 0, last = i === n - 1, g = ground(b), deep = darkOf(b), layers: Layer[] = [];
  const full = !!photo && (cover || b.look === "photo"), solid = full || cover || last ? b.look !== "clean" || full : b.look === "bold" && i % 2 === 0;
  let bg = "#FFFFFF", bg2: string | undefined;
  if (full) {
    bg = deep;
    layers.push({ type: "image", x: 0, y: 0, w: W, h: H, file: photo, fit: "cover", color: "#000000" }, { type: "rect", x: 0, y: 0, w: W, h: 420, color: deep, alpha: 0.6, color2: deep, alpha2: 0 }, { type: "rect", x: 0, y: 380, w: W, h: 420, color: deep, alpha: 0, color2: deep, alpha2: 0.9 }, { type: "rect", x: 0, y: 800, w: W, h: H - 800, color: deep, alpha: 0.9 });
  } else if (solid) {
    [bg, bg2] = i % 4 === 2 ? [g.z, g.a] : [g.a, g.z];
    layers.push({ type: "rect", x: 560, y: -160, w: 820, h: 820, radius: 410, color: "#FFFFFF", alpha: 0.06 }, { type: "rect", x: -220, y: 1010, w: 620, h: 620, radius: 310, color: "#FFFFFF", alpha: 0.05 });
  } else {
    layers.push({ type: "rect", x: 0, y: 0, w: W, h: 14, color: b.main }, { type: "rect", x: 700, y: 900, w: 640, h: 640, radius: 320, color: b.main, alpha: 0.05 });
  }
  const worst = full ? deep : solid ? g.z : "#FFFFFF", fg = full ? inkOn(deep) : solid ? g.fg : "#0E131A", light = fg === "#FFFFFF";
  const mark = readable(solid ? worst : "#FFFFFF", b.accent, solid ? "" : b.main);
  layers.push({ type: "text", x: M, y: 72, w: 700, h: 60, text: (label || "").toUpperCase(), size: 28, weight: 800, color: fg, alpha: 0.85, valign: "middle" });
  if (n > 1) for (let k = 0; k < n; k++) layers.push({ type: "rect", x: W - M - (n - k) * 30 + 8, y: 98, w: 22, h: 8, radius: 4, color: k <= i ? mark : fg, alpha: k <= i ? 1 : 0.22 });
  const half = !!photo && !full, top = full ? 640 : half ? 815 : 190, h = (half || full ? 1130 : 1110) - top;
  if (half) layers.push({ type: "image", x: M, y: 170, w: W - M * 2, h: 610, radius: 28, file: photo, fit: "cover", color: "#000000" });
  const big = cover ? "" : bigNumber(text);
  if (big && !half && !full) {
    layers.push({ type: "text", x: M, y: 250, w: W - M * 2, h: 330, text: big, size: 260, minSize: 90, weight: 800, color: solid ? fg : b.main && readable("#FFFFFF", b.main), valign: "bottom" });
    layers.push({ type: "text", x: M, y: 610, w: W - M * 2, h: 460, text, size: 62, minSize: 36, weight: 700, color: fg, underline: mark });
  } else layers.push({ type: "text", x: M, y: top, w: W - M * 2, h, text, size: cover ? 118 : last ? 92 : 76, minSize: 38, weight: cover || last ? 800 : 700, color: fg, valign: full ? "bottom" : half ? "top" : "middle", underline: mark });
  layers.push(...logoLayers(b, light, (light ? !b.logoDark || b.logoDark.solid : b.logo?.solid && solid) && b.logo ? M + 18 : M, 1222, 380, 52, false, !solid));
  const right = b.website || (b.handle ? "@" + b.handle : "");
  if (right) layers.push({ type: "text", x: 560, y: 1222, w: W - M - 560, h: 52, text: right, size: 30, minSize: 18, weight: 600, color: fg, alpha: 0.85, valign: "middle", align: "right" });
  return { w: W, h: H, bg, bg2, layers };
}
/** The same design on a phone screen. Instagram covers the top and bottom, so the words keep to the middle. */
export function frame(s: ReturnType<typeof slide>) {
  const TALL = 1920, d = (TALL - H) / 2;
  const layers = s.layers.map((l) => {
    if (l.x === 0 && l.w === W && l.y === 0) return { ...l, h: l.h === H ? TALL : l.h > 100 ? l.h + d : l.h }; // whole picture, top shade, top line
    if (l.x === 0 && l.w === W && l.y + l.h === H) return { ...l, y: l.y + d, h: l.h + d }; // bottom shade
    return { ...l, y: l.y + d };
  });
  return { ...s, h: TALL, layers };
}
export const renderSlides = (b: Brand, slides: string[], label: string, photos: Record<number, string>, outs: string[], tall = false) => drawImages(slides.map((t, i) => { const s = slide(b, t, i, slides.length, label, photos[i]); return { out: outs[i], ...(tall ? frame(s) : s) }; }), b.font);

/** Only their own words, so the sample shows the real thing. */
export function sampleSlides(p: any, asks: string[]) {
  const first = (s: string) => s.split(/[\n.]/).map((x) => x.trim()).find(Boolean) ?? "";
  return [asks[0] || first(p.niche) || p.name, first(p.pains) || first(p.audience) || first(p.offers) || "Your point goes here", p.cta || first(p.offers) || p.name];
}

/** The closing second of a reel. */
export function endCard(b: Brand, cta: string, out: string) {
  const { a, z, fg } = ground(b), light = fg === "#FFFFFF";
  return { out, w: 1080, h: 1920, bg: a, bg2: z, layers: [
    { type: "rect", x: 480, y: -120, w: 960, h: 960, radius: 480, color: "#FFFFFF", alpha: 0.06 },
    { type: "text", x: 100, y: 560, w: 880, h: 560, text: cta, size: 108, minSize: 48, weight: 800, color: fg, align: "center", valign: "middle" },
    ...logoLayers(b, light, 540, 1200, 560, 84, true),
    ...(b.website || b.handle ? [{ type: "text", x: 100, y: 1330, w: 880, h: 70, text: b.website || "@" + b.handle, size: 40, weight: 600, color: fg, alpha: 0.85, align: "center" }] : []),
  ] };
}
