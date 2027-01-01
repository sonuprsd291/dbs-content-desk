// Which Claude model does which job, what it costs, and what is new. The list and the prices come from Claude's own pages once a day.
import { all, setSetting, setting } from "./db.ts";

export type Model = { id: string; name: string; line: string; made: string; in: number; out: number };
/** Known on 26 December 2026. Used until the first update, and when there is no internet. Prices are US dollars for a million tokens. */
const BASE: Model[] = [
  { id: "claude-opus-5-6", name: "Claude Opus 5.6", line: "opus", made: "", in: 4, out: 20 },
  { id: "claude-sonnet-5-6", name: "Claude Sonnet 5.6", line: "sonnet", made: "", in: 2, out: 10 },
  { id: "claude-haiku-5-5", name: "Claude Haiku 5.5", line: "haiku", made: "", in: 0.1, out: 0.5 },
];
const LINES = ["opus", "sonnet", "haiku"]; // the lines this app was tested with
export const START = "claude-opus-5-6";
export const JOBS: Record<string, string> = { write: "Writing scripts and posts", plan: "Changing scripts and planning shots", check: "Scoring scripts", video: "Editing videos", learn: "Studying references", small: "Small jobs" };
const JOB: Record<string, string> = { revise: "plan", shots: "plan", board: "plan", check: "check", video: "video", study: "learn", looks: "learn", playbook: "learn", grow: "learn", craft: "check", cast: "plan", voicetext: "small", voicecheck: "small", captions: "small", core: "plan", coretidy: "plan", arrange: "plan" };
export const jobOf = (purpose: string) => JOB[purpose] ?? "write";

type Saved = { at: string; models: Model[] };
const saved = (): Saved | null => { try { const x = JSON.parse(setting("models", "")); return x.models?.length ? x : null; } catch { return null; } };
export const models = (): Model[] => saved()?.models ?? BASE;
export const best = (line: string, list = models()) => list.filter((m) => m.line === line).sort((a, b) => b.made.localeCompare(a.made))[0];
/** The person's choice. A model that Claude has retired is replaced by the newest of its line, so work never stops. */
export function modelFor(purpose: string, list = models()): Model {
  const job = jobOf(purpose), id = setting(`model_${job}`) || (job === "plan" ? "claude-sonnet-5-6" : START), m = list.find((x) => x.id === id); if (m) return m;
  return best(LINES.find((l) => id.includes(l)) ?? "opus", list) ?? BASE[0];
}
export const costOf = (m: Pick<Model, "in" | "out">, input: number, output: number) => (input * m.in + output * m.out) / 1e6;

/** Reads the price table of Claude's price page. A name with a note, like "(retired...)", or a longer-prompt price is left out. */
export function readPrices(md: string) {
  const out: Record<string, { in: number; out: number }> = {};
  for (const row of md.split("\n")) {
    const c = row.split("|").map((x) => x.trim()); if (c.length < 8 || !/^Claude /.test(c[1])) continue;
    const name = c[1].replace(/ \(for prompts up to.*$/, ""), money = (x: string) => Number(/^\$([\d.]+) \/ MTok/.exec(x)?.[1] ?? NaN), p = { in: money(c[2]), out: money(c[6]) };
    if (!name.includes("(") && p.in > 0 && p.out > 0) out[name] ??= p;
  }
  return out;
}
/** Free: it looks up names and prices and writes nothing with a model. */
export async function updateModels(list: () => Promise<any[]>) {
  const [found, page] = await Promise.all([list(), fetch("https://platform.claude.com/docs/en/about-claude/pricing.md", { signal: AbortSignal.timeout(20_000) }).then((r) => { if (!r.ok) throw new Error(`Price page: ${r.status}`); return r.text(); })]);
  const prices = readPrices(page), next = found.filter((m) => m.lifecycle !== "retired" && m.lifecycle !== "deprecated" && LINES.includes(m.line) && prices[m.display_name]).map((m): Model => ({ id: m.id, name: m.display_name, line: m.line, made: m.created_at, ...prices[m.display_name] }));
  // The newest of each line is enough to choose from, plus whatever is in use now and the ones that were compared.
  const using = new Set(Object.keys(JOBS).map((j) => modelFor(Object.keys(JOB).find((k) => JOB[k] === j) ?? "script").id)), keep = next.filter((m) => using.has(m.id) || tested(m.id) || best(m.line, next)?.id === m.id);
  if (!keep.length) throw new Error("Claude's model list came back empty.");
  setSetting("models", JSON.stringify({ at: new Date().toISOString(), models: keep } satisfies Saved));
}
export const modelsAge = () => { const s = saved(); return s ? Date.now() - Date.parse(s.at) : Infinity; };

/** Sizes measured in the comparison, until the app has its own. */
const SIZE: Record<string, { n: number; input: number; output: number }> = { write: { n: 1, input: 9258, output: 3900 }, plan: { n: 2, input: 27567, output: 12828 }, check: { n: 1, input: 11750, output: 2500 }, video: { n: 1, input: 10500, output: 2100 }, small: { n: 1, input: 460, output: 450 } };
/** What each job used on average, so a price means something. */
function usual() {
  const u: Record<string, { n: number; input: number; output: number }> = {};
  for (const r of all<any>("SELECT purpose, input, output FROM ai_usage WHERE model LIKE 'claude-%' ORDER BY id DESC LIMIT 400")) { const x = (u[jobOf(r.purpose)] ??= { n: 0, input: 0, output: 0 }); x.n++; x.input += r.input; x.output += r.output; }
  return u;
}
export type Tip = { job: string; to: string; text: string };
/** The cheapest line that did the job well on one real script, judged without seeing the names (26 December 2026, plan on 29 December, see README). Studying references was not compared, so it stays on Opus. */
export const VALUE: Record<string, string> = { write: "opus", plan: "sonnet", check: "sonnet", video: "sonnet", learn: "opus", small: "haiku" };
const tested = (id: string) => BASE.some((m) => m.id === id);
/** The newest model of the line that did well, as long as it does not cost more than the one that was compared. */
function pickFor(job: string, list: Model[]) {
  const base = BASE.find((m) => m.line === VALUE[job])!;
  return best(base.line, list.filter((m) => m.in <= base.in && m.out <= base.out)) ?? list.find((m) => m.id === base.id);
}
const nowFor = (job: string, list: Model[]) => modelFor(job === "write" ? "script" : Object.keys(JOB).find((k) => JOB[k] === job)!, list);
export function forSettings() {
  const list = models(), u = usual(), tips: Tip[] = [], no = setting("model_no", "").split(",");
  const jobs = Object.entries(JOBS).map(([id, name]) => {
    const now = nowFor(id, list), pick = pickFor(id, list) ?? now, x = u[id] ?? SIZE[id], newer = best(now.line, list)!;
    const to = pick.id !== now.id ? pick : newer.id !== now.id ? newer : null;
    if (to && !no.includes(`${id}:${to.id}`)) {
      const price = to.out < now.out ? `${Math.round((1 - to.out / now.out) * 100)}% lower price` : to.out > now.out ? "but it costs more" : "at the same price";
      tips.push({ job: id, to: to.id, text: to.line === now.line ? `${name}: ${to.name} is newer, ${price}. Not compared here yet.` : `${name}: ${to.name} ${tested(to.id) ? "did this well in our test" : "is the newer version of the model that did this well in our test"}, ${price}.` });
    }
    return { id, name, now: now.id, pick: id === "learn" ? "" : pick.id, each: Object.fromEntries(list.map((m) => [m.id, x ? costOf(m, x.input / x.n, x.output / x.n) : null])) };
  });
  return { list: list.map(({ id, name }) => ({ id, name })).sort((a, b) => list.find((m) => m.id === b.id)!.out - list.find((m) => m.id === a.id)!.out), jobs, tips, at: saved()?.at ?? "" };
}
export function choose(job: string, id: string) {
  if (!Object.hasOwn(JOBS, job) || !models().some((m) => m.id === id)) throw new Error("Choose a model from the list.");
  setSetting(`model_${job}`, id);
}
export const notNow = (job: string, id: string) => setSetting("model_no", [...new Set([...setting("model_no", "").split(",").filter(Boolean), `${job}:${id}`])].slice(-50).join(","));
