import { inkOn, lum } from "./media.ts";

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
