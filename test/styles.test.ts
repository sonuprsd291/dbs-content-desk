import assert from "node:assert/strict";
import { existsSync, mkdtempSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
process.env.CONTENT_HUB_DATA = mkdtempSync(path.join(tmpdir(), "content-hub-test-"));
const V = await import("../src/video.ts"), Y = await import("../src/styles.ts"), { beatIn } = await import("../src/styled.ts"), { db, one } = await import("../src/db.ts"); await import("../src/plan.ts"); const C = await import("../src/content.ts");
const line = (t: string, at: number) => { const words = t.split(" ").map((x, i) => ({ t: x, s: at + i * 0.4, e: at + i * 0.4 + 0.35 })); return { s: at, e: words.at(-1)!.e, text: t, words }; };
const talk = (...t: string[]) => ({ id: 1, name: "me.mov", file: "clip-1.mp4", ready: true, length: 40, lines: t.map((x, i) => line(x, 1 + i * 4)) }), quiet = (id: number, length = 8) => ({ id, name: `${id}.mov`, file: `clip-${id}.mp4`, ready: true, length, lines: [] });
const video = (clips: any[], items: any[] = []) => ({ next: 90, clips, music: null, hook: "Give one slice away", hookUntil: "", items, scenes: [], ask: "Save this", note: "", warn: "", by: "", at: "", length: 0, stale: false }) as any;
const items = (v: any) => v.clips[0].lines.map((x: any, i: number) => ({ id: `1-${i}`, text: x.text, key: "", zoom: "none", cover: null }));
const TALK = Y.forScreen().filter((x) => x.talk).map((x) => x.k as any), QUIET = Y.forScreen().filter((x) => !x.talk).map((x) => x.k as any);

test("fourteen styles, each with a small film and a still picture, and no words in capitals", () => {
  assert.equal(TALK.length, 8); assert.equal(QUIET.length, 6);
  for (const x of Y.forScreen()) { for (const e of ["mp4", "jpg"]) { const f = path.join(import.meta.dirname, "../public/styles", `${x.k}.${e}`); assert.ok(existsSync(f) && statSync(f).size > 2000 && statSync(f).size < 250_000, f); } assert.ok(!/\b[A-Z]{2,}\b/.test(x.t + x.line)); }
});
test("the app chooses by what is in the clips", () => {
  const pick = (c: any[], w = "") => Y.choose({ clips: c } as any, w).key;
  assert.equal(pick([talk("Keep a safe distance")]), "straight"); assert.equal(pick([talk("Keep a safe distance"), quiet(2)]), "show"); assert.equal(pick([talk("Keep a safe distance"), quiet(2), quiet(3), quiet(4), quiet(5)]), "fast");
  assert.equal(pick([talk("How to pour in steps")]), "build"); assert.equal(pick([talk("I sold 40 cakes", "for 900 each", "in 12 days")]), "proof");
  assert.equal(pick([quiet(1)]), "story"); assert.equal(pick([quiet(1), quiet(2)], "The kitchen before and after"), "before"); assert.equal(pick([quiet(1), quiet(2), quiet(3), quiet(4)]), "beat");
});
test("a style that cannot work says why", () => {
  assert.match(Y.unfit("fast", { clips: [quiet(1)] } as any), /Nobody talks/); assert.match(Y.unfit("beat", { clips: [talk("Hello there")] } as any), /Somebody talks/); assert.equal(Y.unfit("fast", { clips: [talk("Hello there")] } as any), "");
  assert.match(Y.unfit("straight", { clips: [{ ...talk("Hello there"), voice: { api: "own" } }] } as any), /talking to the camera/);
});
test("notes only use words that are said, and a number keeps its word", () => {
  const n = Y.noteOf({ ...line("The good distance is 20", 0), key: "" } as any, { ...line("metres or more.", 3), key: "" } as any)!; assert.equal(n.value, "20"); assert.equal(n.text, "Metres");
  assert.equal(Y.noteOf({ ...line("and so it is", 0), key: "" } as any), null);
});
test("every style for talking plans the whole video: nothing outside it, no gaps in the words", () => {
  const v = video([talk("Keep a safe distance from 20 otters.", "Call your guide first.", "Then watch how they play."), quiet(2), quiet(3)]); v.items = items(v); const lay = V.layout(v), said = V.spokenAt(lay);
  for (const k of TALK) { const p = Y.planTalk(k, v, said, lay as any); assert.ok(p.length >= lay.length - 0.1, k); for (const g of [...p.short, ...p.long]) assert.ok(g.e > g.s && g.s >= 0 && g.e <= p.length + 0.05, k); for (const s of p.shots) assert.ok(s.e > s.s && s.frames > 0 && s.from >= 0 && s.e <= p.length + 0.05, `${k} ${JSON.stringify(s)}`);
    assert.deepEqual(p.long.flatMap((g) => g.w.map((w) => w.t)).join(" "), "Keep a safe distance from 20 otters. Call your guide first. Then watch how they play.", k); }
});
test("every style without talking works with one clip, with short clips and with many", () => {
  for (const k of QUIET) for (const c of [[quiet(1, 5)], [quiet(1, 0.8), quiet(2, 1.1)], [1, 2, 3, 4, 5, 6, 7, 8].map((i) => quiet(i, 12))]) {
    const v = video(c), p = Y.planQuiet(k, v, Y.wordsFor(k, "First it was empty. Then we painted. Now it is full.", "One room", "Save this"), 0.6); assert.ok(p.length > (c.length === 2 ? 1.8 : 3) && p.length < 40, `${k} ${p.length}`);
    p.shots.forEach((s, i) => { assert.ok(s.frames > 0 && s.from >= 0 && s.from < c.find((x) => x.id === s.clip)!.length, `${k} ${JSON.stringify(s)}`); assert.ok(!i || Math.abs(s.s - p.shots[i - 1].e) < 0.002, `${k} gap`); });
  }
});
test("the words of the script become the words on screen", () => {
  assert.equal(Y.fromScript("HOOK: Keep your distance\nBody line.\nCTA: Save this", "HOOK", 60), "Keep your distance"); assert.equal(Y.fromScript("HOOK:\nKeep your distance.\nSCRIPT: Me", "HOOK", 60), "Keep your distance"); assert.deepEqual(Y.wordsFor("hands", "Any words.", "a", "b"), []); assert.equal(Y.wordsFor("before", "पहले और बाद", "", "").some((x) => /[\u0900-\u097F]/.test(x)), true);
});
test("the beat of a song is found", () => {
  const rate = 11025, x = new Float32Array(rate * 20); for (let t = 0.2; t < 19.9; t += 0.6) for (let i = 0; i < 700; i++) x[Math.round(t * rate) + i] = Math.sin(i * 0.05) * Math.exp(-i / 150); const b = beatIn(x, rate); assert.ok(Math.abs(b.step - 0.6) < 0.01, String(b.step)); assert.ok(Math.abs(b.first - 0.2) < 0.04, String(b.first));
});
test("the usual style of a brand counts for new videos, one video can differ, and older videos keep their look", () => {
  const pid = Number(db.prepare("INSERT INTO profiles (name, kind, language, token) VALUES ('Test', 'creator', 'english', 't-styles')").run().lastInsertRowid), reel = (v: any) => { const id = Number(db.prepare("INSERT INTO reels (profile_id, topic, way, video) VALUES (?, 'A room', 'film', ?)").run(pid, JSON.stringify(v)).lastInsertRowid); return one("SELECT * FROM reels WHERE id=?", id)!; };
  const a = reel(video([talk("Hello there")])), b = reel(video([talk("Hello there")])), q = reel(video([quiet(1)])), old = reel({ ...video([talk("Hello there")]), at: "2026-01-01" }), now = (r: any) => V.styleOf(V.videoOf(one("SELECT * FROM reels WHERE id=?", r.id)!)!, r)?.key ?? null;
  assert.equal(now(a), "straight"); V.setStyle(a.id, "cinema", undefined, true); assert.equal(now(a), "cinema"); assert.equal(now(b), "cinema"); assert.equal(now(q), "story"); assert.equal(now(old), null);
  V.setStyle(b.id, "diary", undefined, false); assert.equal(now(b), "diary"); assert.equal(now(a), "cinema"); assert.throws(() => V.setStyle(b.id, "beat", undefined, false), /Somebody talks/); V.setStyle(b.id, "brand", undefined, false); assert.equal(now(b), null);
  assert.equal(V.styleFor({ ...q, way: "voice" }), null); assert.ok(V.styleFor(q)!.no.fast);
});
test("every style also works as an ad: the offer comes when it is said, stays inside the video, and nothing else stands in its place", () => {
  const v = video([talk("Keep a safe distance from 20 otters.", "Call your guide first.", "Book a free tour this Sunday.", "Then watch how they play."), quiet(2), quiet(3)]); v.items = items(v); const lay = V.layout(v), said = V.spokenAt(lay);
  for (const k of TALK) { const p = Y.asAd(Y.planTalk(k, v, said, lay as any), v.hook, "Free tour this Sunday. Bring a friend", said); assert.equal(p.ad!.offer, "Free tour this Sunday", k); assert.ok(Math.abs(p.ad!.s - said[2].s) < 0.05, `${k} ${p.ad!.s}`); assert.ok(p.ad!.e <= p.length && p.ad!.e - p.ad!.s > 1.1, k); for (const x of [...p.labels, ...p.flash, ...p.panels]) assert.ok(x.e <= p.ad!.s || x.s >= p.ad!.e, k); }
  for (const k of QUIET) for (const c of [[quiet(1, 5)], [quiet(1), quiet(2), quiet(3), quiet(4)]]) { const q = Y.asAd(Y.planQuiet(k, video(c), Y.wordsFor(k, "First it was empty. Now it is full.", "One room", "Save this"), 0.6), "One room", "Free tour"); assert.ok(q.ad!.e <= q.length && q.ad!.s >= 0, k); if (k === "hands") assert.equal(q.hook, "One room"); }
});
test("an offer is only shown when it can be read and has no blank", () => {
  assert.equal(Y.offerFor("Free first check. Answer the same day."), "Free first check"); assert.equal(Y.offerFor("[ADD: the offer]"), ""); assert.equal(Y.offerFor("x".repeat(61)), ""); assert.equal(Y.offerFor("₹1,299 for any 4"), "₹1,299 for any 4");
  const p = Y.asAd(Y.planQuiet("beat", video([quiet(1), quiet(2)]), ["A", "B"], 0.5), "A", ""); assert.deepEqual(p.ad, { offer: "", s: 0, e: 0 }); assert.equal(p.texts.length, 2);
});
test("an ad says what is missing, organic content does not, and a new offer or goal asks for a new video", () => {
  const pid = Number(db.prepare("INSERT INTO profiles (name, kind, language, token) VALUES ('Test', 'creator', 'english', 't-ads')").run().lastInsertRowid), add = (ad: any, more = {}) => Number(db.prepare("INSERT INTO reels (profile_id, topic, way, video, ad) VALUES (?, 'A room', 'film', ?, ?)").run(pid, JSON.stringify({ ...video([quiet(1), quiet(2)]), ask: "Get quote", at: "2026-01-01", styled: "before", style: "before", ...more }), ad ? JSON.stringify(ad) : "").lastInsertRowid), row = (id: number) => one("SELECT * FROM reels WHERE id=?", id)!;
  assert.equal(V.styleFor(row(add(null)))!.ad, null); const id = add({ goal: "leads", offer: "" }), notes = V.styleFor(row(id))!.ad!; assert.match(notes.join(), /no offer yet/); assert.match(notes.join(), /before and after/);
  C.editAd("reels", id, { who: "shops" }); assert.equal(V.videoOf(row(id))!.stale, false); C.editAd("reels", id, { offer: "Free first check" }); assert.equal(V.videoOf(row(id))!.stale, true); assert.ok(!/offer/.test(V.styleFor(row(id))!.ad!.join()));
  C.editAd("reels", id, { goal: "sales" }); assert.equal(V.videoOf(row(id))!.ask, "Shop now"); const brand = add({ goal: "leads", offer: "" }, { styled: undefined, style: "brand" }); C.editAd("reels", brand, { offer: "Free check" }); assert.equal(V.videoOf(row(brand))!.stale, false);
});
test("a filmed style is really drawn, ends still, and passes the check of the finished file", async () => {
  const { filmStyle } = await import("../src/styled.ts"), { ff } = await import("../src/media.ts"), { verify } = await import("../src/verify.ts"), dir = mkdtempSync(path.join(tmpdir(), "content-hub-film-"));
  await ff("-f", "lavfi", "-i", "testsrc2=s=1080x1920:r=30:d=3", "-f", "lavfi", "-i", "sine=f=300:r=48000:d=3", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-c:a", "aac", path.join(dir, "clip-1.mp4"));
  const v = video([quiet(1, 3)]), plan = Y.planQuiet("diary", v, Y.wordsFor("diary", "First it was empty. Now it is full.", "One room", "Save this")), out = path.join(dir, "out.mp4"), brand = { name: "Shop", main: "#003DFB", accent: "#FFB000", font: "", website: "shop.com", handle: "" } as any;
  await filmStyle({ v, dir, plan, lay: null, brand, seed: 1, out }); assert.deepEqual((await verify(out)).problems, []);
});
