import "server-only";
import type { session } from "@/features/account/session";
import { z } from "zod";
import { skillAnalyticsSchema } from "@/features/analytics/model";
import { mistakeList, practiceOverview, quizAttempt, type JlptLevel, type PracticeOverview } from "./model";
import { practiceGuide, practiceWindow, type PracticeGuide } from "./recommendations";

type Member = NonNullable<Awaited<ReturnType<typeof session>>>;

export async function getPracticeOverview(user: Member) {
  const { data, error } = await user.db.rpc("practice_overview");
  return error ? null : (practiceOverview.safeParse(data).data ?? null);
}

const topicStats = skillAnalyticsSchema.pick({ filters: true, by_topic: true });
const lessonPointer = z.object({
  lessons: z.object({ open_lesson: z.object({ attempt_id: z.uuid(), title: z.string() }).nullable() }),
});

export async function getPracticeGuide(
  user: Member,
  overview: Promise<PracticeOverview | null>,
  target: JlptLevel,
): Promise<PracticeGuide | undefined> {
  const [bank, result] = await Promise.all([
    overview,
    user.db.rpc("skill_analytics", { payload: practiceWindow }).abortSignal(AbortSignal.timeout(4000)),
  ]);
  if (!bank) return;
  const stats = result.error ? null : topicStats.safeParse(result.data).data ?? null;
  const guide = practiceGuide(stats, bank.topics, target);
  if (guide.kind === "topics" || guide.kind === "error") return guide;
  const today = await user.db.rpc("today_dashboard").abortSignal(AbortSignal.timeout(3000));
  const lesson = lessonPointer.safeParse(today.data).data?.lessons.open_lesson;
  return lesson ? { kind: "lesson", title: lesson.title, attempt: lesson.attempt_id } : guide;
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
