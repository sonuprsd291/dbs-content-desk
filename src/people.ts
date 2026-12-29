// The people of a story, drawn in one simple style: ink, skin and one flat colour. The same name always looks the same in a video.
import { darkOf, mix, type Brand } from "./design.ts";

export const FACES = ["calm", "happy", "proud", "worried", "sad", "angry", "shocked", "tired"] as const;
export type Face = (typeof FACES)[number];
/** "Owner: worried" is who is seen and what the face shows. */
export function whoIs(v: string): { name: string; woman: boolean; face: Face } | null {
  const m = /^\s*([^:]{1,24}?)\s*(?::\s*(\w+))?\s*$/.exec(v); if (!m) return null;
  const f = (m[2] ?? "").toLowerCase(), name = m[1].replace(/\((?:wo)?man\)/i, "").trim().toLowerCase(); return { name, woman: /\(woman\)/i.test(m[1]) || /\b(woman|wife|mother|sister|daughter|girl|lady|madam|aunty)\b/.test(name), face: (FACES as readonly string[]).includes(f) ? (f as Face) : "calm" };
}
/** Who plays in this video and which drawing each one has, in the order of the first appearance. */
export function castOf(scenes: { kind: string; off?: boolean; rows: { value: string }[] }[]) {
  const cast: Record<string, number> = {}, people = scenes.filter((x) => x.kind === "people" && !x.off).flatMap((x) => x.rows.flatMap((y) => whoIs(y.value) ?? [])), women = new Set(people.filter((x) => x.woman).map((x) => x.name)); let m = 0, w = 0;
  for (const x of people) if (!(x.name in cast)) cast[x.name] = women.has(x.name) ? WOMEN[w++ % WOMEN.length] : MEN[m++ % MEN.length];
  return cast;
}
const MEN = [0, 1, 3, 4], WOMEN = [2, 5];

const INK = "#15171E", LINE = `stroke="${INK}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"`;
const SKIN = ["#C98A5B", "#B5764A", "#DDA577", "#A86A40", "#CF9466"];
const eye = (x: number, face: Face) => face === "happy" || face === "proud" ? `<path d="M${x - 15} 176q15-20 30 0" fill="none" ${LINE}/>` : face === "tired" ? `<path d="M${x - 15} 172h30" fill="none" ${LINE}/><path d="M${x - 10} 188q10 7 20 0" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round" opacity=".5"/>` : face === "shocked" ? `<circle cx="${x}" cy="172" r="19" fill="#fff" stroke="${INK}" stroke-width="7"/><circle cx="${x}" cy="172" r="7" fill="${INK}"/>` : `<ellipse cx="${x}" cy="174" rx="9" ry="12" fill="${INK}"/>`;
const BROW: Record<Face, [number, number]> = { calm: [0, 0], happy: [-6, 0], proud: [-10, 0], worried: [-12, 12], sad: [-8, 10], angry: [14, -10], shocked: [-20, -14], tired: [2, 6] }; // height of the inner and the outer end
const brow = (x: number, side: number, face: Face) => { const [i, o] = BROW[face]; return `<path d="M${x - 19 * side} ${143 + i}L${x + 19 * side} ${143 + o}" fill="none" stroke="${INK}" stroke-width="11" stroke-linecap="round"/>`; };
const MOUTH: Record<Face, string> = {
  calm: `<path d="M180 240q20 8 40 0" fill="none" ${LINE}/>`, happy: `<path d="M164 230h72q-4 42-36 42t-36-42z" fill="#fff" ${LINE}/>`, proud: `<path d="M172 238q30 26 62-6" fill="none" ${LINE}/>`, worried: `<path d="M172 246q14-14 28 0t28 0" fill="none" ${LINE}/>`,
  sad: `<path d="M172 254q28-26 56 0" fill="none" ${LINE}/>`, angry: `<path d="M168 236h64v20h-64z" fill="#fff" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/><path d="M190 236v20M211 236v20" stroke="${INK}" stroke-width="5"/>`, shocked: `<ellipse cx="200" cy="250" rx="17" ry="24" fill="#5A1F22" stroke="${INK}" stroke-width="8"/>`, tired: `<path d="M180 248h40" fill="none" ${LINE}/>`,
};
const TALK = `<path d="M170 232q30-12 60 0q0 40-30 40t-30-40z" fill="#5A1F22" ${LINE}/><path d="M182 262q18-14 36 0q-8 8-18 8t-18-8z" fill="#E5706C"/>`;
/** Hair and the one thing by which each person is known at once: moustache, glasses, cap, long hair, beard. */
const OWN: { back?: string; hair: string; more?: string }[] = [
  { hair: `<path d="M112 160c-12-84 38-112 92-110 60 2 96 40 84 110-10-22-16-40-34-52-40 14-84 12-112 4-14 12-22 26-30 48z" fill="${INK}"/>`, more: `<path d="M162 222q20-18 38-6q18-12 38 6q-18 10-38 2q-20 8-38-2z" fill="${INK}"/>` },
  { hair: `<path d="M110 158c-10-70 34-104 90-104s100 34 90 104c-6-20-12-30-22-38-46-4-92-4-136 0-10 8-16 18-22 38z" fill="${INK}"/>`, more: `<g fill="none" stroke="${INK}" stroke-width="8"><rect x="128" y="150" width="60" height="50" rx="16"/><rect x="212" y="150" width="60" height="50" rx="16"/><path d="M188 170q12-8 24 0" fill="none"/></g>` },
  { back: `<path d="M98 170c-10-90 40-124 102-124s112 34 102 124c6 60 10 120-6 160H104c-16-40-12-100-6-160z" fill="${INK}"/>`, hair: `<path d="M112 172c-8-70 30-116 88-116s96 46 88 116c-34-12-68-32-88-66-18 32-48 56-88 66z" fill="${INK}"/>`, more: `<circle cx="200" cy="122" r="6" fill="#C0263A"/>` },
  { hair: `<path d="M116 150c-6-20-4-34 0-44h168c4 10 6 24 0 44l-10-22H126z" fill="${INK}"/><path d="M108 120c0-60 40-84 92-84s92 24 92 84q-92-22-184 0z" fill="{C}" ${LINE}/><path d="M108 120q92-26 184 0q34 6 46 22q-60-14-138-14t-92-8z" fill="{C}" ${LINE}/>` },
  { hair: `<path d="M114 150c-8-60 30-96 86-96s94 36 86 96c-8-24-20-38-40-44-32 8-64 8-92 0-20 6-32 20-40 44z" fill="${INK}"/><path d="M112 196c0 80 40 106 88 106s88-26 88-106c-8 20-20 22-34 18-34-12-74-12-108 0-14 4-26 2-34-18z" fill="${INK}"/>` },
];
OWN.push({ back: `<circle cx="200" cy="40" r="40" fill="${INK}"/>`, hair: `<path d="M110 166c-8-72 32-112 90-112s98 40 90 112c-10-30-26-50-48-58-28 8-56 8-84 0-22 8-38 28-48 58z" fill="${INK}"/>`, more: `<g fill="none" stroke="${INK}" stroke-width="8"><circle cx="158" cy="176" r="31"/><circle cx="242" cy="176" r="31"/><path d="M189 172q11-7 22 0"/></g>` });
/** Where a moment happens, drawn behind the person in quiet colours, so the eye stays on the face. The canvas is 800 by 760 and may be cut at the sides. */
export const PLACES = ["shop", "office", "home", "street", "workshop"] as const;
export type Place = (typeof PLACES)[number];
export function placeArt(where: Place, back: string) {
  const a = mix(back, INK, 0.1), b = mix(back, INK, 0.2), c = mix(back, "#FFFFFF", 0.55), r = (x: number, y: number, w: number, h: number, f = a, q = 8) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}"/>`, o = (x: number, y: number, s: number, f = a) => `<circle cx="${x}" cy="${y}" r="${s}" fill="${f}"/>`;
  const shelf = (x: number, y: number, k: number) => `${r(x, y, 200, 14, b, 4)}${[0, 1, 2, 3].map((i) => (i + k) % 3 ? r(x + 12 + i * 46, y - 62 + ((i + k) % 2) * 14, 34, 62 - ((i + k) % 2) * 14) : o(x + 29 + i * 46, y - 21, 21)).join("")}`;
  const art: Record<Place, string> = {
    shop: `${Array.from({ length: 10 }, (_, i) => `<path d="M${i * 80} 0h80v70a40 40 0 0 1-80 0z" fill="${i % 2 ? c : b}"/>`).join("")}${[250, 390, 530].map((y, i) => shelf(24, y, i) + shelf(576, y, i + 1)).join("")}${r(0, 640, 800, 120, b, 0)}`,
    office: `${r(40, 110, 230, 250, c)}${r(150, 110, 10, 250, a, 0)}${r(40, 230, 230, 10, a, 0)}${r(560, 120, 200, 150, c)}${[0, 1, 2, 3].map((i) => r(588 + i * 40, 240 - i * 24, 24, 20 + i * 24, b, 3)).join("")}${r(590, 420, 150, 240, a)}${[450, 520, 590].map((y) => r(640, y, 50, 12, b, 5)).join("")}${r(0, 650, 800, 110, b, 0)}`,
    home: `${r(50, 90, 190, 230, c)}<path d="M40 80h70v250q-60-20-70-90zM250 80h-70v250q60-20 70-90z" fill="${a}"/>${r(590, 130, 130, 160, c)}${o(655, 195, 34)}<path d="M600 380h110l30 90H570z" fill="${b}"/>${r(648, 470, 14, 180, b, 0)}${r(20, 500, 230, 160, a, 40)}${r(0, 650, 800, 110, b, 0)}`,
    street: `${[[0, 190, 150], [140, 90, 130], [540, 130, 130], [660, 230, 150]].map(([x, y, w], k) => `${r(x, y, w, 520, k % 2 ? a : mix(back, INK, 0.06), 4)}${[0, 1, 2, 3].map((i) => r(x + 24, y + 40 + i * 80, 32, 42, c, 4) + r(x + 78, y + 40 + i * 80, 32, 42, c, 4)).join("")}`).join("")}${o(400, 110, 46, c)}${r(0, 640, 800, 120, b, 0)}${[0, 1, 2, 3].map((i) => r(30 + i * 210, 694, 110, 12, c, 4)).join("")}`,
    workshop: `${r(30, 110, 250, 210, c)}${[0, 1, 2, 3].map((i) => r(56 + i * 54, 140, 14, 100 - (i % 2) * 24, b, 6) + o(63 + i * 54, 250 - (i % 2) * 24, 18)).join("")}${r(570, 120, 200, 260, a)}${r(590, 140, 75, 220, c)}${r(675, 140, 75, 220, c)}${r(20, 450, 240, 24, b)}${r(44, 474, 20, 180, a, 0)}${r(216, 474, 20, 180, a, 0)}${r(580, 500, 190, 150, a)}${r(600, 460, 150, 34, b)}${r(0, 650, 800, 110, b, 0)}`,
  };
  return `<svg viewBox="0 0 800 760" preserveAspectRatio="xMidYMax slice" width="100%" height="100%" style="position:absolute;inset:0;display:block">${art[where]}</svg>`;
}
/** One person from the chest up on a canvas of 400 by 480. Every face that is needed lies on top of the others, so it can change at a word. */
export function person(b: Brand, k: number, gid: string, faces: Face[]) {
  const o = OWN[k % OWN.length], skin = SKIN[k % SKIN.length], shirt = [b.main, "#F5B83D", "#D8486B", mix(b.main, "#FFFFFF", 0.55), "#2F9E77", "#8A5BD1"][k % 6], beard = k % OWN.length === 4;
  const mouth = (m: string) => (beard ? `<ellipse cx="200" cy="250" rx="42" ry="27" fill="${skin}"/>${m}` : m);
  return `<svg viewBox="0 0 400 480" width="100%" height="100%" style="display:block;overflow:visible"><g id="${gid}-body"><path d="M30 490c0-96 50-130 118-140h104c68 10 118 44 118 140z" fill="${shirt}" ${LINE}/><path d="M150 348l50 62 50-62" fill="${mix(shirt, "#FFFFFF", 0.75)}" ${LINE}/></g>
<g id="${gid}-head">${o.back ?? ""}<path d="M166 280h68v66q-34 30-68 0z" fill="${mix(skin, "#000000", 0.14)}" ${LINE}/><circle cx="108" cy="182" r="20" fill="${skin}" ${LINE}/><circle cx="292" cy="182" r="20" fill="${skin}" ${LINE}/><path d="M110 150c0-60 40-90 90-90s90 30 90 90v60c0 60-44 92-90 92s-90-32-90-92z" fill="${skin}" ${LINE}/>${o.hair.replaceAll("{C}", darkOf(b))}
${faces.map((f, i) => `<g id="${gid}-f${i}" style="opacity:${i ? 0 : 1}">${brow(158, -1, f)}${brow(242, 1, f)}${eye(158, f)}${eye(242, f)}<g id="${gid}-m${i}">${mouth(MOUTH[f])}</g></g>`).join("")}<path d="M200 184q-12 22 2 26" fill="none" stroke="${mix(skin, "#000000", 0.45)}" stroke-width="7" stroke-linecap="round"/>${o.more ?? ""}<g id="${gid}-talk" style="opacity:0">${mouth(TALK)}</g></g></svg>`;
}
