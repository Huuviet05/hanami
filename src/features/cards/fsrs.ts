import { createEmptyCard, fsrs, FSRSVersion } from "ts-fsrs";
import { z } from "zod";

const preset = z.object({
  id: z.uuid().nullable(),
  deck_id: z.uuid(),
  version: z.int().nonnegative(),
  retention: z.int().min(70).max(97),
  bury_siblings: z.boolean(),
});
const schedule = z.object({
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

// Both the review instant and the previous schedule come from Postgres.
export function advance(raw: unknown, rating: 1 | 2 | 3 | 4) {
  const { at, due_at, schedule, preset } = snapshot.parse(raw);
  const scheduler = fsrs({ request_retention: (preset?.retention ?? 90) / 100, enable_fuzz: false });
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
