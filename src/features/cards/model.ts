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
const deck = z.object({
  is_inbox: z.boolean().optional(),
  parent_id: z.uuid().nullish(), archived_by: z.uuid().nullish(),
  id: z.uuid(), name: z.string(), archived: z.boolean(), is_default: z.boolean(), preset_id: z.uuid().nullish(),
});
export const overview = z.object({
  collection: z.string(), remaining: z.int(), as_of: z.string(),
  decks: z.array(deck.extend({ fresh: z.int(), learning: z.int(), due: z.int(), upcoming: z.string().nullable() })),
});
export type Overview = z.infer<typeof overview>;
const options = z.object({
  name: z.string().trim().min(1).max(60),
  retention: z.int().min(70).max(97),
  bury_siblings: z.boolean(),
});
export const preset = options.extend({ id: z.uuid(), version: z.int().positive() });
const scope = { revision: z.string().regex(/^[0-9a-f]{64}$/), decks: z.array(z.uuid()).min(1) };
export const presetCommand = z.discriminatedUnion("action", [
  options.extend({ ...scope, action: z.literal("create") }).strict(),
  preset.extend({ ...scope, action: z.literal("edit") }).strict(),
  z.strictObject({ ...scope, action: z.literal("assign"), id: z.uuid().nullable(), version: z.int().nonnegative() }),
]);
export type PresetCommand = z.infer<typeof presetCommand>;
const example = z.object({ ja: z.string(), vi: z.string() });
export const templateKind = z.enum(["basic", "cloze", "image", "audio"]);
export const mediaCue = {
  kind: templateKind.optional(),
  audio: z.string().regex(/^[a-zA-Z0-9_-]{1,96}\.(wav|mp3)$/).nullish(),
};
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
  ...mediaCue,
  clips: z.array(z.object({
    code: z.string(), line: z.string(), revision: z.int(), available: z.boolean(), at_ms: z.int(),
    personal: z.boolean().optional(), end_ms: z.int().optional(),
  })).optional(),
  tags: z.array(z.string()).optional(),
  cues: z.array(z.string()).nullish(),
  manual: z.boolean().optional(),
  id: z.uuid(),
  deck: z.uuid(),
  import_batch: z.uuid().nullish(),
  source: z.string().nullable(),
  source_removed: z.boolean().optional(),
  question_sources: z.array(questionSource).default([]),
  cards: z.array(card.extend({
    id: z.uuid().optional(), trashed: z.boolean().optional(), suspended: z.boolean().optional(), buried: z.boolean().optional(),
    forgotten: z.boolean().optional(),
  })),
});
export const library = z.object({
  decks: z.array(deck),
  revision: scope.revision.optional(),
  collection: scope.revision.optional(),
  presets: z.array(preset).default([]),
  as_of: z.string().optional(),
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
  server_now: z.string().optional(),
  tomorrow: z.string().optional(),
  learning: z.int().optional(),
  used: z.int(),
  limit: z.int(),
  timezone: z.string(),
  cards: z.array(card.extend({ ...mediaCue, id: z.uuid(), front: z.string(), deck: z.string() })),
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
export const receipt = identity.extend({
  event_id: z.string(), due_at: z.string(), state: card.shape.state, leech: z.boolean().optional(),
});
export const undo = identity.extend({ event_id: event.shape.event_id, request_id: z.uuid() }).strict();
export const suspension = identity.extend({ suspended: z.boolean() }).strict();
export const history = z.array(z.object({
  event_id: z.string(), version: z.int(), rating: event.shape.rating, at: z.string(),
  before_due: z.string().nullable(), due: z.string().nullable(),
  preset_version: z.int().nullable(), retention: z.number(), undone: z.boolean(), can_undo: z.boolean(),
}));
export type History = z.infer<typeof history>;
export type Grade = z.infer<typeof receipt>;
export const ratings = ["Quên", "Khó", "Nhớ", "Dễ"] as const;
export const limit = z.int().min(0).max(50);
const name = z.string().trim().min(1).max(80);
const edit = { revision: scope.revision.optional() };
const position = { ...edit, parent: z.uuid().nullish() };
export const command = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), ...position, name }),
  z.object({ action: z.literal("rename"), ...position, name, id: z.uuid() }),
  z.object({ action: z.enum(["archive", "restore"]), ...edit, id: z.uuid() }),
  z.object({ action: z.literal("delete"), ...edit, id: z.uuid(), to: z.uuid() }),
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
      content_item: z.uuid().optional(),
      placement: z.uuid().optional(),
    })
    .refine(
      (x) =>
        [Boolean(x.attempt), Boolean(x.code), Boolean(x.mistake), Boolean(x.question_item), Boolean(x.content_item)]
          .filter(Boolean).length === 1 && (!x.placement || Boolean(x.content_item)),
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
export function due(value: string, timezone: string, locale = "vi-VN") {
  return new Intl.DateTimeFormat(locale, {
    timeZone: timezone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(value));
}
