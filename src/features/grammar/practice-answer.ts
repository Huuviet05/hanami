"use server";

import { getGrammarEntry } from "./data";
import { GRAMMAR_ID_REGEX } from "./model";

export async function getUsageHint(id: string) {
  if (typeof id !== "string" || !GRAMMAR_ID_REGEX.test(id)) return null;
  return getGrammarEntry(id)?.meaning_vi ?? null;
}

// This is a self-study reveal, never a scored quiz or a change to the review schedule.
export async function revealExample(id: string) {
  if (typeof id !== "string" || !GRAMMAR_ID_REGEX.test(id)) return null;
  const row = getGrammarEntry(id);
  if (!row) return null;
  // A contrast can contain the answer to another item in this same round.
  return { ...row, contrasts: undefined };
}
