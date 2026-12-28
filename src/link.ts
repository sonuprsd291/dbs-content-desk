// The two-way link with Marketing Hub. The Hub cannot reach this computer, so this app calls it every few minutes:
// it tells the Hub what is being made for each linked client, and puts what was asked for there into this calendar.
import { all, insert, one, patch } from "./db.ts";
import { TYPES } from "./content.ts";
import { hubCan, hubOn, refOf, syncTool } from "./hub.ts";
import "./plan.ts"; // adds the day column to posts
import { addReel } from "./reels.ts";

export type Item = { ref: string; kind: string; title: string; stage: "planned" | "making" | "check" | "ready" | "sent" | "posted"; date?: string; link: string };
export type Ask = { id: string; kind: string; topic: string; note: string; date: string | null };

export const reelStage = (r: any): Item["stage"] => r.stage === "posted" ? "posted" : r.hub_sent ? "sent" : r.stage === "idea" ? "planned" : r.stage === "scripted" ? "check" : ["edited", "scheduled"].includes(r.stage) ? "ready" : "making";
export const postStage = (p: any): Item["stage"] => p.status === "posted" ? "posted" : p.status === "plan" ? "planned" : p.hub_sent ? "sent" : p.render !== "ready" ? "making" : p.status === "check" ? "check" : "ready";

/** What the Hub shows: titles, days and states. No scripts, captions or files. Work posted over 60 days ago is left out. */
export function itemsOf(p: any, port: number): Item[] {
  const since = new Date(Date.now() - 60 * 86400_000).toISOString().slice(0, 10), link = (k: string, id: number) => `http://localhost:${port}/go/${k}${id}`;
  const reels = all("SELECT * FROM reels WHERE profile_id=? AND archived='' AND (buffer=0 OR stage='posted') ORDER BY id DESC", p.id).map((r) => ({ ref: refOf(p, "reels", r.id), kind: "reel", title: r.topic, stage: reelStage(r), date: (r.stage === "posted" ? r.posted_at : r.date) || "", link: link("r", r.id) }));
  const posts = all("SELECT * FROM posts WHERE profile_id=? AND status!='dropped' AND archived='' ORDER BY id DESC", p.id).map((x) => ({ ref: refOf(p, "posts", x.id), kind: x.type, title: x.title || x.topic || "Untitled", stage: postStage(x), date: (x.status === "posted" ? x.posted_at : x.due) || "", link: link("p", x.id) }));
  return [...reels, ...posts].filter((x) => x.stage !== "posted" || x.date >= since).slice(0, 300)
    .map(({ date, ...x }) => ({ ...x, title: x.title.slice(0, 200), ...(date ? { date: date.slice(0, 10) } : {}) }));
}

/** One request becomes one planned item. Asked again with the same id, it gives back the item that is already there. */
export function takeAsk(p: any, a: Ask): string | null {
  const id = String(a.id ?? ""), topic = String(a.topic ?? "").trim().slice(0, 200), note = String(a.note ?? "").trim().slice(0, 1000), date = /^\d{4}-\d{2}-\d{2}$/.test(a.date ?? "") ? a.date! : "";
  if (!/^[0-9a-f-]{36}$/i.test(id) || !topic || !(a.kind === "reel" || Object.hasOwn(TYPES, a.kind))) return null;
  for (const t of ["reels", "posts"] as const) { const have = one(`SELECT id FROM ${t} WHERE profile_id=? AND hub_request=?`, p.id, id); if (have) return refOf(p, t, have.id); }
  if (a.kind === "reel") { const made = addReel(p, { topic, notes: note, date }); patch("reels", made, { hub_request: id }); return refOf(p, "reels", made); }
  return refOf(p, "posts", insert("posts", { profile_id: p.id, type: a.kind, theme: "own", topic: note ? `${topic}\n${note}` : topic, title: topic.slice(0, 120), due: date, status: "plan", render: "none", hub_request: id }));
}

let running: Promise<void> | null = null;
/** Every linked client, one after the other. One client's problem does not stop the next. */
export function syncAll(port: number) {
  return (running ??= (async () => {
    if (!hubOn() || !(await hubCan()).sync) return;
    for (const p of all("SELECT * FROM profiles WHERE hub_id!='' AND archived=''")) {
      try {
        const got = await syncTool(p.hub_id, itemsOf(p, port), []), taken: { id: string; ref: string }[] = [];
        for (const a of Array.isArray(got?.requests) ? got.requests as Ask[] : []) { const ref = takeAsk(p, a); if (ref) taken.push({ id: a.id, ref }); }
        if (taken.length) await syncTool(p.hub_id, itemsOf(p, port), taken);
      } catch (e) { console.error("Marketing Hub link", p.id, (e as Error).message); }
    }
  })().catch((e) => console.error("Marketing Hub link", e.message)).finally(() => { running = null; }));
}
