import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
const dir = (process.env.CONTENT_HUB_DATA = mkdtempSync(path.join(tmpdir(), "content-hub-verify-")));
const { judge, verify, encodeAgain, measure } = await import("../src/verify.ts"), P = await import("../src/pace.ts");
const good = () => ({ fps: 30, video: 10, audio: 10, file: 10, times: Array.from({ length: 300 }, (_, i) => i / 30), decoded: 300, pix: "yuv420p", field: "progressive", range: "tv", space: "bt709", transfer: "bt709", primaries: "bt709", hasAudio: true, rate: 48000, lufs: -14, peak: -1.5, fast: true, moves: 0 as number | null });
const codes = (x: object) => judge({ ...good(), ...x }).map((y) => y.code);

test("a clean file has no problems, and every fault is named", () => {
  assert.deepEqual(codes({}), []); assert.deepEqual(codes({ decoded: 299 }), [], "one picture more or less is fine"); assert.deepEqual(codes({ decoded: 298 }), ["frames"]);
  const t = good().times; assert.deepEqual(codes({ times: t.map((x, i) => (i >= 150 ? x + 1 / 30 : x)) }), ["stutter"]); assert.match(judge({ ...good(), times: t.map((x, i) => (i >= 150 ? x + 1 / 30 : x)) })[0].where, /^0:05\.0$/);
  for (const x of [{ pix: "yuv444p" }, { field: "tt" }, { space: "" }, { range: "pc" }, { primaries: "smpte170m" }]) assert.deepEqual(codes(x), ["colour"], JSON.stringify(x));
  assert.deepEqual(codes({ lufs: -15.1 }), ["loud"]); assert.deepEqual(codes({ lufs: -12.9 }), ["loud"]); assert.deepEqual(codes({ peak: -0.9 }), ["loud"]); assert.deepEqual(codes({ lufs: -15, peak: -1 }), []);
  assert.deepEqual(codes({ hasAudio: false, audio: 0 }), ["sound"]); assert.deepEqual(codes({ rate: 44100 }), ["sound"]); assert.deepEqual(codes({ audio: 9.94 }), ["sound"]);
  assert.deepEqual(codes({ fast: false }), ["start"]); assert.deepEqual(codes({ file: 10.1 }), ["length"]); assert.deepEqual(codes({ moves: 0.01 }), ["still"]); assert.deepEqual(codes({ moves: null }), []);
  assert.ok(judge({ ...good(), moves: 1, decoded: 1, times: [], lufs: -99 }).every((x) => x.why && x.where && !/undefined|NaN/.test(x.why)));
});
test("a real file is measured, and one press repairs it without losing pictures", async () => {
  const f = path.join(dir, "a.mp4"); // quiet, no colours named, index at the end
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=0x3050a0:s=270x480:r=30:d=4", "-f", "lavfi", "-i", "sine=f=440:r=44100:d=4", "-af", "volume=-12dB", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-c:a", "aac", f]);
  const r = await verify(f); assert.deepEqual(r.problems.map((x) => x.code).sort(), ["colour", "loud", "sound", "start"]); assert.equal(r.ok, false);
  await encodeAgain(f, r.problems.map((x) => x.code)); const after = await verify(f); assert.deepEqual(after.problems, []); assert.equal((await measure(f, false)).decoded, 120);
  const m = path.join(dir, "b.mp4"); execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=s=270x480:r=30:d=4", "-f", "lavfi", "-i", "sine=f=440:r=48000:d=4", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-c:a", "aac", m]); assert.ok((await verify(m)).problems.some((x) => x.code === "still")); assert.ok(!(await verify(m, false)).problems.some((x) => x.code === "still"));
});
test("weak seconds: quiet stops, pictures that stay, and words that fly by", () => {
  const busy = Array.from({ length: 100 }, () => 0.2), put = (a: number, z: number, v: number) => busy.map((x, i) => (i >= a && i < z ? v : x)), kinds = (c: number[], talk: any[] = [], shown: any[] = []) => P.weakIn(c, talk, shown, 10).map((x) => [x.kind, x.s, x.e]);
  assert.deepEqual(kinds(busy), []); assert.deepEqual(kinds(put(20, 32, 0)), [], "1.2 seconds is a rest"); assert.deepEqual(kinds(put(20, 34, 0)), [["dead", 2, 3.4]]); assert.deepEqual(kinds(put(20, 34, 0), [{ s: 2, e: 4 }]), [], "somebody speaks");
  assert.deepEqual(kinds(put(20, 50, 0.03)), []); assert.deepEqual(kinds(put(20, 52, 0.03), [{ s: 0, e: 10 }]), [["flat", 2, 5.2]], "also while somebody speaks"); assert.deepEqual(kinds(put(20, 60, 0)), [["dead", 2, 6]], "named once");
  assert.deepEqual(kinds(busy, [], [{ s: 1, e: 1.9, n: 3 }, { s: 3, e: 3.5, n: 4 }, { s: 3.5, e: 4, n: 4 }]), [["rushed", 3, 4]]);
  const some = [1, 3, 5, 7].flatMap((s) => [{ s, e: s + 0.5, n: 3 }, { s: s + 0.5, e: s + 1.5, n: 2 }]), few = P.weakIn(busy, [], some, 10); assert.equal(few.length, 1, "four places are one finding"); assert.match(few[0].why, /4 places: at 0:01, 0:03, 0:05, 0:07/);
  const quick = [1, 3, 5, 7].map((s) => ({ s, e: s + 1, n: 5 })), one = P.weakIn(busy, [], quick, 10); assert.deepEqual(one.map((x) => [x.s, x.e]), [[1, 8]], "a fast voice is one thing"); assert.match(one[0].why, /5\.0 a second/);
});
test("a post video leaves the app without a finding, filmed or only spoken", async () => {
  const m = await import("../src/media.ts"), src = path.join(dir, "src.mp4"), brand = { name: "Shop", main: "#003DFB", accent: "#FFB000", font: "" } as any;
  await m.ff("-f", "lavfi", "-i", "color=c=0x806040:s=1080x1920:r=30:d=3", "-f", "lavfi", "-i", "sine=f=300:r=48000:d=3", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-c:a", "aac", src);
  await Promise.all([true, false].map(async (video) => { const out = path.join(dir, `post-${video}.mp4`); await m.renderReel({ src, video, duration: 3, lines: [{ s: 0, e: 3, text: "One question more" }] as any, title: "Leads", brand, cta: "Message us", cutPauses: true, out, cover: path.join(dir, `${video}.jpg`) }); assert.deepEqual((await verify(out, false)).problems, []); }));
});
test("something new has to come in the first two seconds", () => {
  const calm = Array.from({ length: 60 }, () => 0.06), at = (i: number, v = 0.3) => calm.map((x, n) => (n === i ? v : x)); assert.equal(P.opening(calm, 6)?.kind, "opening"); assert.equal(P.opening(at(12), 6), null); assert.equal(P.opening(at(2), 6)?.kind, "opening", "the title coming in does not count"); assert.equal(P.opening(at(19), 6)?.kind, "opening", "two seconds is the end"); assert.equal(P.opening(calm, 1.5), null);
  assert.deepEqual(P.weakIn(calm, [{ s: 0, e: 6 }], [], 6).map((x) => x.kind), ["opening"]);
});
