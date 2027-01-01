import { sessions, type Session, type SessionItem } from "../session/cache";
import type { Subject } from "../workbook/plan";
import type { Edition } from "../session/errata";
import { shape } from "./edition";

export const periods = sessions;
export const parts = ["Từ vựng", "Ngữ pháp và đọc hiểu", "Nghe hiểu"] as const;
export const minutes = [30, 70, 40];
export type Item = SessionItem & { subject: Subject; index: number };
export type History = {
  id: string; period: Session; stage: number; status: "running" | "break" | "done" | "incident" | "abandoned";
  score: number | null; elapsed: number[]; total: number; created_at: string;
};
export type Lobby = { available: boolean; active: Session | null; history: History[] };
export type Run = Omit<History, "total" | "created_at"> & {
  edition?: Edition;
  marks: number[]; flags: number[]; pos: number; revision: number; played: number; checkpoint: number;
  faults: number; saved: string; deadline: string; now: string; key?: number[];
};
export type Sheet = { pos: number; marks: number[]; flags: number[]; checkpoint: number };

export function range(period: Session, stage: number): [number, number] {
  const { V, G, R, L } = shape(period);
  const end = V + G + R;
  return stage === 0 ? [0, V] : stage === 1 ? [V, end] : [end, end + L];
}

export function sliceSheet(run: Run): Sheet {
  const [start, end] = range(run.period, run.stage);
  return {
    pos: run.pos, checkpoint: run.checkpoint, marks: run.marks.slice(start, end),
    flags: run.flags.filter(n => n >= start && n < end),
  };
}

export function validatePaper(items: Item[], period: Session) {
  const { V, G, R, L } = shape(period);
  const expected = 'V'.repeat(V) + 'G'.repeat(G) + 'R'.repeat(R) + 'L'.repeat(L);
  if (items.map(i => i.subject).join('') !== expected) throw Error('Incomplete paper');
  const sounds = items.filter(i => i.subject === 'L');
  if (new Set(sounds.map(i => i.sound)).size !== L || sounds.some(i => !i.sound ||
    ((i.group === 1 || i.group === 4) && !i.images?.length && !i.options.every(Boolean))))
    throw Error('Incomplete listening');
  const seen = new Set<string>();
  const texts = new Map<string, number>();
  for (const row of items) {
    const identity = JSON.stringify([row.subject, row.prompt, row.passage, row.options, row.sound]);
    if (seen.has(identity)) throw Error("Duplicate question " + row.index);
    seen.add(identity);
    if (row.subject === "R" && row.passage) texts.set(row.passage, (texts.get(row.passage) ?? 0) + 1);
  }
  // December 2015 has a separate reference table for the final question.
  const groups = period === "2015-12" ? "1,1,1,1,3,3,4,1,1" : "1,1,1,1,3,3,4,2";
  if ([...texts.values()].join() !== groups) throw Error("Incomplete passage");
}

export type Timing = { before: number; after: number };

export function examDeadline(run: Pick<Run,"deadline"|"now">, sent: number, received: number, timing?: Timing) {
  const rtt = received - sent;
  const valid = timing && timing.before >= 0 && timing.after >= 0 && timing.before + timing.after <= rtt;
  // Estimate only the unknown network and database round trip symmetrically.
  // Keep the whole computation on the monotonic clock of the current tab.
  const sampled = (sent + received + (valid ? timing.before - timing.after : 0)) / 2;
  return sampled + (Date.parse(run.deadline) - Date.parse(run.now));
}

export function clock(seconds: number) {
  const n = Math.max(0, Math.ceil(seconds));
  return String(Math.floor(n / 60)).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0");
}

export function stats(marks: number[], key: number[], rows: Item[]) {
  const wrong = rows.filter(r => marks[r.index] && marks[r.index] !== key[r.index]);
  const blank = rows.filter(r => !marks[r.index]);
  return { wrong, blank, correct: rows.length - wrong.length - blank.length };
}
