import { z } from "zod";

export const skillAnalyticsSchema = z.object({
  timezone: z.string(),
  filters: z.object({
    days: z.number().int().nullable(),
    skill: z.string().nullable(),
    topic: z.string().nullable(),
    mode: z.string().nullable(),
    include_retry: z.boolean(),
    include_hinted: z.boolean(),
  }),
  available_filters: z.object({
    skills: z.array(z.string()),
    topics: z.array(z.string()),
  }),
  summary: z.object({
    total: z.number().int().min(0),
    correct: z.number().int().min(0),
    wrong: z.number().int().min(0),
    blank: z.number().int().min(0),
    percent: z.number().nullable(),
  }),
  cohorts: z.object({
    first_attempt_items: z.number().int().min(0),
    retry_items: z.number().int().min(0),
    hinted_items: z.number().int().min(0),
    excluded_technical: z.number().int().min(0),
    excluded_cancelled: z.number().int().min(0),
  }),
  by_skill: z.array(
    z.object({
      skill: z.string(),
      correct: z.number().int().min(0),
      wrong: z.number().int().min(0),
      blank: z.number().int().min(0),
      total: z.number().int().min(0),
      percent: z.number().nullable(),
    }),
  ),
  by_topic: z.array(
    z.object({
      topic: z.string(),
      correct: z.number().int().min(0),
      total: z.number().int().min(0),
      percent: z.number().nullable(),
    }),
  ),
  by_mode: z.array(
    z.object({
      mode: z.string(),
      correct: z.number().int().min(0),
      total: z.number().int().min(0),
      percent: z.number().nullable(),
    }),
  ),
  trend_days: z.array(
    z.object({
      day: z.string(),
      correct: z.number().int().min(0),
      total: z.number().int().min(0),
      percent: z.number().nullable(),
    }),
  ),
  flashcards: z.object({
    reviews_in_range: z.number().int().min(0),
    remembered_in_range: z.number().int().min(0),
    retention_percent: z.number().nullable(),
  }),
  study_seconds: z.number().int().min(0),
});

export type SkillAnalytics = z.infer<typeof skillAnalyticsSchema>;

// ERR-05: Weighted ratio (sum(correct)/sum(total)), NEVER average of group percentages.
export function computeWeightedAccuracy(groups: { correct: number; total: number }[]) {
  const correct = groups.reduce((acc, g) => acc + Math.max(0, g.correct), 0);
  const total = groups.reduce((acc, g) => acc + Math.max(0, g.total), 0);
  if (total === 0) return { correct: 0, total: 0, percent: null as number | null };
  return { correct, total, percent: Math.round((correct * 1000) / total) / 10 };
}

export function formatAccuracy(percent: number | null | undefined, total: number): string {
  if (total <= 0 || percent == null) return "Chưa có dữ liệu";
  const rounded = Math.round(percent * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}%`;
}
