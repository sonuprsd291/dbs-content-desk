/** How well a saved reference did for the person who posted it. Numbers come from the public post, never from a login, and nothing is guessed. */
export type Level = "strong" | "usual" | "weak" | "early" | "unknown";
export type Perform = { level: Level; times: number | null; line: string };
type Row = Record<string, any>;
const whole = (v: unknown) => (Number.isInteger(v) && Number(v) >= 0 ? Number(v) : null);
const middle = (a: number[]) => { const b = [...a].sort((x, y) => x - y), n = b.length >> 1; return b.length % 2 ? b[n] : (b[n - 1] + b[n]) / 2; };
/** "Comment FORMS and I will send it" brings comments that say nothing about how good the video is. */
const ASKS = /\b([Cc]omment|COMMENT|[Tt]ype|[Dd]rop|DM|[Dd]m)\b\s*(the word\s*)?(["“”'‘’]\s*[\p{L}\d]|[A-Z]{3,}\b)/u;
/** What the public post says about itself. A number it does not give stays empty. */
export function statsOf(i: Row): Row {
  const o: Row = { likes: whole(i.like_count), comments: whole(i.comment_count), views: whole(i.view_count) }, out: Row = {};
  for (const [k, v] of Object.entries(o)) if (v != null) out[k] = v;
  // When a creator hides the likes, Instagram sends 3 instead of the real number.
  if (out.likes === 3) out.likes = null;
  if (/^\d{8}$/.test(String(i.upload_date ?? ""))) out.posted = String(i.upload_date).replace(/(\d{4})(\d\d)(\d\d)/, "$1-$2-$3");
  if (i.description) out.asks = ASKS.test(String(i.description)) ? 1 : 0;
  return out;
}
const who = (r: Row) => String(r.source ?? "").toLowerCase().split(" (")[0].trim();
const x1 = (n: number) => (n >= 10 ? String(Math.round(n)) : String(Math.round(n * 10) / 10));
/** Best comparison first: the creator's usual views, then the same creator's other saved posts, then all saved references. */
export function judge(r: Row, all: Row[], now = Date.now()): Perform {
  const others = all.filter((x) => x.id !== r.id && x.likes != null), same = others.filter((x) => who(x) && who(x) === who(r));
  let times: number | null = null, line = "", own = true;
  if (r.views && r.usual) { times = r.views / r.usual; line = `${x1(times)} times this creator's usual views.`; }
  else if (r.likes == null) return { level: "unknown", times: null, line: r.stats_at ? "The post does not show its likes, so we cannot tell how it did." : "Its numbers are not known yet." };
  else if (same.length >= 3) { times = r.likes / Math.max(1, middle(same.map((x) => x.likes))); line = `${x1(times)} times the likes of this creator's other posts you saved.`; }
  else if (others.length >= 5) { own = false; times = r.likes / Math.max(1, middle(others.map((x) => x.likes))); line = times < 0.5 ? "It has fewer likes than most of your references, but it may be a small account. Add the creator's usual views to be sure." : `${x1(times)} times the likes of your other references. A big account gets more likes anyway, so add the creator's usual views to be sure.`; }
  else return { level: "unknown", times: null, line: "Save a few more references, then we can compare." };
  const days = r.posted ? (Date.parse(String(r.stats_at || new Date(now).toISOString())) - Date.parse(r.posted)) / 86_400_000 : 99;
  if (times < 2 && days < 5) return { level: "early", times, line: "It was only a few days old when we checked, so it is too early to tell." };
  // Against other people's posts the size of the account decides a lot: only a very big lead counts, and nobody is called weak.
  if (!own) return { level: times >= 5 ? "strong" : times >= 0.5 ? "usual" : "unknown", times, line };
  return { level: times >= 2 ? "strong" : times <= 0.5 ? "weak" : "usual", times, line };
}
const RANK: Record<Level, number> = { strong: 0, usual: 1, early: 2, unknown: 2, weak: 3 };
export const better = (a: Perform, b: Perform) => RANK[a.level] - RANK[b.level] || (b.times ?? 0) - (a.times ?? 0);
/** One line for Claude, so a proven video teaches more than an unproven one. */
export const performText = (r: Row, p: Perform) => `${{ strong: "Strong", usual: "Usual", weak: "Weak", early: "Too new to tell", unknown: "Not known" }[p.level]}. ${p.line}${r.asks ? " It asks people to comment a word, so its comments do not prove interest." : ""}`;
export const PROOF = "How each reference performed is given. Learn most from strong ones. A usual one, one that is too new or one that is not known can support a rule. A weak one is never the only reason for a rule, except in Avoid. Do not call something proven when its performance is not known, and never state numbers that are not given.";
