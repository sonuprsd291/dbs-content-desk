// Putting things away and deleting them. Archive can always be undone; Delete always asks first.
import { act, call, h, toast } from "./common.js";
import { TYPE } from "./calendar.js";

const NAME = { ...TYPE, ref: "Reference", profile: "Profile" };
const LOSE = {
  reel: "The script, shots, video, its copy in Finished and the copies of your clips are deleted.", post: "The words and what was made from them are deleted, with its copy in Finished. A recording goes too when no other post uses it.",
  ref: "What was learned from it one by one is deleted. The playbook stays.", profile: "Its brand, Reels, posts, references and playbook are deleted.",
};
const inHub = (x) => x?.sent && x.sent.status !== "published";
const HUB = "It is still in Marketing Hub and can still be posted from there. Stop it there if you do not want it.";
const send = (what, kind, ids, more) => call(`/api/${what}`, { kind, ids, ...more });
/** Several kinds can be chosen in one list. */
const each = async (what, list, more) => { for (const kind of new Set(list.map((x) => x.kind))) await send(what, kind, list.filter((x) => x.kind === kind).map((x) => x.id), more); };

/** list: [{ kind, id, title, sent }] */
export function putAway(c, list, then) {
  const run = async () => {
    await each("archive", list); await then?.(); await c.refresh(true);
    toast(list.length > 1 ? `${list.length} archived.` : "Archived.", "Undo", act(async () => { await each("archive", list, { back: true }); await c.refresh(true); }));
  };
  return list.some(inHub) ? c.sure("Archive it?", list.length > 1 ? "Some of these are still in Marketing Hub and can still be posted from there." : HUB, "Archive", run) : run();
}
export function erase(c, list, then) {
  const one = list.length === 1, kinds = [...new Set(list.map((x) => x.kind))];
  c.sure(one ? `Delete “${list[0].title}”?` : `Delete these ${list.length}?`, `${kinds.map((k) => LOSE[k]).join(" ")} This cannot be undone. Files in your own folders stay.${list.some(inHub) ? ` ${one ? HUB : "Some are still in Marketing Hub and can still be posted from there."}` : ""}`, "Delete",
    async () => { await each("erase", list); await then?.(); await c.refresh(true); toast(one ? "Deleted." : `${list.length} deleted.`); });
}
export const awayRow = (c, x, then, only) => h("div", { className: "row" }, only ? null : h("button", { className: "btn link", onclick: act(() => putAway(c, [x], then)) }, "Archive"), h("button", { className: "btn link", onclick: () => erase(c, [x], then) }, "Delete"));

export function archiveView(c) {
  const { items, ideas, profiles } = c.s.archive, id = c.s.profile.id, when = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  const back = (fn) => act(async () => { await fn(); await c.refresh(true); toast("It is back."); });
  const row = (x) => h("div", { className: "row off away" }, h("span", { className: "grow" }, x.title || "No title", h("span", { className: "soft small block" }, `${NAME[x.type]}, archived ${when(x.at)}`)),
    h("button", { className: "btn", onclick: back(() => send("archive", x.kind, [x.id], { back: true })) }, "Put back"), h("button", { className: "btn link", onclick: () => erase(c, [x]) }, "Delete"));
  const card = (t, a) => (a.length ? h("section", { className: "card" }, h("h2", null, `${t} (${a.length})`), a.map(row)) : null);
  const none = !items.length && !ideas.length && !profiles.length;
  return [h("p", { className: "soft" }, "Hidden from every page, with all the work kept."),
    none ? h("section", { className: "card empty" }, h("h2", null, "Nothing is archived"), h("p", { className: "soft" }, "Open a Reel, post or reference and press Archive.")) : null,
    card("Content", items.filter((x) => x.kind !== "ref")), card("References", items.filter((x) => x.kind === "ref")),
    ideas.length ? h("section", { className: "card" }, h("h2", null, `Ideas (${ideas.length})`), ideas.map((topic) => h("div", { className: "row off away" }, h("span", { className: "grow" }, topic), h("button", { className: "btn", onclick: back(() => call("/api/archive", { kind: "idea", profile: id, topic, back: true })) }, "Put back")))) : null,
    card("Profiles", profiles)];
}
export const hideIdea = (c, topic) => act(async () => { const b = { kind: "idea", profile: c.s.profile.id, topic }; await call("/api/archive", b); await c.refresh(true); toast("Archived.", "Undo", act(async () => { await call("/api/archive", { ...b, back: true }); await c.refresh(true); })); });
