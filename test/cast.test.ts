import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
process.env.CONTENT_HUB_DATA = mkdtempSync(path.join(tmpdir(), "content-hub-test-"));
const { castOfBrand, fixCast, lookFor, plainCast, saveCast, strongWall, styleOf, unlike, whoPlays } = await import("../src/cast.ts"), { filmLeft, PER_SECOND, shotsOf, speechIn, spokenPart } = await import("../src/film.ts"), { insert } = await import("../src/db.ts"), { pages, layout } = await import("../src/video.ts"), { startLook } = await import("../src/look.ts");
const b: any = { name: "Asha Tiles", handle: "", website: "", main: "#0A7F5A", dark: "", accent: "#FFC83D", look: "", logo: null, logoDark: null, font: "" }, brand = (id: number, niche: string) => ({ id, name: "Brand " + id, niche, offers: "" });
const words = (text: string, s: number, id: string) => { const t = text.split(" "); return { id, text, key: "", zoom: "", s, e: s + t.length * 0.3, words: t.map((_, i) => s + i * 0.3) }; };

test("whatever comes in, only values that can be drawn come out", () => {
  const c = fixCast({ finish: "gold", eyes: 4, people: [{ name: "x".repeat(90), hair: "mohawk", skin: "red; drop", wide: 9, beard: "beard", woman: true, extra: ["bindi", "sword", "bindi"] }, ...Array(9).fill({})] });
  assert.equal(c.finish, "soft"); assert.equal(c.people.length, 8); const m = c.people[0]; assert.equal(m.name.length, 24); assert.equal(m.hair, "crop"); assert.equal(m.skin, "#B87444"); assert.equal(m.wide, 1.12); assert.equal(m.beard, "none"); assert.deepEqual(m.extra, ["bindi"]);
  assert.equal(castOfBrand({ characters: "not json" }), null);
});
test("thirty brands of the same kind all get another material, eyes and nose, and another one in front", () => {
  const all: any[] = []; for (let i = 1; i <= 30; i++) all.push(unlike(plainCast(brand(i, "packaged water"), b), all));
  assert.equal(new Set(all.map((c) => Object.values(styleOf(c)).join())).size, 30); assert.equal(new Set(all.map((c) => { const m = c.people[0]; return m.body === "person" ? `${m.hair} ${m.wear}` : m.body; })).size, 30);
});
test("a wall that is nearly white gets more colour, a strong one stays", () => { assert.equal(strongWall("#8FB0FF"), "#8FB0FF"); assert.equal(strongWall("#FFFFFF"), "#8FB0FF"); const w = strongWall("#E3F2EE"); assert.match(w, /^#[0-9A-F]{6}$/); assert.ok(parseInt(w.slice(1, 3), 16) < 150); });
test("a dark mascot gets a light face, a pale one keeps the eyes of the brand", () => {
  const m = (body: string, skin: string) => lookFor(fixCast({ people: [{ body, skin }] }).people[0]) as any;
  assert.equal(m("bottle", "#6B1F3A").eyes, "white"); assert.equal(m("bottle", "#6B1F3A").lip, m("bottle", "#6B1F3A").brow); assert.equal(m("drop", "#5BC2F0").eyes, undefined); assert.equal(m("person", "#6B1F3A").lip, undefined);
});
test("a brand keeps its cast, and switching it off keeps the pictures", () => {
  const id = Number(insert("profiles", { workspace_id: 1, name: "T", kind: "business", color: "#0A7F5A", language: "english", token: "t" })); const c = saveCast(id, plainCast(brand(id, "soap"), b), "Claude"); assert.equal(castOfBrand({ id })!.at, c.at);
  saveCast(id, { ...castOfBrand({ id })!, off: true }, "Claude", c.at); assert.equal(castOfBrand({ id })!.off, true); assert.equal(castOfBrand({ id })!.at, c.at);
});
test("people in a script get the character with their name or role, never two the same", () => {
  const c = plainCast(brand(1, "agency"), b); c.people[1].name = "Rakesh"; const p = whoPlays([{ name: "agency man", woman: false }, { name: "customer", woman: true }, { name: "rakesh", woman: false }, { name: "asha", woman: true }], c);
  assert.equal(p["rakesh"], c.people[1]); assert.equal(p["agency man"], c.people[3]); assert.equal(p["customer"], c.people[2]); assert.equal(p["asha"].woman, true); assert.notDeepEqual(lookFor(p["asha"]), lookFor(p["customer"])); assert.equal(new Set(Object.values(p)).size, 4);
});
test("a mouth only moves when the person says it about itself", () => {
  const a = words("She said I filled your form on Saturday", 2, "1-1"), z = words("The customer filled the form", 5, "1-2");
  assert.deepEqual(spokenPart("I filled your form", [a, z])!.map((x) => Math.round(x * 10)), [26, 38]); assert.equal(spokenPart("filled the form", [z]), null); assert.equal(spokenPart("", [a]), null);
});
const row = (line: string, value: string, icon = "none", text = "") => ({ line, text, value, mark: "none" as const, icon }), scene = (rows: any[], more = {}): any => ({ from: "1-0", to: "1-0", kind: "people", title: "Monday", rows, art: "", turn: false, full: true, mood: "problem", person: "hidden", place: "office", ...more });
test("the time left is close to what filming really took, and follows a slower computer", () => {
  const all = [61, 28, 35, 22, 18, 23, 27, 15, 24, 36, 30, 39, 39, 33, 41], near = (a: number, z: number) => assert.ok(Math.abs(a - z) / z < 0.2, `${a} is not close to ${z}`);
  near(filmLeft(all), 440); near(filmLeft([61, 22, 15, 24]), 115); assert.equal(filmLeft(all, all.map((_, i) => i), 900), 0);
  assert.ok(filmLeft(all, [0, 14], 600) > filmLeft(all, [0, 14], 200)); assert.ok(filmLeft(all, [0, 14, 11, 12], 200) < filmLeft(all));
});
test("two people on the phone are filmed apart, others together, and the shots cover the whole scene", () => {
  const c = plainCast(brand(1, "agency"), b), plays = whoPlays([{ name: "owner", woman: false }, { name: "customer", woman: true }], c), l = [words("The customer calls and says I need you today please come", 1, "1-0")];
  const call = shotsOf(scene([row("1-0", "Owner: calm", "ring"), row("1-0:I", "Customer (woman): angry", "phone", "I need you today")]), l, 1, 5, plays, c, b, 1, () => 1);
  assert.equal(call.length, 2); assert.deepEqual(call.map((s) => s.place), [plays.owner.place, plays.customer.place]); assert.ok(call[1].people[0].talk.some((x: number) => x > 0)); assert.equal(call[0].people[0].talk.length, 0);
  assert.ok(Math.abs(call.reduce((a: number, s: any) => a + (s.n - 1) / PER_SECOND, 0) - 4) < 0.15); assert.equal(speechIn(scene([row("1-0:I", "Customer (woman): angry", "phone", "I need you today")]), l).length, 1);
  const both = shotsOf(scene([row("1-0", "Owner: happy", "handshake"), row("1-0:says", "Customer (woman): happy")]), l, 1, 5, plays, c, b, 1, () => 0); assert.equal(both.length, 1); assert.equal(both[0].people.length, 2); assert.equal(both[0].cuts[0].who, -1);
  for (const s of [...call, ...both]) for (const [i, x] of s.cuts.entries()) if (i) assert.ok(x.t - s.cuts[i - 1].t >= 0.7);
});
test("a filmed scene lies under its title and captions, and a scene without a film stays drawn", () => {
  const line = (t: string, i: number) => ({ s: i * 3, e: i * 3 + 2.6, text: t, words: [] }), item = (i: number, text: string) => ({ id: `1-${i}`, text, key: "", zoom: "none", cover: null });
  const v: any = { next: 2, clips: [{ id: 1, name: "", file: "", ready: true, length: 9, lines: [line("The owner opens the shop", 0), line("Nobody comes in today", 1)] }], items: [item(0, "The owner opens the shop"), item(1, "Nobody comes in today")], music: null, hook: "", hookUntil: "", scenes: [scene([row("1-0", "Owner: calm")]), scene([row("1-1", "Owner: sad")], { from: "1-1", to: "1-1" })], ask: "", note: "", warn: "", by: "", at: "", length: 0, stale: false };
  const l = { ...startLook(1), make: "cards" as const }, f = pages(v, b, layout(v), "", l, {}, { scenes: { "1-0": { file: "assets/film1.mp4", moves: [0, 1] } }, face: "" }).files, root = f["index.html"];
  assert.equal(root.match(/assets\/film1\.mp4/g)!.length, 1); assert.ok(root.indexOf('id="film1"') < root.indexOf('id="s1"')); assert.ok(f["s1.html"].includes("Monday") && !f["s1.html"].includes("<svg")); assert.ok(f["s2.html"].includes("<svg")); assert.ok(f["captions.html"].includes("f-film"));
});
const { FULL, changeOne, dress, fullCast, jobOf, JOBS, tradeOf } = await import("../src/cast.ts");
test("a person looks like the job the script gives, and only that person", () => {
  const t = "Sorry, we booked another photographer yesterday. Let's say this is Rohan, a wedding photographer who edits albums. So he reached Meera, number 31. Priya runs a small bakery. Amit booked a photographer. Dr Rao is a dentist.";
  assert.equal(jobOf("rohan", t), "photographer"); assert.equal(jobOf("priya", t), "cook"); for (const n of ["meera", "amit"]) assert.equal(jobOf(n, t), "", n); assert.equal(jobOf("new bride", ""), "bride"); assert.equal(jobOf("friend of bride", ""), ""); assert.equal(jobOf("a.b(", t), "");
  const c = plainCast(brand(1, "agency"), b), who = whoPlays([{ name: "rohan", woman: false }, { name: "meera", woman: true }], c, t); assert.equal(who.rohan.job, "photographer"); assert.ok((lookFor(who.rohan) as any).extra.includes("camera")); assert.equal(who.meera.job, undefined);
  const l = [words("Rohan is a wedding photographer today and he smiles", 1, "1-0")], [shot] = shotsOf(scene([row("1-0", "Rohan: happy")]), l, 1, 4, who, c, b, 1, () => 0); assert.equal(shot.place, "studio"); assert.equal(shot.people[0].keys[0].prop, "camera");
  const other = shotsOf(scene([row("1-0", "Rohan: happy", "camera")]), l, 1, 4, who, { ...c, world: "fold" }, b, 1, () => 0)[0]; assert.equal(other.place, "office"); assert.equal(other.people[0].keys[0].prop, undefined);
});
test("the cast named in a script keeps its own clothes", () => {
  const c = plainCast(brand(1, "agency"), b); c.people[1].name = "Rakesh"; assert.equal(whoPlays([{ name: "rakesh", woman: false }], c, "Rakesh, a photographer, was happy.").rakesh, c.people[1]);
});
test("every business gets a full cast of its own: men, women, an owner, trouble and helpers of the trade", () => {
  for (const [i, t] of ["bakery and cakes", "laptop repair shop", "dental clinic", "marketing agency", "handmade soap", "wedding photography", "coaching classes", ""].entries()) {
    const c = plainCast(brand(i + 1, t), b), p: any[] = c.people; assert.equal(p.length, FULL, t); assert.equal(new Set(p.map((m) => m.name)).size, FULL, t); assert.equal(new Set(p.map((m) => JSON.stringify(lookFor(m)))).size, FULL, t);
    for (const part of ["brand", "owner", "trouble", "customer"]) assert.equal(p.filter((m) => m.part === part).length, 1, `${t} ${part}`); assert.ok(p.filter((m) => m.woman).length >= 3, t); assert.ok(p.filter((m) => m.part === "helper" && m.woman).length >= 2 && p.filter((m) => m.part === "helper" && !m.woman).length >= 2, t);
    const job = tradeOf(brand(i + 1, t)); if (job) assert.ok(p.filter((m) => m.job === job && m.wear === JOBS[job].wear).length >= 2, `${t} has staff`); assert.deepEqual(fixCast(c).people, p, "it survives saving");
  }
  assert.equal(tradeOf(brand(1, "bakery and cakes")), "cook"); assert.equal(tradeOf(brand(1, "marketing agency")), "");
});
test("an old cast is filled up without touching who is there, and one person can be changed by hand", () => {
  const old = plainCast(brand(3, "agency"), b); old.people = old.people.slice(0, 4); const c = fullCast(old, brand(3, "agency")); assert.deepEqual(c.people.slice(0, 4), old.people); assert.equal(c.people.length, FULL); assert.deepEqual(fullCast(c, brand(3, "agency")), c);
  const n = changeOne(c, 0, { name: "DBS", glasses: "round", hair: "nonsense", skin: "#112233" }); assert.equal(n.people[0].name, "DBS"); assert.equal(n.people[0].glasses, "round"); assert.equal(n.people[0].hair, "crop"); assert.deepEqual(n.people.slice(1), c.people.slice(1)); assert.throws(() => changeOne(c, 20, {}), /not there/);
});

test("the person who sets up the brand is the first character, never an object", async () => {
  const { withFace, plainCast, saveFace, faceOfBrand } = await import("../src/cast.ts"), { insert } = await import("../src/db.ts"), { propOf } = await import("../src/film.ts");
  const b: any = { main: "#0A7F5A", accent: "#FFC83D", dark: "" }, c = plainCast({ id: 4, name: "W", niche: "Water bottles", offers: "" }, b); assert.notEqual(c.people[0].body, "person");
  const her = withFace(c, { name: "Asha", woman: true }).people[0]; assert.deepEqual([her.name, her.body, her.woman, her.beard], ["Asha", "person", true, "none"]); assert.ok(["bun", "plait", "long", "wrap"].includes(her.hair)); assert.equal(withFace(c, null), c); assert.equal(c.people[0].name, "The face of the brand", "the old cast is left alone");
  const id = Number(insert("profiles", { workspace_id: 1, name: "F", niche: "", kind: "service", color: "#0A7F5A", language: "english", token: "face" })); saveFace(id, { name: "  Asha ", woman: true }); assert.deepEqual(faceOfBrand(id), { name: "Asha", woman: true }); saveFace(id, { name: "" }); assert.equal(faceOfBrand(id), null);
  const team = withFace(plainCast({ id: 1, name: "D", niche: "Dental clinic", offers: "" }, b), { name: "Asha", woman: true }, "doctor").people; assert.equal(team[0].wear, "coat"); assert.equal(new Set(team.map((x) => `${x.woman} ${x.hair} ${x.wear}`)).size, team.length, "no twins");
  const m: any = { ...her, job: "photographer" }; assert.deepEqual([0, 1].map((i) => propOf(m, { ...c, world: ["studio", "fold"][i], kind: 0 } as any)), ["camera", ""], "real things only where the world has them");
});
