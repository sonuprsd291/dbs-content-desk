// Follow the music: cuts, captions and cards move to the nearest beat when one is close. Only what is seen moves; no word is ever moved or cut.
/** A beat this near takes a cut with it. */
export const NEAR = 0.12;
/** A cut this close to the start of a word would land on it. */
const WORD = 0.04;
/** Two cuts closer than this would look like a mistake. */
const APART = 0.25;
const FPS = 30, f30 = (x: number) => Math.round(x * FPS) / FPS;

/** Every beat of a video. `song`: how long the song is before it starts over. */
export function gridOf(step: number, first: number, length: number, song = Infinity): number[] {
  const out: number[] = []; if (!(step > 0.1) || !(song > step)) return out;
  for (let from = 0; from < length; from += song) { for (let i = 0; ; i++) { const t = first + i * step; if (t >= song || from + t >= length) break; out.push(from + t); } if (song === Infinity) break; }
  return out;
}
export type Rules = {
  /** When words start. A cut is never moved onto one. */ words?: number[];
  /** Places that cannot move, such as a cut in the voice itself. A moved cut keeps away from them, or lands exactly on them. */ fixed?: number[];
};
/** Where each time goes: old time to new time, both on a frame. What finds no fitting beat stays. The order never changes. */
export function snap(times: number[], grid: number[], length: number, { words = [], fixed = [] }: Rules = {}): Map<number, number> {
  const list = [...new Set(times.map(f30))].sort((a, b) => a - b), out = new Map<number, number>(); let was = 0;
  for (const [i, t] of list.entries()) {
    const to = f30(grid.reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a), Infinity)), before = list[i - 1] ?? 0, after = list[i + 1] ?? length;
    const ok = t > 0.15 && t < length - 0.3 && Math.abs(to - t) <= NEAR + 1e-6 && to - was >= Math.min(APART, t - before) - 1e-6 && after - to >= Math.min(APART, after - t) - 1e-6 && !words.some((w) => Math.abs(w - to) < WORD && Math.abs(w - t) >= 1e-6)
      && !fixed.some((q) => Math.abs(q - to) > 1e-3 && Math.abs(q - to) < APART && !(Math.abs(q - t) > 1e-3 && Math.abs(q - to) >= Math.abs(q - t)));
    was = ok ? to : t; out.set(t, was);
  }
  return out;
}
/** The new time of anything that stood at t. */
export const moved = (m: Map<number, number>, t: number) => { const to = m.get(f30(t)); return to === undefined || to === f30(t) ? t : to; };
