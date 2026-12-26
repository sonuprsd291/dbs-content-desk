import test from "node:test";
import assert from "node:assert/strict";
import { bigNumber, contrast, ground, keyWord, slide, type Brand } from "../src/design.ts";

const brand = (o: Partial<Brand>): Brand => ({ name: "Test", handle: "test", website: "", main: "#003DFB", dark: "", accent: "", look: "bold", logo: null, logoDark: null, font: "", ...o });

test("text can be read on both ends of the background, for any brand colour", () => {
  for (const main of ["#003DFB", "#FFD400", "#FFFFFF", "#000000", "#E91E63", "#7ED957", "#FF7A00"])
    for (const dark of ["", "#0B1B3A"]) {
      const g = ground(brand({ main, dark }));
      for (const c of [g.a, g.z]) assert.ok(contrast(c, g.fg) >= 3.4, `${main} ${dark} ${c} ${g.fg} ${contrast(c, g.fg)}`);
    }
});
test("only one clear number is shown big", () => {
  assert.equal(bigNumber("Cost per enquiry came down to ₹26"), "₹26");
  assert.equal(bigNumber("From 20% to 40% in a month"), "");
  assert.equal(bigNumber("We have 3 rules"), "");
  assert.equal(keyWord("Enquiry ka kharcha ₹26 hua"), "₹26");
});
test("two brands do not get the same slide", () => {
  const a = slide(brand({}), "Hello", 0, 3, ""), b = slide(brand({ main: "#FFD400", look: "clean" }), "Hello", 0, 3, "");
  assert.notEqual(JSON.stringify(a), JSON.stringify(b));
});
