"use server";

import { grade } from "./grade";
import { getDeck, privateQuestions } from "./repository";
import { previewEnabled } from "@/features/shell/preview-enabled";
import { session } from "@/features/account/session";

async function canPreview() {
  return previewEnabled() && !(await session());
}

export async function submitQuiz(answers: unknown) {
  if (!(await canPreview())) return null;
  return grade(privateQuestions, answers);
}

export async function revealCard(id: string) {
  if (!(await canPreview())) return null;
  return getDeck().find((card) => card.id === id) ?? null;
}

export async function lookup(query: string) {
  if (!(await canPreview())) return [];
  if (typeof query !== "string" || !query.trim() || query.length > 80) return [];
  const search = query.trim().normalize().toLowerCase();
  return getDeck().filter((card) => [card.word, card.reading, card.meaning].some((s) => s.includes(search)));
}
