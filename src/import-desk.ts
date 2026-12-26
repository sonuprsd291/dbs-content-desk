// Brings the old Content Desk into one profile. Safe to run again: nothing that is already there is changed or doubled.
// npm run import:desk -- <file.json> <folder with the reference videos> [profile id]
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { all, insert, one, patch } from "./db.ts";
import { addRef, look, playbookOf } from "./learn.ts";

const [file, folder, pid = "1"] = process.argv.slice(2);
if (!file || !folder) { console.error("Give the export file and the folder with the reference videos."); process.exit(1); }
const p = one("SELECT * FROM profiles WHERE id=?", Number(pid));
if (!p) { console.error("There is no profile with that number."); process.exit(1); }
const d = JSON.parse(await readFile(file, "utf8")), ids = new Map<string, number>(), have = all("SELECT * FROM refs WHERE profile_id=?", p.id);
let added = 0, filled = 0; const todo: number[] = [];
for (const r of d.refs) {
  const old = have.find((x) => x.link.includes(`/${r.code}`)), id = old?.id ?? addRef(p, { title: r.title, link: r.link, source: r.source, learn: r.learn });
  ids.set(r.id, id); if (!old) added++;
  if (old?.study) continue;
  const video = path.join(folder, r.file), there = await stat(video).catch(() => null);
  patch("refs", id, { key: r.file, video: there ? video : "", format: r.format, language: r.language, hook: r.hook, structure: r.structure, words: r.words, verdict: old?.verdict || r.verdict, why: r.why, likes: r.likes, comments: r.comments, learn: r.learn, study: JSON.stringify(r.study), studied_by: "Claude", studied_at: new Date().toISOString() });
  filled++; if (there) todo.push(id); else console.log("Video not found:", r.file);
}
// Frames, sound and facts, four videos at a time.
await Promise.all(Array.from({ length: 4 }, async () => { for (let id; (id = todo.shift()); ) await look(id).catch((e) => console.log("Could not read the video of", id, e.message)); }));
if (!p.refs_folder) patch("profiles", p.id, { refs_folder: path.resolve(folder) });
const map = (a: string[]) => a.map((x) => ids.get(x)).filter((x) => x);
const skill = new Map<string, number>();
for (const s of d.skills) {
  const old = one("SELECT id FROM skills WHERE profile_id=? AND key=?", p.id, s.key);
  skill.set(s.key, old?.id ?? insert("skills", { profile_id: p.id, ...s, steps: JSON.stringify(s.steps), refs: JSON.stringify(map(s.refs)) }));
}
let reels = 0;
for (const r of d.reels) {
  if (one("SELECT 1 FROM reels WHERE profile_id=? AND key=?", p.id, r.key)) continue;
  const { skill: sk, ref, viral, shots, ...o } = r;
  insert("reels", { profile_id: p.id, ...o, skill_id: skill.get(sk) ?? null, ref_id: ids.get(ref) ?? null, viral: viral ? JSON.stringify(viral) : "", shots: shots ? JSON.stringify(shots) : "" }); reels++;
}
if (!playbookOf(p.id)) insert("playbooks", { profile_id: p.id, data: JSON.stringify({ ...d.book, parts: d.book.parts.map((x: any) => ({ ...x, rules: x.rules.map((y: any) => ({ ...y, refs: map(y.refs) })) })) }), based_on: d.refs.length, by: "Claude" });
console.log(`References: ${filled} filled in, ${added} new. Reels: ${reels} new. Formats: ${skill.size}. Playbook ready.`);
