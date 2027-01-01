// The kinds of script. A story is one of them. Which ones a business gets follows its own references.
export type FormKey = "talk" | "story" | "skit" | "steps" | "compare" | "numbers" | "pov" | "line";
export const FORM_KEYS = ["talk", "story", "skit", "steps", "compare", "numbers", "pov", "line"] as const satisfies readonly FormKey[];
type Form = { name: string; idea: string; words: [number, number]; secs: string; build: string; check: string };
export const FORMS: Record<FormKey, Form> = {
  talk: { name: "Talking to the camera", idea: "one clear opinion, answer, warning or piece of advice that the person says straight to the camera", words: [70, 130], secs: "25 to 50 seconds",
    build: `One real person looks into the camera and talks to one viewer. Nobody else speaks and nothing is acted out. There is no example character with a name, no "Let's say", and no plot.
- First line: the claim, the mistake or the customer's question itself, said the way one would say it across a table. It can be an opinion that some people will not like.
- Then at once why it matters to this viewer. Then the reason, in the speaker's own words as I or we, out of daily work. One everyday comparison or one small example at most, in one or two sentences.
- Then what to do instead: one thing done properly, or up to 3 short points that are each said in one breath.
- It sounds spoken: short and long sentences mixed, a question now and then, a thought that turns. No slogans, no list read out loud.
- The last sentence lands the point. Then one short ask.
Every spoken line is You: "words". The stage directions say how it is filmed: where the person stands or walks, how close the camera is, what the hands do, where the picture changes every 3 to 5 seconds (closer, another side, an example card, a real screen), so that one person alone can film it with a phone.`,
    check: "One person talks to one viewer. It makes one clear point, gives a reason the viewer believes, and says what to do. No invented character and no plot. It can be said in one take without sounding read." },
  story: { name: "Story", idea: "one person like the viewer who is in trouble or finds something out too late", words: [120, 190], secs: "45 to 70 seconds", build: "", check: "" },
  skit: { name: "Acted scene", idea: "a funny or painfully familiar exchange between two people, such as a client and an agency or a platform and an owner", words: [60, 120], secs: "20 to 45 seconds",
    build: `A short acted scene, played by two people or by one person in two roles. The viewer laughs because it is exactly like that.
- It starts in the middle of the talk, with the line that makes one of them look up. No narrator explains who they are; their first words show it.
- Short lines, back and forth. Each answer makes it more absurd or more uncomfortable, three steps at most.
- The last line turns it round: the joke and the truth in one. Only then, if it helps, one plain sentence to the camera with what to take from it, and one short ask.
No lesson in the middle, and no list. Nobody is made fun of for where they come from, how they speak or how they look.`,
    check: "It is clear within 3 seconds who talks to whom. Each line raises it. The last line is a real turn. Nobody explains the joke." },
  steps: { name: "Show how it works", idea: "something the viewer can see step by step: how one job is done, what happens after a click, how to check or fix a thing", words: [80, 150], secs: "30 to 60 seconds",
    build: `An explanation that can be watched. Every line has something to see.
- First line: the result or the problem of doing it wrong, and for whom it is. Never "In this video".
- Then 3 to 5 steps in their real order. Each step is one thing that is done and what changes because of it. Use one and the same example from the trade all the way through, shown as a thing, a screen or a paper, not as the story of a person.
- One step is the one most people get wrong. Say so, and why.
- End with the finished result, next to how it began, and one short ask.`,
    check: "A stranger could do it or retell it after one viewing. 3 to 5 steps in the right order, each with something to see, and the one that goes wrong most often is named." },
  compare: { name: "Side by side", idea: "two or three versions of one thing next to each other: bad and good, cheap and right, before and after", words: [50, 110], secs: "20 to 40 seconds",
    build: `The same thing shown in two or three versions next to each other.
- First line: what is compared, and why the viewer should care which one is theirs.
- Then 3 or 4 points. At each point the weak version first, then the strong one, in the same order and with words as short as possible. The difference can be seen and not only heard.
- Concrete examples, such as the real words on a page or a message, never "bad design" and "good design".
- End with the one difference that matters most, and the question which one theirs is.`,
    check: "Always the same order, 3 or 4 points, every difference can be seen and is concrete. The viewer knows at the end which version is theirs." },
  numbers: { name: "One simple sum", idea: "one small calculation or count that changes how the viewer sees the matter", words: [50, 110], secs: "20 to 40 seconds",
    build: `One small sum, done in front of the viewer.
- First line: the number that looks good or bad, and the doubt about it.
- Then the sum, one figure at a time, with round and easy numbers. Every number is real from the profile, or clearly an example: "Let's say". Never a result that sounds like a client's.
- The turn is the last line of the sum: the number that really counts.
- Then how the viewer does the same sum with their own numbers, in one or two sentences, and one short ask.`,
    check: "One sum with easy numbers that is right and can be followed by ear. Each number is real or called an example. The viewer can do it with their own numbers." },
  pov: { name: "POV", idea: "a moment everybody in this trade knows, seen through the viewer's own eyes", words: [10, 50], secs: "10 to 20 seconds",
    build: `One moment the viewer has lived, almost without words.
- One line stays on the screen from the first frame: "POV:" and the situation, in at most 12 words.
- 2 to 4 pictures that each say it without an explanation: the face, the phone, the place. What is said are 1 to 5 very short lines.
- The last picture is the surprise or the contrast. No lesson. The ask stands in the caption, not in the video.`,
    check: "Understood without sound, from one line on screen. The viewer thinks of one person to send it to. It ends on a surprise, without a lesson." },
  line: { name: "One strong line", idea: "one thought about the brand or the trade, short enough to be remembered", words: [12, 40], secs: "8 to 18 seconds",
    build: `One thought, in 2 to 4 short sentences that are spoken and stand large on the screen.
- The first sentence is complete within 2 seconds and says something the viewer has not heard put like that.
- The last one turns it or completes it. No explanation, no list, no example, no story.
- It is true, and it fits only this business. A line that any company could post is not good enough.`,
    check: "One thought that can be repeated from memory after one viewing. It is not a slogan any company could use." },
};
export const isForm = (x: any): x is FormKey => typeof x === "string" && Object.hasOwn(FORMS, x);
/** What kind a saved reference or a format is, from its own description. */
export function formFrom(text: string): FormKey | null {
  const t = (text ?? "").toLowerCase(); if (!t.trim()) return null;
  if (/talking head|walk-and-talk|to (the )?camera|vlog/.test(t)) return "talk"; if (/\bpov\b/.test(t)) return "pov"; if (/skit|parody|comedy|one side of the call/.test(t)) return "skit";
  if (/presenter|founder|contrarian|over the face|say no to|cut-out over/.test(t)) return "talk"; if (/chart|case study|whiteboard|\bsum\b|cost check/.test(t)) return "numbers"; if (/kinetic text|moving (text|words)|one line|one point/.test(t)) return "line";
  if (/comparison|bad ?\/|\bversus\b|side by side/.test(t)) return "compare"; if (/explainer|demo|showcase|tutorial|tour|journey|system|plan|check|screen/.test(t)) return "steps"; return null;
}
/** How many of each kind the next ideas get: what the references do most, always some for the camera, and never mostly one kind. */
export function mixForms(formats: string[], n: number): FormKey[] {
  const seen = formats.map(formFrom).filter(Boolean), faceless = seen.length >= 3 && !seen.includes("talk"); // this business never shows a person talking
  const base: Record<FormKey, number> = { talk: faceless ? 0.5 : 2, story: 2, steps: 1, compare: 1, skit: 1, numbers: 1, pov: 0.5, line: 0.5 }, w = { ...base }; for (const k of seen) w[k!]++;
  const sum = Object.values(w).reduce((a, b) => a + b, 0), cap = Math.max(1, Math.ceil(n * 0.4)), got = Object.fromEntries(FORM_KEYS.map((k) => [k, Math.min(cap, Math.floor((w[k] / sum) * n))])) as Record<FormKey, number>, count = () => Object.values(got).reduce((a, b) => a + b, 0);
  if (n >= 4) { if (!faceless) got.talk = Math.max(got.talk, Math.round(n * 0.2)); got.story = Math.max(1, Math.min(got.story, Math.floor(n * 0.3))); } else if (n && !faceless) got.talk = Math.max(got.talk, 1);
  const room = (k: FormKey) => got[k] < cap && !(k === "story" && got.story >= Math.max(1, Math.floor(n * 0.3)));
  while (count() < n) { const k = FORM_KEYS.filter(room).sort((a, b) => w[b] / (got[b] + 1) - w[a] / (got[a] + 1))[0]; got[k]++; }
  while (count() > n) { const k = FORM_KEYS.filter((x) => got[x] > (x === "talk" && !faceless ? 1 : 0)).sort((a, b) => w[a] / got[a] - w[b] / got[b])[0]; got[k]--; }
  return FORM_KEYS.flatMap((k) => Array(got[k]).fill(k));
}
/** The kind of this Reel: what was chosen, or what its reference and format are. */
export const formOf = (reel: any, ref?: any, skill?: any): FormKey => (isForm(reel.form) ? reel.form : formFrom(ref?.format ?? "") ?? formFrom(`${skill?.name ?? ""} ${skill?.use_when ?? ""}`) ?? "story");
/** The words that are spoken in a script, counted. */
export const spokenCount = (script: string) => (script.split(/\n(?:CAPTION|SOUND|SHOT NOTES)\b/)[0].split(/\nSCRIPT\b/)[1] ?? "").split("\n").map((l) => /^(?!on screen|words on)[^:[\n]{1,40}:\s*"(.*)"?\s*$/i.exec(l)?.[1] ?? "").join(" ").split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
