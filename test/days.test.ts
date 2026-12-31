import test from "node:test";
import assert from "node:assert/strict";
import { DAYS, KNOWN_TO, dateIn, productFor, sayFor, upcoming, whoOf, type Product } from "../src/days.ts";

const on = (p: any, text: string) => upcoming(p, text, "2026-12-26").filter((x) => x.fits).map((x) => x.day.key);
const repair = { kind: "service", audience: "Students and office workers", language: "english" }, agency = { kind: "service", audience: "Business owners in India", language: "hinglish" }, gifts = { kind: "shop", audience: "People buying for family", language: "english" };

test("days that follow a weekday rule land on the right date", () => {
  const at = (k: string) => dateIn(DAYS.find((d) => d.key === k)!, 2027);
  assert.deepEqual(["mother", "father", "friend", "blackfriday", "diwali", "holi"].map(at), ["2027-05-09", "2027-06-20", "2027-08-01", "2027-11-26", "2027-10-29", "2027-03-23"]);
  assert.equal(dateIn(DAYS.find((d) => d.key === "diwali")!, 2030), "", "an unchecked year gives no date, not a guess");
  assert.equal(new Set(DAYS.map((d) => d.key)).size, DAYS.length);
});
test("each client gets the days that fit them", () => {
  const r = on(repair, "Laptop repair shop: screens, batteries and spare parts"), a = on(agency, "SEO, Google Ads, Meta Ads for manufacturers and D2C brands"), g = on(gifts, "Handmade gift boxes and candles");
  assert.ok(r.includes("backup") && r.includes("ewaste") && !r.includes("valentine") && !r.includes("mother"), r.join());
  assert.ok(a.includes("msme") && a.includes("social") && a.includes("fy") && !a.includes("backup") && !a.includes("valentine"), a.join());
  assert.ok(g.includes("valentine") && g.includes("mother") && g.includes("rakhi") && !g.includes("backup"), g.join());
  assert.equal(whoOf(agency), "biz");
});
test("days of prayer are never used to sell", () => {
  for (const p of [repair, agency, gifts]) assert.ok(upcoming(p, "gift laptop clinic", "2026-12-26").filter((x) => x.day.quiet).every((x) => !x.fits));
});
test("a post names the product and uses the client's words", () => {
  const list: Product[] = [{ id: 1, name: "Screen change", worry: "Is it original?", what: "We show you the part first.", photo: "a.jpg" }, { id: 2, name: "SSD upgrade", worry: "Will I lose my data?", what: "We copy it first.", photo: "b.jpg" }];
  const x = upcoming(repair, "laptop repair", "2026-12-26").find((x) => x.day.key === "backup")!, q = productFor(x, list, new Map());
  assert.equal(q.name, "SSD upgrade");
  const d = sayFor(x, "english", q, "Send us your model.");
  assert.deepEqual(d.slides.slice(1), ["Will I lose my data?", "We copy it first.", "Send us your model."]);
  assert.ok(d.slides[0].includes("SSD upgrade") && d.slides[0].includes("World Backup Day"));
});
test("moving festivals are known for next year too, long before January", () => {
  const next = new Date().getFullYear() + 1; assert.ok(KNOWN_TO >= next, `add the festivals of ${next} to src/days.ts`);
  for (const d of DAYS.filter((x) => x.dates)) for (let y = 2027; y <= next; y++) assert.match(d.dates![y] ?? "", new RegExp(`^${y}-\\d\\d-\\d\\d$`), `${d.key} ${y}`);
});
test("the festivals of a year stand in their order", () => {
  const at = (k: string, y: number) => Date.parse(dateIn(DAYS.find((d) => d.key === k)!, y)) / 864e5;
  for (const y of [2027, 2028, 2029]) { assert.equal(at("diwali", y) - at("dhanteras", y) <= 2, true); assert.equal(at("easter", y) - at("goodfriday", y), 2); assert.equal(at("diwali", y) - at("dussehra", y), 20); assert.equal(new Date(at("easter", y) * 864e5).getUTCDay(), 0);
    for (const [a, b] of [["holi", "rakhi"], ["rakhi", "janmashtami"], ["janmashtami", "ganesh"], ["ganesh", "navratri"], ["navratri", "durga"], ["durga", "dussehra"], ["dussehra", "karwa"], ["diwali", "chhath"], ["chhath", "gurunanak"]]) assert.ok(at(a, y) < at(b, y), `${a} ${y}`); }
});
