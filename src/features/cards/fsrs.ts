import { createEmptyCard, default_w, fsrs, FSRSVersion } from "ts-fsrs";
import { z } from "zod";

const preset = z.object({
  id: z.uuid().nullable(),
  deck_id: z.uuid(),
  version: z.int().nonnegative(),
  retention: z.int().min(70).max(97),
  bury_siblings: z.boolean(),
});
export const schedule = z.object({
  due: z.string(),
  last_review: z.string().optional(),
  state: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  stability: z.number(),
  difficulty: z.number(),
  scheduled_days: z.number(),
  learning_steps: z.int(),
  reps: z.int(),
  lapses: z.int(),
});
const snapshot = z.object({ preset: preset.optional(), at: z.string(), due_at: z.string(), schedule: schedule.nullable() });
const states = ["new", "learning", "review", "relearning"] as const;

export function advance(raw: unknown, rating: 1 | 2 | 3 | 4, initialEasyDays?: number) {
  const { at, due_at, schedule, preset } = snapshot.parse(raw);
  // FSRS uses w[3] as the initial stability for Easy. Set it before scheduling
  // so the due date, stability and next review all agree.
  const w = [...default_w];
  if (!schedule && rating === 4 && initialEasyDays) w[3] = initialEasyDays;
  const scheduler = fsrs({ request_retention: (preset?.retention ?? 90) / 100, enable_fuzz: false, w });
  const before = schedule ?? createEmptyCard(new Date(due_at));
  const { card: after } = scheduler.next(before, new Date(at), rating);
  return {
    at,
    before,
    preset,
    after,
    state: states[after.state],
    library: "ts-fsrs " + FSRSVersion,
    parameters: scheduler.parameters,
  };
}

// The preview uses the exact same engine and server snapshot as a real grade.
// Minutes are never rounded up to a different learning step (Hard can be 5m30s).
export function intervalLabel(ms: number) {
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return seconds + " giây";
  if (seconds < 3600) return Math.floor(seconds / 60) + " phút" +
    (seconds % 60 ? " " + (seconds % 60) + "s" : "");
  if (seconds < 86400) return +(seconds / 3600).toFixed(1) + " giờ";
  return Math.round(seconds / 86400) + " ngày";
}

export function previewIntervals(raw: unknown) {
  return ([1, 2, 3, 4] as const).map((rating) => {
    const change = advance(raw, rating);
    return intervalLabel(change.after.due.getTime() - Date.parse(change.at));
  });
}
