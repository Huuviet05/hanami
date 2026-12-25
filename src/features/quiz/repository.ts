import "server-only";
import type { session } from "@/features/account/session";
import { mistakeList, practiceOverview, quizAttempt } from "./model";

type Member = NonNullable<Awaited<ReturnType<typeof session>>>;

export async function getPracticeOverview(user: Member) {
  const { data, error } = await user.db.rpc("practice_overview");
  return error ? null : (practiceOverview.safeParse(data).data ?? null);
}

export async function getQuizAttempt(user: Member, id: string) {
  const { data, error } = await user.db.rpc("read_quiz_attempt", { attempt_id: id });
  if (error) return { error: true as const, data: null };
  if (data === null) return { error: false as const, data: null };
  const parsed = quizAttempt.safeParse(data);
  return parsed.success
    ? { error: false as const, data: parsed.data }
    : { error: true as const, data: null };
}

export async function getMistakes(
  user: Member,
  filters: { status?: string; skill?: string; source_mode?: string; limit?: number; offset?: number } = {},
) {
  const { data, error } = await user.db.rpc("list_mistakes", { payload: filters });
  return error ? null : (mistakeList.safeParse(data).data ?? null);
}
