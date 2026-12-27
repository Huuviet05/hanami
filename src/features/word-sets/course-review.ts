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
const minute = 60_000;
const learnAhead = 20 * minute;
const firstEasyDays = 3;

export function readProgress(raw: string | null): Progress {
  if (!raw) return {};
  return z.record(z.string(), record).parse(JSON.parse(raw));
}

export function choices(term: Term, before: Review | undefined, now: number) {
  const at = new Date(now).toISOString();
  const snapshot = { at, due_at: before?.schedule.due ?? at, schedule: before?.schedule ?? null };
  return ratings.map(({ grade, label }) => {
    const { after } = advance(snapshot, grade, firstEasyDays);
    // Hard repeats the current step after the first 1m → 10m transition.
    // On the first step FSRS uses the midpoint (5m30s, shown as <6m).
    if (before?.schedule.state === 1 && before.schedule.learning_steps > 0 && grade === 2) {
      after.due = new Date(now + 10 * minute);
    }
    const entry = record.parse({
      level: term.level, unit: term.unit, stt: term.stt,
      schedule: { ...after, due: after.due.toISOString(), last_review: at },
    });
    const delay = after.due.getTime() - now;
    const shortStep = (after.state === 1 || after.state === 3) && delay <= learnAhead;
    const interval = shortStep ? "<" + Math.ceil(delay / minute) + " phút" : intervalLabel(delay);
    return { grade, label, entry, interval, exact: intervalLabel(delay) };
  });
}

export const dueTime = (r: Review) => Date.parse(r.schedule.due);

// Each card belongs to at most one visible column. Learning steps move into
// the due column as soon as the lesson queue can serve them.
export type Counts = { fresh: number; learning: number; due: number };
export function courseCounts(progress: Progress, now: number) {
  const seen = new Map<string, Review>();
  for (const r of Object.values(progress)) seen.set(r.level + "/" + r.stt, r);
  return (level: Term["level"], from: number, to: number): Counts => {
    const counts = { fresh: 0, learning: 0, due: 0 };
    for (let i = from; i <= to; i++) {
      const r = seen.get(level + "/" + i);
      if (!r) counts.fresh++;
      else if (dueTime(r) <= now) counts.due++;
      else if (r.schedule.state === 1 || r.schedule.state === 3) counts.learning++;
    }
    return counts;
  };
}
const order = (r: Review) => r.schedule.state === 2 ? 1 : 0;
export function byDue(a: Review, b: Review) {
  return order(a) - order(b) || dueTime(a) - dueTime(b) || a.stt - b.stt;
}

export function lessonQueue(words: Term[], progress: Progress, now: number) {
  const due: Term[] = [];
  const fresh: Term[] = [];
  let upcoming = Infinity;
  let ahead: Term | undefined;
  for (const word of words) {
    const r = progress[word.id];
    if (!r) fresh.push(word);
    else if (dueTime(r) <= now) due.push(word);
    else {
      const at = dueTime(r);
      upcoming = Math.min(upcoming, at);
      if ((r.schedule.state === 1 || r.schedule.state === 3) && at <= now + learnAhead &&
        (!ahead || at < dueTime(progress[ahead.id]))) ahead = word;
    }
  }
  due.sort((a, b) => byDue(progress[a.id], progress[b.id]));
  const first = due[0] ?? fresh[0];
  return { due, fresh, first, upcoming, ahead: first ? undefined : ahead };
}
