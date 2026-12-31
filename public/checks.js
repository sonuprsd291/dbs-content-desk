// What was found in a finished video, the seconds in which little happens, and the backup.
import { act, call, h, pickFolder, toast } from "./common.js";

const NAME = { frames: "Pictures are missing", stutter: "The movement stutters", colour: "Colours are not marked", loud: "Loudness", sound: "Sound", start: "Slow start online", length: "Lengths differ", still: "The closing card moves" };
const mmss1 = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;
const open = (r) => (r?.problems ?? []).filter((x) => !r.kept?.includes(x.code));
export const isOpen = (r) => open(r).length > 0;
/** The findings with one fix for all of them, or keep them. */
function findings(r, busy, fix, keep) {
  const list = open(r), again = list.some((x) => x.fix === "make");
  return [h("h2", null, list.length === 1 ? "One thing to fix" : `${list.length} things to fix`), list.map((x) => h("div", { className: "note" }, h("span", null, h("b", null, NAME[x.code] ?? x.code), h("span", { className: "soft small block" }, `${x.why} (${x.where})`)))),
    h("div", { className: "row" }, h("button", { className: "btn", disabled: busy, onclick: act(fix) }, again ? "Make it again" : "Fix it"), h("button", { className: "btn link", disabled: busy, onclick: act(keep) }, "Keep anyway")),
    h("p", { className: "soft small" }, again ? "The video is drawn again, which takes a few minutes. No Claude credit is used." : "Only the file is written again. The pictures stay as they are.")];
}
const KIND = { dead: "Nothing happens", flat: "The picture stays the same", rushed: "Too fast to read" };
/** For a Reel: `to` sends a request to its video and shows the new state. */
export function reelChecks(c, r, busy, to) {
  const v = r.video, weak = (v.weak ?? []).map((x, n) => ({ ...x, n })).filter((x) => !x.kept), posted = r.stage === "posted"; if (v.stale || posted) return null;
  if (!v.report) return h("section", { className: "card", id: "checks" }, h("h2", null, "Not checked yet"), h("p", { className: "soft" }, "The app looks at the finished file: movement, colours, loudness and the closing card. It costs nothing."), h("div", { className: "row" }, h("button", { className: "btn", disabled: busy, onclick: act(to({ look2: true })) }, "Check this video")));
  const jump = (t) => () => { const p = document.querySelector("video.player"); if (!p) return; p.currentTime = Math.max(0, t - 0.5); p.scrollIntoView({ block: "center" }); void p.play().catch(() => {}); };
  const answer = (x, how, label) => h("button", { className: how === "keep" ? "btn link" : "btn", disabled: busy, onclick: act(to({ weak: x.n, answer: how })) }, label);
  const moments = weak.length ? [h("h2", null, weak.length === 1 ? "One weak moment" : `${weak.length} weak moments`), h("div", { className: "moments", role: "group", ariaLabel: "Where they are in the video" }, weak.map((x) => h("button", { className: x.kind, ariaLabel: `Play from ${mmss1(x.s)}`, title: `${mmss1(x.s)} ${KIND[x.kind]}`, style: { left: `${(x.s / v.length) * 100}%`, width: `${Math.max(1.5, ((x.e - x.s) / v.length) * 100)}%` }, onclick: jump(x.s) }))),
    weak.map((x) => h("div", { className: "note moment" }, h("span", null, h("button", { className: "name", onclick: jump(x.s) }, `${mmss1(x.s)}  ${KIND[x.kind]}`), h("span", { className: "soft small block" }, x.why)), h("span", { className: "row" }, x.trim ? answer(x, "shorten", "Shorten") : null, x.line ? answer(x, "card", "Add a card here") : null, answer(x, "keep", x.kind === "rushed" ? "Keep it" : "Keep as a rest")))),
    weak.some((x) => x.trim || x.line) ? h("p", { className: "soft small" }, "Shorten and Add a card make the video again. No Claude credit is used.") : null] : null;
  if (!isOpen(v.report) && !moments) return h("p", { className: "ok", id: "checks" }, v.report.ok ? "Checked: movement, colours, sound and ending are right." : "Checked. You kept it as it is.");
  return h("section", { className: "card", id: "checks" }, isOpen(v.report) ? findings(v.report, busy, to({ fixProblems: true }), to({ keepProblems: true })) : null, moments);
}
/** For a post with a video. */
export function postChecks(c, p) {
  if (!isOpen(p.report) || p.render !== "ready") return null; const to = (what) => async () => { await call(`/api/posts/${p.id}/${what}`, {}); await c.refresh(true); };
  return h("div", { className: "field" }, findings(p.report, !!c.s.jobs[`post:${p.id}`]?.busy, to("fixreport"), to("keepreport")));
}

const when = (t) => { const d = new Date(t), days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5), at = d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }); return days <= 0 ? `today, ${at}` : days === 1 ? `yesterday, ${at}` : `${days} days ago`; };
export const backupLine = (b) => (!b.folder ? "No backup yet" : b.last ? `Last backup: ${when(b.last)}` : "The first backup is being made");
const askFolder = async (after) => { const to = await pickFolder("Folder for your backup"); if (!to) return; const x = await call("/api/settings/backup", to); if (x.cancelled) return; await after(); toast("Your backup is being made."); };
/** One line on Home, and a warning when nothing was saved for three days. */
export function backupHome(c) {
  const b = c.s.backup; if (!b.late && !b.error) return h("p", { className: "soft small" }, backupLine(b));
  return h("section", { className: "card" }, h("h2", null, b.folder ? "Your backup needs you" : "Your work has no backup"), h("p", { className: "soft" }, b.error || (b.folder ? `${backupLine(b)}.` : "Everything is only on this Mac. Choose a folder, best on another disk, and the app copies it there every night.")),
    h("div", { className: "row" }, h("button", { className: "btn", onclick: b.folder ? () => c.go("settings/backup") : act(() => askFolder(() => c.refresh(true))) }, b.folder ? "Open backup" : "Choose a folder")));
}
export function backupCard(s, redo) {
  const b = s.backup, busy = !!s.jobs.backup?.busy;
  return h("section", { className: "card" }, h("h2", null, "Backup"), h("p", { className: "soft" }, "Every night the app copies your work to this folder. Only what changed is copied. Your keys are not in it."),
    b.folder ? [h("p", { style: { overflowWrap: "anywhere" } }, h("b", null, b.folder)), busy ? h("p", { className: "busy", role: "status" }, "Making the backup") : h("p", { className: b.late ? "warn" : "soft" }, backupLine(b))] : null, b.error ? h("p", { className: "err", role: "alert" }, b.error) : null,
    h("div", { className: "row" }, b.folder ? h("button", { className: "btn", disabled: busy, onclick: act(async () => { await call("/api/settings/backup", { now: true }); await redo(); }) }, "Back up now") : null, h("button", { className: b.folder ? "btn link" : "btn", disabled: busy, onclick: act(() => askFolder(redo)) }, b.folder ? "Choose another folder" : "Choose a folder"), b.folder ? h("button", { className: "btn link", disabled: busy, onclick: act(async () => { await call("/api/settings/backup", { off: true }); await redo(); }) }, "Turn off") : null),
    h("p", { className: "soft small" }, "To go back to it: copy the folder \"Content Desk backup\" to your Mac. Then open File, Use another data folder, and choose the copy."));
}
