import { z } from "zod";
import { advance, intervalLabel, schedule } from "../cards/fsrs";
import { levels, type Term } from "./course";

export const ratings = [
  { grade: 1, label: "Quên" }, { grade: 2, label: "Khó" },
  { grade: 3, label: "Nhớ" }, { grade: 4, label: "Dễ" },
] as const;
export type Grade = typeof ratings[number]["grade"];
export const record = z.object({
  level: z.enum(levels), unit: z.int().positive(), stt: z.int().positive(),
  schedule: schedule.extend({ due: z.iso.datetime(), last_review: z.iso.datetime() }),
});
export type Review = z.infer<typeof record>;
export type Progress = Record<string, Review>;

export function readProgress(raw: string | null): Progress {
  if (!raw) return {};
  return z.record(z.string(), record).parse(JSON.parse(raw));
}

export function choices(term: Term, before: Review | undefined, now: number) {
  const at = new Date(now).toISOString();
  const snapshot = { at, due_at: before?.schedule.due ?? at, schedule: before?.schedule ?? null };
  return ratings.map(({ grade, label }) => {
    const { after } = advance(snapshot, grade);
    const entry = record.parse({
      level: term.level, unit: term.unit, stt: term.stt,
      schedule: { ...after, due: after.due.toISOString(), last_review: at },
    });
    return { grade, label, entry, interval: intervalLabel(after.due.getTime() - now) };
  });
}

export const dueTime = (r: Review) => Date.parse(r.schedule.due);
const order = (r: Review) => r.schedule.state === 2 ? 1 : 0;
export function byDue(a: Review, b: Review) {
  return order(a) - order(b) || dueTime(a) - dueTime(b) || a.stt - b.stt;
}

export function lessonQueue(words: Term[], progress: Progress, now: number) {
  const due: Term[] = [];
  const fresh: Term[] = [];
  let upcoming = Infinity;
  for (const word of words) {
    const r = progress[word.id];
    if (!r) fresh.push(word);
    else if (dueTime(r) <= now) due.push(word);
    else upcoming = Math.min(upcoming, dueTime(r));
  }
  due.sort((a, b) => byDue(progress[a.id], progress[b.id]));
  return { due, fresh, first: due[0] ?? fresh[0], upcoming };
}
