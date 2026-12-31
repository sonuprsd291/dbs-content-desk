// Things made for one video only. Claude describes them with simple shapes, one shape on each line, and the app checks every number before anything is drawn.
import { ICONS } from "./icons.ts";
export type Part = { s: string; c: string; n: number[]; p: number[][]; t: number[] };
export type Own = { name: string; like: string; parts: Part[] };
const COLOUR: Record<string, string> = { main: "a", second: "b", light: "w", dark: "k" }, NEED: Record<string, number> = { box: 6, ball: 4, rod: 6, cone: 5, ring: 5, tube: 1, round: 0, plate: 1 };
const num = (t: string, most = 6) => { const x = Number(t); return t !== "" && Number.isFinite(x) ? Math.max(-most, Math.min(most, x)) : NaN; };
/** One object out of its lines. A line that is not understood is left out. Nothing usable gives null. */
export function readOwn(x: { name: string; like: string; parts: string }): Own | null {
  const name = x.name.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 30), parts: Part[] = []; if (!name || Object.hasOwn(ICONS, name)) return null;
  for (const line of x.parts.split(/\n|;/).slice(0, 60)) {
    const [body, turned = ""] = line.trim().toLowerCase().split(/\s+turn\s+/), w = body.split(/\s+/), s = w[0]; if (!Object.hasOwn(NEED, s)) continue;
    const c = COLOUR[w.find((y) => Object.hasOwn(COLOUR, y)) ?? "main"], p = w.filter((y) => y.includes(",")).slice(0, 40).map((y) => y.split(",").map((z) => num(z))), n = w.slice(1).filter((y) => /^-?[\d.]+$/.test(y)).map((y) => num(y)), t = turned.split(/\s+/).slice(0, 3).map((y) => num(y, 360));
    const wide = s === "tube" ? 3 : 2; if (n.length < NEED[s] || n.some(Number.isNaN) || (["tube", "round", "plate"].includes(s) && (p.length < (s === "plate" ? 3 : 2) || p.some((y) => y.length < 2 || y.length > wide || y.some(Number.isNaN))))) continue;
    parts.push({ s, c, n, p, t: t.length === 3 && !t.some(Number.isNaN) ? t : [] });
  }
  return parts.length ? { name, like: Object.hasOwn(ICONS, x.like) ? x.like : "star", parts } : null;
}
let now: Record<string, Own> = {};
/** The objects of the video that is being drawn. */
export const useOwn = (all: Own[] = []) => { now = Object.fromEntries(all.map((x) => [x.name, x])); };
export const ownOf = (name?: string) => (name && Object.hasOwn(now, name) ? now[name] : undefined);

export const OWN_TEXT = `objects: 4 to 8 things made for this one video, so it looks like no other. Read the script and pick the things that only this story has: the product itself, the tool the person holds, the place, the paper on the desk. Never general signs such as a target, a megaphone, a light bulb or a star. name: one or two words. like: the ready icon that comes closest. parts: the object built from 6 to 24 solid shapes, one on each line, drawn as a clean 3D toy model that everyone knows at a glance. The space is about 3 wide and 3 high around 0 0 0; x goes right, y up, z towards the viewer; the front faces the viewer. Colour is main, second, light or dark: large bodies main or light, details in the others, neighbours never the same colour. Shapes:
box x y z width height depth colour
ball x y z radius colour
rod x y z radiusTop radiusBottom height colour (stands upright)
cone x y z radius height colour
ring x y z radius thickness colour (faces the viewer)
tube thickness colour x,y,z x,y,z x,y,z (a bent pipe through the points, for handles, cables, ribbons)
round colour radius,y radius,y radius,y (an outline from bottom to top, turned around the middle: bottles, cups, bowls, lamps)
plate depth colour x,y x,y x,y (a flat outline with that thickness, for leaves, signs, roofs, cloth)
Any line can end with: turn degreesX degreesY degreesZ. Parts touch or overlap a little, so nothing floats. The first lines are the body, the last ones the details; it is put together in this order on screen. Example, a cup with steam: round light 0,-0.9 0.7,-0.9 0.85,0.5; tube 0.1 light 0.8,0.2,0 1.3,0.1,0 1.2,-0.5,0 0.7,-0.6,0; rod 0 0.45 0 0.78 0.78 0.08 main; tube 0.06 second -0.2,0.8,0 0,1.1,0 -0.2,1.4,0; tube 0.06 second 0.25,0.8,0 0.45,1.1,0 0.25,1.4,0`;
