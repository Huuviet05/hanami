import "server-only";
import type { Json } from "@/lib/supabase/database";
import type { Settings } from "@/lib/supabase/client";
import type { session } from "@/features/account/session";
import { sectionEdition, type Edition } from "../session/errata";
import { storedBook } from "../session/storage";
import type { Session } from "../session/cache";
import { sections, type Subject } from "../workbook/plan";
import { shape } from "./edition";
import { range, validatePaper, type Item, type Run } from "./model";

type Member = NonNullable<Awaited<ReturnType<typeof session>>>;
export async function rpc(user: Member, env: Settings, query: Record<string, Json | undefined>, name: "n3_exam" | "n3_review" | "n3_coach" | "n3_planner" | "n3_timed" = "n3_exam") {
  const { data, error } = await user.db.rpc(name, { payload: { ...query, issuer: env.issuer } });
  if (error || !data || Array.isArray(data) || typeof data !== "object") throw Error("Unavailable");
  return data;
}

async function paper(env: Settings, period: Session, skills: Subject[], edition: Edition) {
  const book = await storedBook(env, period, edition);
  const groups = await Promise.all(skills.map(s => book.section(period, s)));
  let index = skills[0] === "V" ? 0 : range(period, skills[0] === "L" ? 2 : 1)[0];
  const items: Item[] = groups.flatMap((group, i) => group.rows.map(row => ({
    ...row, subject: skills[i], index: index++,
  })));
  return { book, items, groups };
}

export async function prepare(env: Settings, period: Session) {
  const edition = sections.map(s => sectionEdition(period, s)).find(v => v !== 1) ?? 1;
  const { book, items, groups } = await paper(env, period, sections, edition);
  validatePaper(items, period);
  const keys = await Promise.all(groups.map(g => g.submit()));
  const assets: Record<string, number> = {};
  for (const row of items) {
    for (const name of [row.sound, ...(row.images ?? [])]) {
      if (!name) continue;
      const [, size, hash] = book.descriptor(name);
      assets[hash + ".bin"] = size;
    }
  }
  return { ...(edition !== 1 ? { edition } : {}), assets, solution: keys.flatMap(k => k.key), choices: items.map(i => i.choices) };
}

export async function questions(env: Settings, run: Run) {
  if (run.status === "done") return (await paper(env, run.period, sections, run.edition ?? 1)).items;
  if (run.status !== "running") return [];
  const skills: Subject[] = run.stage === 0 ? ["V"] : run.stage === 1 ? ["G", "R"] : ["L"];
  const { items } = await paper(env, run.period, skills, run.edition ?? 1);
  return items;
}

export async function mistake(env: Settings, run: Run, index: number) {
  if (run.status !== "done" || !run.key?.[index] || run.marks[index] === run.key[index]) return null;
  const { V, G, R } = shape(run.period);
  const subject = index < V ? "V" : index < V + G ? "G" : index < V + G + R ? "R" : "L";
  const book = await storedBook(env, run.period, run.edition ?? 1);
  const { rows } = await book.section(run.period, subject);
  const row = rows[index - { V: 0, G: V, R: V + G, L: V + G + R }[subject]];
  if (!row) throw Error("Missing question");
  return { item: { ...row, subject, index }, original: run.marks[index] };
}

export async function media(env: Settings, run: Run, name: string) {
  if (run.status !== "done" && (run.status !== "running" || run.stage !== 2 || run.played >= shape(run.period).L))
    return null;
  const { items, book } = await paper(env, run.period, ["L"], run.edition ?? 1);
  if (!items.some(row => (run.status === "done" || row.index === run.pos) &&
    (row.sound === name || row.images?.includes(name)))) return null;
  return book.asset(name);
}
