import { making } from "./db.ts";

// ---------- the person can stop work that is running ----------
const switches = new Map<string, AbortController>();
export class Stopped extends Error { constructor() { super("Stopped."); } }
export const canStop = (key: string) => { const c = new AbortController(); switches.set(key, c); return c; };
export const over = (key: string, c: AbortController) => { if (switches.get(key) === c) switches.delete(key); };
/** Tells everything that belongs to this work to end: the call to Claude, the voice, Blender, the video. */
export const stopWork = (key: string) => { const c = switches.get(key); if (!c || c.signal.aborted) return false; c.abort(new Stopped()); return true; };
/** The switch of the work this code runs in, if it has one. */
export const signalNow = () => switches.get(making.getStore() ?? "")?.signal;
/** Ends here when the person pressed Stop. */
export const goOn = () => { if (signalNow()?.aborted) throw new Stopped(); };
