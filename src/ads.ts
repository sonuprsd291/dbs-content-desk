// Ads next to organic content. An ad is a Reel, a picture or a carousel with a goal, an offer, openings to test and the words for Ads Manager. This app never starts an ad and never spends money.
import { z } from "zod";
import { BLANK } from "./cut.ts";
import { all } from "./db.ts";
import { spoken, unnamed } from "./voice.ts";
import type { Gate } from "./write.ts";

/** What the ad should bring: the button on it, and what to choose in Ads Manager. */
export const GOALS: Record<string, { button: string; pick: string; why: string }> = {
  messages: { button: "Send WhatsApp message", pick: "Engagement", why: "get people to send a WhatsApp message" }, leads: { button: "Get quote", pick: "Leads", why: "get people to leave their number in a form" },
  sales: { button: "Shop now", pick: "Sales", why: "get people to buy online" }, visits: { button: "Learn more", pick: "Traffic", why: "bring people to the website" }, reach: { button: "Learn more", pick: "Awareness", why: "make the right people know the business" },
};
/** The kinds of content that can be an ad. */
export const AD_TYPES = ["reel", "picture", "carousel"];
export type Opening = { screen: string; line: string; why: string };
/** `of` and `opening`: this is another version of that ad, and only its opening is different. */
export type Ad = { goal: string; offer: string; who: string; proof: string; texts: string[]; headlines: string[]; description: string; openings: Opening[]; spend: number | null; of: number | null; opening: string; ref: number | null };
const NEW: Ad = { goal: "messages", offer: "", who: "", proof: "", texts: [], headlines: [], description: "", openings: [], spend: null, of: null, opening: "", ref: null };
export const adOf = (row: any): Ad | null => { if (!row?.ad) return null; if (typeof row.ad === "object") return row.ad; try { return { ...NEW, ...JSON.parse(row.ad) }; } catch { return null; } };
const s = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n), list = (v: unknown, n: number) => (Array.isArray(v) ? v : []).map((x) => s(x, n)).filter(Boolean).slice(0, 5);
/** Takes over only what was sent and what an ad has. Where a version comes from never changes. */
export function cleanAd(b: any, old: Ad = NEW): Ad {
  const o = { ...old }, has = (k: string) => b?.[k] !== undefined;
  if (has("goal")) { if (!Object.hasOwn(GOALS, b.goal)) throw new Error("Choose what the ad should bring."); o.goal = b.goal; }
  for (const k of ["offer", "who", "proof"] as const) if (has(k)) o[k] = s(b[k], 400);
  if (has("texts")) o.texts = list(b.texts, 1500); if (has("headlines")) o.headlines = list(b.headlines, 120); if (has("description")) o.description = s(b.description, 120);
  if (has("openings")) o.openings = (Array.isArray(b.openings) ? b.openings : []).map((x: any) => ({ screen: s(x?.screen, 120), line: s(x?.line, 300), why: s(x?.why, 200) })).filter((x: Opening) => x.screen || x.line).slice(0, 5);
  if (has("spend")) { const n = String(b.spend ?? "").replace(/[₹,\s]/g, ""); if (n && !/^\d{1,9}(\.\d+)?$/.test(n)) throw new Error("Write the amount as a number."); o.spend = n ? Number(n) : null; }
  if (has("ref")) o.ref = Number.isInteger(b.ref) && b.ref > 0 ? b.ref : null; // the saved ad a picture or a carousel is built like
  return o;
}
/** Every word of an ad that people will see. */
export const wordsOf = (ad: Ad | null) => (ad ? [...ad.texts, ...ad.headlines, ad.description].join("\n") : "");
export const hasBlank = (ad: Ad | null) => BLANK.test(wordsOf(ad));

// ---------- for Claude ----------
export const adText = (ad: Ad) => `<ad>
Goal: ${GOALS[ad.goal]?.why ?? ad.goal}
Button on the ad: ${GOALS[ad.goal]?.button ?? ""}
Offer: ${ad.offer || "not given. Use an offer from the profile, or write [ADD: the offer]"}
Who should stop: ${ad.who || "the people in the profile"}
Proof: ${ad.proof || "not given. Use proof from the profile, or show how it works. Never invent any"}
</ad>`;
const RULES = `This is a paid ad. It is shown to people who do not know this business and did not ask for it. Every second and every word costs money.
- One person, one problem, one offer, one thing to do. The person sees in the first 2 seconds that this is about their situation.
- Name the offer plainly: what they get, for whom, and what happens after they press the button.
- Every claim needs proof that was given: a number, a case, a guarantee, how it is made. Use only prices, discounts, dates, results, reviews and guarantees that stand in the ad or the profile. When one is missing and needed, write [ADD: what is missing].
- Answer the biggest doubt that stops this person before the ask.
- Meta refuses some ads. Never say or suggest that you know something personal about the viewer, like their health, money trouble, religion, age or body: write "For shop owners who...", not "Are you in debt?". No promised results, no before and after bodies, no invented hurry, no shouting, no capitals for whole words.`;
export const AD_STORY = `${RULES}
The script is a short whole story for one viewer, in this order:
1. The moment: the problem as something this person has seen or heard, with the first words. No greeting, no company name, no "Are you looking for".
2. What it costs them, in one concrete picture.
3. Why the usual way fails, in one or two lines, so that a stranger understands it.
4. The offer: what the business does about it, shown while it happens.
5. The proof.
6. The ask: one thing to do, which is the button, and what they get right after it.
Speak in whole sentences, the way one person tells another. Every line makes the next one necessary.
Length: 20 to 45 seconds, which is 50 to 120 spoken words. Never leave out the context, and never fill.`;
export const AD_LAYOUT = `Lay the script out in plain text with these headings, each on its own line: AD (five short lines, decided first: For, Problem, Offer, Proof, Ask), HOOK (the picture in frame one, the words on screen as On screen: "words", the first line), SCRIPT (who says what, line by line, with short stage directions in brackets on their own lines. Every spoken line stands on its own line as the speaker, a colon and the words in double quotes, like You: "words". Words on screen are written as On screen: "words"), SOUND (voice, music, effects and silence, with the moment each one changes), SHOT NOTES, CTA. No caption and no hashtags.`;
const COPY = `openings: exactly 3 other openings to test against the one in the ad. Each comes from another side: a doubt, a cost, a wish, a wrong belief, a question the customer really asks. screen: the words people see first, at most 9 words. line: the first spoken sentence, which must lead into the second line of the script without any other change; empty for a picture or a carousel. why: who this one stops, in at most 10 words.
texts: exactly 3 main texts for above the ad, each from another side. The first 125 letters must say it all, because the rest is folded away. At most 60 words each.
headlines: exactly 3, at most 40 letters each, each naming the offer or its result. description: at most 30 letters.`;
export const AD_COPY = COPY;
export const AD_HOW: Record<string, string> = {
  picture: `one picture ad. slides: exactly 1, the words on the picture, at most 10 words: the problem or the result this person wants, not the company.`,
  carousel: `one carousel ad. slides: 3 to 6 cards. Card 1 stops the person with their problem, at most 9 words. Then one card for each reason or step, at most 16 words. The last card is the offer and the ask.`,
};
export const AD_RULES = RULES;
export const CopyOut = { openings: z.array(z.object({ screen: z.string(), line: z.string(), why: z.string() })), texts: z.array(z.string()), headlines: z.array(z.string()), description: z.string() };
/** Asked of every script, organic or ad. The finished file is checked for the same thing in src/pace.ts. */
export const SECOND: Gate = { name: "Something happens by second two", max: 10, test: "Within the first 2 seconds something visible changes (a number, a card, a photo, a cut) that belongs to the hook. A greeting, a logo or a plain title first scores 0." };
export const AD_GATES: Gate[] = [
  { name: "Stops the right person", max: 15, test: "Within 2 seconds this buyer sees their own situation. A company name, a greeting or a general statement scores 0." },
  SECOND,
  { name: "The problem is felt", max: 15, test: "It is a moment they have lived, with what it costs them. Not a word like stress or quality." },
  { name: "Clear offer", max: 15, test: "A stranger can say what they get, for whom, and what happens after they press the button." },
  { name: "Real proof", max: 15, test: "Every claim has a number, a case or a demonstration that was given by the business. An invented or missing proof scores 0." },
  { name: "Doubt answered", max: 10, test: "The biggest reason not to act is named and answered." },
  { name: "One ask", max: 10, test: "One thing to do, the same as the button, said once and plainly." },
  { name: "Works on mute", max: 5, test: "The problem and the offer are clear with the sound off." },
  { name: "Allowed by Meta", max: 5, test: "Nothing personal about the viewer, no promised results, no invented hurry, no words in capitals." },
];
/** What the person's own ads cost, cheapest enquiry first. */
export function adResults(profileId: number): string[] {
  const rows = [...all("SELECT topic title, ad, leads, script words FROM reels WHERE profile_id=? AND ad!='' AND stage='posted'", profileId), ...all("SELECT title, ad, leads, slides words FROM posts WHERE profile_id=? AND ad!='' AND status='posted'", profileId)]
    .map((r) => ({ ...r, ad: adOf(r)! })).filter((r) => r.ad?.spend && r.leads != null);
  const cost = (r: any) => (r.leads ? r.ad.spend / r.leads : Infinity);
  return rows.sort((a, b) => cost(a) - cost(b)).slice(0, 8).map((r) => `${r.title}${r.ad.opening ? `, opening "${r.ad.opening}"` : ""}: ${r.leads ? `${Math.round(cost(r))} rupees for each enquiry` : "no enquiries"}, ${r.leads} enquiries for ${Math.round(r.ad.spend!)} rupees. Offer: ${r.ad.offer || "from the profile"}`);
}

// ---------- without Claude ----------
const add = (x: string) => `[ADD: ${x}]`;
export function plainCopy(ad: Ad, topic: string, video: boolean) {
  const offer = ad.offer || add("what they get");
  return { openings: ["the moment it hurts", "what it costs them", "the question they ask you"].map((x) => ({ screen: add(x), line: video ? add(`${x}, as one spoken sentence`) : "", why: "" })), texts: [[topic, offer, ad.proof || add("one real proof")].join("\n\n")], headlines: [offer.slice(0, 120)], description: "" };
}
export const plainAdScript = (ad: Ad, topic: string) => ["AD", `For: ${ad.who || add("who should stop")}`, `Offer: ${ad.offer || add("what they get")}`, `Proof: ${ad.proof || add("one real proof")}`, "", "HOOK", `On screen: "${topic.slice(0, 80)}"`, "", "SCRIPT", `You: "${add("the moment it hurts")}"`, `You: "${add("what it costs them")}"`, `You: "${add("why the usual way fails")}"`, `You: "${ad.offer || add("your offer")}"`, `You: "${ad.proof || add("one real proof")}"`, `You: "${add(`the ask: ${GOALS[ad.goal].button.toLowerCase()}`)}"`, "", "SOUND", add("what plays"), "", "CTA", GOALS[ad.goal].button].join("\n");

// ---------- versions ----------
/** The same script with another opening: the first spoken sentence and the first words on screen change, wherever they stand. */
export function withOpening(script: string, o: Opening) {
  const said = unnamed(spoken(script)).split("\n")[0]?.trim();
  if (!said || !script.includes(said)) throw new Error("The first spoken line was not found. Put it in quotes under SCRIPT, like You: \"words\".");
  const shown = /on screen[^:\n]*:\s*["“]?([^"”\n]+)/i.exec(script)?.[1]?.trim();
  const swap = (t: string, a: string | undefined, b: string) => (a && b ? t.split(a).join(b.replace(/["“”]/g, "")) : t);
  // The spoken line first, held by a mark, so that words that stand in both are not changed twice.
  return swap(swap(script.split(said).join("\u0001"), shown, o.screen), "\u0001", o.line || said);
}
