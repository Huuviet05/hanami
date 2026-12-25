import { z } from "zod";
import type { Question, Result } from "./model";

type PrivateQuestion = Question & { correct_option_id: string; explanation_vi: string };

export function grade(questions: PrivateQuestion[], input: unknown): Result | null {
  const parsed = z.record(z.string(), z.string()).safeParse(input);
  if (!parsed.success || !questions.length) return null;
  const answers = parsed.data;
  for (const [key, value] of Object.entries(answers)) {
    const item = questions.find((q) => q.id === key);
    if (!item || !Object.hasOwn(item.choices, value)) return null;
  }
  const total = questions.length;
  const missed = questions.filter((q) => answers[q.id] !== q.correct_option_id).map((q) => q.id);
  const correct = total - missed.length;
  const blank = total - Object.keys(answers).length;
  return {
    correct,
    total,
    blank,
    wrong: missed.length - blank,
    missed,
    percent: Math.round((correct * 1000) / total) / 10,
    details: questions.map((q) => ({ id: q.id, answer: q.correct_option_id, explanation: q.explanation_vi })),
  };
}
