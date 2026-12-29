import { sessions, type Session, type SessionItem } from "../session/cache";
import { catalog } from "../session/catalog";
import type { Subject } from "../workbook/plan";

export const periods = sessions.filter(period => {
  const { V, G, R, L, omitted } = catalog[period];
  return !omitted.length && V === 35 && G >= 22 && R === 16 && L === 28;
});
export const parts = ["Từ vựng", "Ngữ pháp và đọc hiểu", "Nghe hiểu"] as const;
export const minutes = [30, 70, 40];
export type Item = SessionItem & { subject: Subject; index: number };
export type History = {
  id: string; period: Session; stage: number; status: "running" | "break" | "done" | "incident" | "abandoned";
  score: number | null; elapsed: number[]; total: number; created_at: string;
};
export type Lobby = { available: boolean; active: Session | null; history: History[] };
export type Run = Omit<History, "total" | "created_at"> & {
  marks: number[]; flags: number[]; pos: number; revision: number; played: number; checkpoint: number;
  faults: number; saved: string; deadline: string; now: string; key?: number[];
};
export type Sheet = { pos: number; marks: number[]; flags: number[]; checkpoint: number };

export function range(period: Session, stage: number): [number, number] {
  const end = catalog[period].G + 51;
  return stage === 0 ? [0, 35] : stage === 1 ? [35, end] : [end, end + 28];
}

export function sliceSheet(run: Run): Sheet {
  const [start, end] = range(run.period, run.stage);
  return {
    pos: run.pos, checkpoint: run.checkpoint, marks: run.marks.slice(start, end),
    flags: run.flags.filter(n => n >= start && n < end),
  };
}

export function validatePaper(items: Item[]) {
  const seen = new Set<string>();
  const texts = new Map<string, number>();
  for (const row of items) {
    const identity = JSON.stringify([row.subject, row.prompt, row.passage, row.options, row.sound]);
    if (seen.has(identity)) throw Error("Duplicate question " + row.index);
    seen.add(identity);
    if (row.subject === "R" && row.passage) texts.set(row.passage, (texts.get(row.passage) ?? 0) + 1);
  }
  if ([...texts.values()].join() !== "1,1,1,1,3,3,4,2") throw Error("Incomplete passage");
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
