// Is this speaker a woman or a man? From the characters of the brand, or from "she" and "he" in the script. Nothing when it cannot be told.
const SHE = /\b(she|her|hers|herself|woman|mother|wife|sister|aunt|madam|girl)\b/gi, HE = /\b(he|him|his|himself|man|father|husband|brother|uncle|sir|boy)\b/gi;
export function womanOrMan(role, text, people = []) {
  const name = role.trim().toLowerCase(), known = people.find((m) => m.name.toLowerCase() === name); if (known) return known.woman ? "woman" : "man";
  const lines = text.split(/(?<=[.!?])\s+|\n+/).filter((x) => x.trim()), says = new RegExp(`(^|[^\\p{L}])${name.replace(/[^\p{L}\p{N} ]/gu, "")}(?!\\p{L})`, "iu"); let w = 0, m = 0;
  // The words of a speaker are about somebody else, so only what is told about this person counts.
  const told = lines.map((x) => (/^\s*\p{Lu}[\p{Lu} ]{1,20}:/u.test(x) ? x.replace(/^[^:]+:\s*/, "") : x));
  told.forEach((x, i) => { if (!says.test(x)) return; const next = told[i + 1] ?? "", near = x + (/^\s*(she|he|her|his)\b/i.test(next) ? ` ${next}` : ""); w += (near.match(SHE) ?? []).length; m += (near.match(HE) ?? []).length; });
  return w > m ? "woman" : m > w ? "man" : "";
}
/** The first voice that fits this speaker and that nobody else has. */
export const voiceFor = (voices, used, is) => { const free = [...voices].reverse().filter(([id]) => !used.includes(id)), fits = (l) => l.find(([, t]) => is && new RegExp(`, ${is}\\b`).test(t)); return (fits(free) ?? (is ? fits([...voices].reverse()) : null) ?? free[0])?.[0] ?? used[0]; };
