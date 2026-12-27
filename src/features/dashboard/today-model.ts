import { z } from "zod";

export const nextActionSchema = z.object({
  kind: z.enum(["review_due", "mistakes", "open_lesson", "next_lesson", "review_new", "practice_kana"]),
  count: z.number().int().min(0),
  label: z.string(),
  href: z.string(),
  reason: z.string(),
  lesson_id: z.string().optional(),
  attempt_id: z.string().optional(),
});

export const todayDashboardSchema = z.object({
  profile: z.object({
    target_level: z.string(),
    target_jlpt: z.string(),
    daily_minutes: z.number().int().min(1),
    timezone: z.string(),
    daily_new_limit: z.number().int().min(0),
  }),
  study: z.object({
    today_seconds: z.number().int().min(0),
    today_minutes: z.number().min(0),
    today_whole_minutes: z.number().int().min(0),
    daily_goal_minutes: z.number().int().min(1),
    goal_percent: z.number().min(0),
    over_goal_minutes: z.number().int().min(0),
    streak_days: z.number().int().min(0),
    week_days: z.array(
      z.object({
        day: z.string(),
        seconds: z.number().int().min(0),
        minutes: z.number().min(0),
      }),
    ),
  }),
  cards: z.object({
    due_review: z.number().int().min(0),
    new_available: z.number().int().min(0),
    new_used_today: z.number().int().min(0),
    daily_new_limit: z.number().int().min(0),
    total_queue: z.number().int().min(0),
    next_due_at: z.string().nullable(),
  }),
  mistakes: z.object({
    needs_review: z.number().int().min(0),
    consolidating: z.number().int().min(0),
    resolved: z.number().int().min(0),
  }),
  bank: z.object({
    total_questions: z.number().int().min(0),
    n5_questions: z.number().int().min(0),
  }),
  lessons: z.object({
    target: z.string(),
    published_in_target: z.number().int().min(0),
    completed_in_target: z.number().int().min(0),
    open_lesson: z
      .object({
        lesson_id: z.string(),
        title: z.string(),
        level: z.string(),
        attempt_id: z.string(),
        step: z.number().int().min(0),
        revision: z.number().int().min(1),
      })
      .nullable(),
    next_lesson: z
      .object({
        lesson_id: z.string(),
        title: z.string(),
        level: z.string(),
        revision: z.number().int().min(1),
        topic: z.string(),
      })
      .nullable(),
    items: z.array(
      z.object({
        lesson_id: z.string(),
        title: z.string(),
        level: z.string(),
        topic: z.string(),
        revision: z.number().int().min(1),
        active_attempt_id: z.string().nullable(),
        active_step: z.number().int().nullable(),
        completed: z.boolean(),
      }),
    ),
    outside_open: z.array(
      z.object({
        lesson_id: z.string(),
        title: z.string(),
        level: z.string(),
        attempt_id: z.string(),
        step: z.number().int().min(0),
      }),
    ),
  }),
  open_quizzes: z.array(
    z.object({
      id: z.string(),
      mode: z.string(),
      started_at: z.string(),
      total: z.number().int().min(0),
      answered: z.number().int().min(0),
    }),
  ),
  recent_activity: z.array(
    z.object({
      kind: z.string(),
      title: z.string(),
      correct: z.number().int().nullable(),
      total: z.number().int().nullable(),
      percent: z.number().nullable(),
      href: z.string(),
      at: z.string(),
    }),
  ),
  next_action: nextActionSchema,
});

export type TodayDashboard = z.infer<typeof todayDashboardSchema>;
export type NextAction = z.infer<typeof nextActionSchema>;

// Pure priority selector mirroring hanami_private.today_dashboard() for unit verification.
export function pickNextAction(input: {
  dueReview: number;
  needsReviewMistakes: number;
  openLesson: { lesson_id: string; attempt_id: string; title: string } | null;
  nextLesson: { lesson_id: string; title: string } | null;
  targetJlpt: string;
  newAvailable: number;
}): NextAction {
  if (input.dueReview > 0) {
    return {
      kind: "review_due",
      count: input.dueReview,
      label: `Ôn ${input.dueReview} thẻ`,
      href: "/on-the?all=1",
      reason: `Bạn có ${input.dueReview} thẻ đã đến hạn ôn theo lịch FSRS.`,
    };
  }
  if (input.needsReviewMistakes > 0) {
    return {
      kind: "mistakes",
      count: input.needsReviewMistakes,
      label: `Sửa ${input.needsReviewMistakes} lỗi`,
      href: "/so-loi",
      reason: "Ưu tiên ôn lại câu vừa sai hoặc bỏ trống để giữ chuỗi khắc phục.",
    };
  }
  if (input.openLesson) {
    return {
      kind: "open_lesson",
      count: 1,
      lesson_id: input.openLesson.lesson_id,
      attempt_id: input.openLesson.attempt_id,
      label: `Học tiếp ${input.openLesson.title}`,
      href: `/luot-hoc/${input.openLesson.attempt_id}`,
      reason: `Tiếp tục đúng bước học bạn đang dừng ở bài ${input.openLesson.title}.`,
    };
  }
  if (input.nextLesson) {
    return {
      kind: "next_lesson",
      count: 1,
      lesson_id: input.nextLesson.lesson_id,
      label: `Bắt đầu ${input.nextLesson.title}`,
      href: "/bai-hoc",
      reason: `Bài học tiếp theo phù hợp mục tiêu ${input.targetJlpt} của bạn.`,
    };
  }
  if (input.newAvailable > 0) {
    return {
      kind: "review_new",
      count: input.newAvailable,
      label: `Học ${input.newAvailable} thẻ mới`,
      href: "/on-the?all=1",
      reason: `Hôm nay bạn còn suất học ${input.newAvailable} thẻ mới trong bộ thẻ.`,
    };
  }
  return {
    kind: "practice_kana",
    count: 0,
    label: "Luyện nhận mặt chữ",
    href: "/bang-chu?tab=luyen",
    reason: "Kho bài đang chờ cập nhật — bạn vẫn có thể luyện Hiragana và Katakana ngay.",
  };
}

// PLN-05: never clamp actual minutes to the daily goal; only clamp the visual bar fraction.
export function formatGoalSummary(todaySeconds: number, dailyGoalMinutes: number) {
  const wholeMinutes = Math.floor(Math.max(0, todaySeconds) / 60);
  const goal = Math.max(1, dailyGoalMinutes);
  const rawPercent = Math.round((Math.max(0, todaySeconds) / (goal * 60)) * 100);
  const barFraction = Math.min(Math.max(0, todaySeconds) / (goal * 60), 1);
  const overMinutes = Math.max(0, wholeMinutes - goal);
  const remainingMinutes = Math.max(0, goal - wholeMinutes);
  return {
    wholeMinutes,
    goalMinutes: goal,
    ratioText: `${wholeMinutes}/${goal} phút`,
    rawPercent,
    barFraction,
    reached: todaySeconds >= goal * 60,
    overMinutes,
    statusText:
      overMinutes > 0
        ? `Vượt mục tiêu +${overMinutes} phút`
        : todaySeconds >= goal * 60
          ? "Đã hoàn thành mục tiêu hôm nay"
          : `Còn ${remainingMinutes} phút để đạt mục tiêu`,
  };
}

export function formatDurationVi(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (m === 0) return `${rem} giây`;
  if (rem === 0) return `${m} phút`;
  return `${m} phút ${rem} giây`;
}
