// Every fact and every promise in a script or post, found on this computer. In some trades a wrong one is not only bad style: it is against the rules.
import { adOf, wordsOf } from "./ads.ts";
import { patch, all, db } from "./db.ts";
import { captionOf } from "./content.ts";
import { pieceWords, piecesOf } from "./posters.ts";
import { spoken } from "./voice.ts";
import type { Video } from "./video.ts";

const w = (list: string) => `(?<![\\p{L}\\p{N}\\p{M}])(?:${list.split("|").map((x) => (x.endsWith("*") ? x.slice(0, -1) + "[\\p{L}\\p{M}]*" : x)).join("|")})(?![\\p{L}\\p{N}\\p{M}])`;
const rx = (...lists: string[]) => new RegExp(lists.map(w).join("|"), "giu");
export type Rule = { name: string; /** The trades it is for. */ trade?: RegExp; /** Words that need proof before anything goes out. */ hard: RegExp; /** What makes a sentence a claim in this trade. */ claims: RegExp; tip: string };

/** In every trade with rules: a word that leaves no room for doubt. */
const HARD = "guarant*|cures?|cured|100 ?%|100 percent|hundred percent|100 pratishat|100 feesad|sau pratishat|best in (?:india|the world|the country|delhi|mumbai|bangalore|bengaluru)|india['’]s (?:best|no\\.? ?1|number (?:one|1)|#1)|bharat ka (?:sabse|no\\.? ?1)|world['’]s best|no\\.? ?1|number (?:one|1)|risk[- ]free|zero risk|no risk|never fails?|always works?|miracle*|permanent(?:ly)?|forever|pakka|pakki|गारंटी|गारन्टी|पक्का|पक्की|100 प्रतिशत|100 फीसदी|सौ प्रतिशत|शत[- ]प्रतिशत|नंबर वन|नंबर 1|हमेशा के लिए|चमत्कार*";
const FACT = "proven|proof|tested|certified|approved|recommend*|stud(?:y|ies)|research|scientific*|clinical*|experts?|doctors?|results?|works?|better|best|fastest|cheapest|lowest|highest|most (?:people|patients|customers|clients|students|investors)|safe|safest|trusted|leading|top (?:rated|clinic|institute|company|brand|\\d+)|increas*|reduc*|improv*|boost*|save[sd]?|double[sd]?|sabse|behtar|asar|asardar|fayda|surakshit|सबसे|बेहतर|असर*|फायदा|फ़ायदा|सुरक्षित|प्रमाणित|डॉक्टर*";
const PROMISE = "guarant*|will|you['’]ll|we['’]ll|promise[sd]?|ensures?|assured?|milega|milegi|milenge|hoga|hogi|honge|jayega|jayegi|karenge|मिलेगा|मिलेगी|मिलेंगे|होगा|होगी|होंगे|जाएगा|जाएगी|करेंगे|वादा";
const rule = (name: string, trade: string, hard: string, claims: string, tip: string): Rule => ({ name, trade: new RegExp(w(trade), "iu"), hard: rx(HARD, hard), claims: rx(FACT, claims), tip });
/** The first one that fits the trade is used. Supplements come before medicine, because "health supplements" is both. */
export const RULES: Record<string, Rule> = {
  supplements: rule("Supplements", "supplement*|nutraceutical*|protein powder|whey|vitamins?|multivitamin*|ayurved*|herbal (?:medicine|tablet|capsule|juice)s?|weight (?:loss|gain)|gummies|immunity",
    "no side[- ]effects?|without (?:any )?side[- ]effects?|zero side[- ]effects?|side[- ]effect[- ]free|instant(?:ly)?|overnight|replaces? (?:your )?medicines?|jad se|koi side[- ]effect nahi|जड़ से|बिना साइड इफेक्ट|तुरंत|रातों[- ]रात", "treat*|prevent*|heal*|relie*|immunity|weight|fat|kg|kilos?|energy|diabet*|sugar|pain|muscle*|इलाज|वजन|दर्द|शुगर", "A supplement may support health. It may never be said to treat, cure or prevent an illness."),
  pharma: rule("Medicine and clinics", "pharma*|medicines?|medical|clinics?|hospitals?|doctors?|dentists?|dental|physio*|dermat*|gynaec*|ivf|surge(?:on|ons|ry)|skin care clinics?|homeopath*|diagnostic*|pathology|eye care|health ?care",
    "no side[- ]effects?|without (?:any )?side[- ]effects?|zero side[- ]effects?|side[- ]effect[- ]free|painless|pain[- ]free|completely safe|instant(?:ly)?|overnight|jad se|koi side[- ]effect nahi|जड़ से|बिना साइड इफेक्ट|बिना दर्द|तुरंत", "treat*|prevent*|heal*|relie*|surger*|patients?|success|diabet*|cancer|pain|disease*|इलाज|मरीज*|बीमारी|दर्द", "Say what a treatment can help with and for whom. A promise of a result needs proof, and some illnesses may not be advertised at all."),
  finance: rule("Money and investing", "financ*|invest*|mutual funds?|stock ?market|stocks?|trading|traders?|insurance|loans?|credit cards?|wealth|bank(?:s|ing)?|crypto*|chartered accountants?|tax(?:es|ation)?|sip|nbfc",
    "assured returns?|fixed returns?|sure ?shot|double your money|paisa double|no loss|loss[- ]free|get rich|easy money|tax[- ]free|instant approval|पैसा डबल|पैसा दोगुना|पक्का रिटर्न", "returns?|profits?|interest|earn*|income|loss(?:es)?|approval|premium|claim settlement|crores?|lakhs?|munafa|kamai|मुनाफा|कमाई|ब्याज|रिटर्न", "Past returns do not promise future ones. Name the period and the source of every number."),
  education: rule("Teaching and courses", "educat*|coaching|schools?|colleges?|tuitions?|tutors?|courses?|academy|institutes?|training|ed ?tech|universit*|neet|jee|upsc|ielts|spoken english|study abroad",
    "assured (?:job|placement|admission|selection|visa)s?|sure ?shot|job pakki|selection pakka|get (?:a|your) (?:job|visa) for sure|नौकरी पक्की|सिलेक्शन पक्का", "placements?|placed|selections?|selected|students?|marks|ranks?|rankers?|toppers?|pass(?:ed)?|salary|package|lpa|admissions?|jobs?|visa|naukri|नौकरी|सिलेक्शन|टॉपर*|रैंक", "Show how many students, out of how many, and in which year. A job or a rank can never be promised."),
  general: { name: "Any other business", hard: rx(HARD), claims: rx(FACT), tip: "Every number and every promise needs something you could show if a customer asks." },
};
const auto = (p: any) => Object.entries(RULES).find(([, x]) => x.trade?.test(`${p.niche ?? ""} ${p.offers ?? ""}`))?.[0] ?? "";
/** Which rules a brand has: chosen by the person, or found from what it does. An agency that works for clinics is an agency. */
export const ruleOf = (p: any): string => (p.claims === "off" ? "" : Object.hasOwn(RULES, p.claims ?? "") ? p.claims : /\b(agency|agencies|marketing|software|web design)\b/i.test(p.niche ?? "") ? "" : auto(p));

export type Claim = { key: string; text: string; where: string; promise: boolean; /** The words that need proof. */ hard: string[]; source: string; proof: boolean };
type Kept = Record<string, { source?: string; proof?: boolean }>;
export const keyOf = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}\p{M}%]+/gu, " ").trim();
const NO = /(?:^|[^\p{L}\p{M}])(?:no one|nobody|not|never|none|cannot|nahi|nahin|नहीं|(?:can|do|does|is|are|wo)n['’]?t)(?:\s+[\p{L}\p{M}'’]+){0,3}\s+$/iu, NOT_AFTER = /^\s*(?:[\p{L}\p{M}]+\s+){0,2}(?:nahi|nahin|नहीं)(?![\p{L}\p{M}])/iu, NUMBER = /\p{Nd}/u;
/** "Don't miss our guaranteed returns" promises them, although it begins with a no. */
const YES = /(?:^|[^\p{L}\p{M}])(?:why\s+not|(?:don['’]?t|do\s+not|never)\s+(?:miss|wait|forget|skip|lose|ignore|delay))(?:\s+[\p{L}\p{M}'’]+){0,3}\s+$/iu;
/** The strong words of a sentence. "No one can guarantee this" says the opposite, so it is fine. */
export function hardIn(text: string, r: Rule): string[] {
  const out: string[] = [];
  // "never fails" and "no risk" begin with a no themselves, so only the words before count.
  for (const m of text.matchAll(r.hard)) if ((!NO.test(text.slice(0, m.index)) || YES.test(text.slice(0, m.index))) && !NOT_AFTER.test(text.slice(m.index + m[0].length))) out.push(m[0].toLowerCase());
  return [...new Set(out)];
}
/** "Hook:" and "Part 2:" only say where the words stand. "Guaranteed returns:" is a promise, so it stays. */
const unlabel = (l: string) => l.replace(/^\s*[\p{Lu}][\p{L}\d ]{0,18}:\s+/u, (x) => (Object.values(RULES).some((r) => [...x.matchAll(r.hard)].length) ? x : ""));
const has = (r: RegExp, t: string) => { r.lastIndex = 0; const y = r.test(t); r.lastIndex = 0; return y; }, promises = rx(PROMISE);
const sentences = (t: string) => t.split("\n").flatMap((l) => unlabel(l).replace(/#[\p{L}\p{N}\p{M}_]+/gu, " ").split(/(?<=[.!?।])\s+/)).map((x) => x.replace(/\s+/g, " ").trim()).filter((x) => /\p{L}/u.test(x));
/** Every claim once, in the order they are said. A question is only listed when it holds a strong word. */
export function claimsIn(parts: { where: string; text: string }[], r: Rule, kept: Kept = {}): Claim[] {
  const out: Claim[] = [];
  for (const { where, text } of parts) for (const t of sentences(text)) {
    const key = keyOf(t), hard = hardIn(t, r), promise = has(promises, t); if (out.some((x) => ` ${x.key} `.includes(` ${key} `))) continue;
    if (!hard.length && (/\?["'”’]?$/.test(t) || !(promise || NUMBER.test(t) || has(r.claims, t)))) continue;
    out.push({ key, text: t, where, promise, hard, source: kept[key]?.source ?? "", proof: !!kept[key]?.proof });
  }
  return out;
}
const keptOf = (row: any): Kept => { try { return JSON.parse(row.proof || "{}"); } catch { return {}; } };
const videoWords = (v: Video | null) => (v ? [v.hook, ...(v.say ?? []), ...v.items.filter((x) => !x.off).map((x) => x.text), ...(v.scenes ?? []).filter((x) => !x.off).flatMap((x) => [x.title, ...x.rows.map((y) => [y.text, y.value].filter(Boolean).join(" "))]), v.ask].filter(Boolean).join("\n") : "");
export type Found = { rule: string; tip: string; list: Claim[]; open: number };
const found = (p: any, row: any, parts: { where: string; text: string }[]): Found | null => {
  const k = ruleOf(p); if (!k) return null; const list = claimsIn(parts.filter((x) => x.text), RULES[k], keptOf(row)); return { rule: RULES[k].name, tip: RULES[k].tip, list, open: list.filter((x) => x.hard.length && !x.proof).length };
};
/** What a Reel says: its script, its caption, the words of an ad, and what is really in the finished video. */
export const reelClaims = (p: any, r: any, v: Video | null) => found(p, r, [{ where: "Script", text: spoken(r.script ?? "") }, { where: "Caption", text: captionOf(r.script ?? "") }, { where: "Ad text", text: wordsOf(adOf(r)) }, { where: "Video", text: videoWords(v) }]);
export const postClaims = (p: any, x: any) => { const list = (t: any) => (typeof t === "string" ? JSON.parse(t || "[]") : t ?? []) as any[]; return x.status === "plan" ? null : found(p, x, [{ where: "Title", text: x.title ?? "" }, { where: "Slides", text: [...list(x.slides), ...pieceWords(piecesOf(x))].join("\n") }, { where: "Video", text: list(x.lines).filter((l) => !l.off).map((l) => l.text).join("\n") }, { where: "Script", text: x.type === "video" || x.type === "story" ? spoken(x.body ?? "") || (x.body ?? "") : "" }, { where: "Caption", text: x.caption ?? "" }, { where: "Ad text", text: wordsOf(adOf(x)) }]); };
/** The answer belongs to the exact words, so a sentence that is changed is asked about again. */
export function answer(table: "posts" | "reels", row: any, now: Claim[], b: any) {
  const c = now.find((x) => x.key === b.key); if (!c) throw new Error("These words changed. Look at the list again."); const had = keptOf(row);
  const next = { source: typeof b.source === "string" ? b.source.trim().slice(0, 300) : c.source, proof: typeof b.proof === "boolean" ? b.proof : c.proof };
  const live = Object.fromEntries(Object.entries({ ...had, [c.key]: next }).filter(([, x]) => x.source || x.proof).slice(-200)); patch(table, row.id, { proof: JSON.stringify(live) });
}
export const STOP = "Some words need proof before this goes out. Open the claims check, then tick I have proof or change the words.";

for (const t of ["posts", "reels"]) if (!all<{ name: string }>(`PRAGMA table_info(${t})`).some((x) => x.name === "proof")) db.exec(`ALTER TABLE ${t} ADD COLUMN proof TEXT NOT NULL DEFAULT ''`);
