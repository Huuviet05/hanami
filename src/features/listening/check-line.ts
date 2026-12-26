"use server";

import { z } from "zod";
import { compareAnswer, cleanAnswer } from "../quiz/japanese-answer";
import { keyFor } from "./n3-keys";
import { practiceSource } from "./dictation";

const request = z.strictObject({
  code: z.string().max(32), revision: z.int().positive(), line: z.string().min(1).max(100),
  answer: z.union([z.string().trim().min(1).max(300), z.null()]),
});

export async function checkLine(input: z.infer<typeof request>) {
  const parsed = request.safeParse(input);
  if (!parsed.success) return null;
  const { code, line, revision, answer } = parsed.data;
  const source = await practiceSource(code);
  if (!source || source.revision !== revision) return null;
  const current = source.book.lines.find(l => l.id === line);
  if (!current) return null;
  const key = keyFor(current.ja);
  if (answer !== null && !cleanAnswer(answer, true)) return null;
  const result = answer === null ? null : compareAnswer({ ...key, ignorePunctuation: true }, answer);
  return { ja: current.ja, vi: current.vi, reading: key.reading, result };
}
