import { z } from "zod";

export const direction = z.enum(["ja", "vi"]);
export type Direction = z.infer<typeof direction>;
export const directions = { ja: "Nhật → Việt", vi: "Việt → Nhật" };
export const phases = { new: "Mới", learning: "Đang học", review: "Ôn tập", relearning: "Học lại" };
const card = z.object({
  direction,
  state: z.enum(["new", "learning", "review", "relearning"]),
  version: z.int().nonnegative(),
  due_at: z.string(),
});
const deck = z.object({ id: z.uuid(), name: z.string(), archived: z.boolean(), is_default: z.boolean() });
const example = z.object({ ja: z.string(), vi: z.string() });
export const answer = z.object({
  surface: z.string(),
  reading: z.string(),
  gloss: z.string(),
  examples: z.array(example),
});
const questionSource = z.object({
  question_code: z.string(),
  source_label: z.string(),
  lesson_id: z.string().nullish(),
});
const note = answer.extend({
  id: z.uuid(),
  deck: z.uuid(),
  source: z.string().nullable(),
  source_removed: z.boolean().optional(),
  question_sources: z.array(questionSource).default([]),
  cards: z.array(card),
});
export const library = z.object({
  decks: z.array(deck),
  notes: z.array(note),
  limit: z.int(),
  timezone: z.string(),
});
export type Library = z.infer<typeof library>;
export type Deck = z.infer<typeof deck>;
export type Note = z.infer<typeof note>;
export type Answer = z.infer<typeof answer>;
export const queue = z.object({
  total: z.int(),
  new: z.int(),
  waiting: z.int(),
  next: z.string().nullable(),
  used: z.int(),
  limit: z.int(),
  timezone: z.string(),
  cards: z.array(card.extend({ id: z.uuid(), front: z.string(), deck: z.string() })),
});
export type Queue = z.infer<typeof queue>;
export const identity = z.object({ card_id: z.uuid(), version: z.int().nonnegative() });
export const event = identity
  .extend({
    event_id: z.string().trim().min(1).max(100),
    rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  })
  .strict();
export type ReviewEvent = z.infer<typeof event>;
export const receipt = identity.extend({ event_id: z.string(), due_at: z.string(), state: card.shape.state });
export const limit = z.int().min(0).max(50);
const name = z.string().trim().min(1).max(80);
export const command = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), name }),
  z.object({ action: z.literal("rename"), name, id: z.uuid() }),
  z.object({ action: z.enum(["archive", "restore"]), id: z.uuid() }),
  z.object({ action: z.literal("delete"), id: z.uuid(), to: z.uuid() }),
  z.object({ action: z.literal("limit"), limit }),
]);
export type Command = z.infer<typeof command>;
const fields = { deck: z.uuid(), directions: z.array(direction).min(1).max(2) };
export const save = z.union([
  z
    .strictObject({
      ...fields,
      sense: z.string().min(1).max(80),
      code: z.string().max(100).optional(),
      attempt: z.uuid().optional(),
      line: z.string().max(80).optional(),
      mistake: z.uuid().optional(),
      question_item: z.uuid().optional(),
    })
    .refine(
      (x) => [Boolean(x.attempt), Boolean(x.code), Boolean(x.mistake), Boolean(x.question_item)].filter(Boolean).length === 1,
    ),
  z.strictObject({
    ...fields,
    id: z.uuid().optional(),
    surface: z.string().trim().min(1).max(300),
    reading: z.string().trim().min(1).max(300),
    gloss: z.string().trim().min(1).max(500),
    example: z.object({ ja: z.string().trim().min(1).max(2000), vi: z.string().trim().max(2000) }).optional(),
  }),
]);
export const saved = z.object({ id: z.uuid(), duplicate: z.boolean(), added: z.int().optional() });
export function due(value: string, timezone: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: timezone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(value));
}
