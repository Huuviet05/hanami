import { z } from "zod";
import { lessonSchema, type LessonFile } from "@/features/content/schema";

export const preferences = z.object({
  furigana: z.boolean().default(true),
  romaji: z.boolean().default(false),
  font_scale: z.enum(["normal", "large", "extra"]).default("normal"),
});
export type Preferences = z.infer<typeof preferences>;
export type Word = LessonFile["vocabulary"][number];
export type Pattern = LessonFile["grammar"][number];
export type Line = LessonFile["dialogue"][number];
export const catalog = z.array(
  z.object({
    lesson_id: z.string(),
    title: z.string(),
    level: z.string(),
    revision: z.number(),
    topic: z.string().default("Giao tiếp"),
    before: z.array(z.string()).default([]),
    completed: z.boolean().default(false),
    active: z.string().nullish(),
    step: z.number().nullish(),
  }),
);
export type Entry = z.infer<typeof catalog>[number];
export const library = z.array(
  z.object({
    code: z.string(),
    title: z.string(),
    words: lessonSchema.shape.vocabulary,
    grammar: lessonSchema.shape.grammar,
    lines: lessonSchema.shape.dialogue,
  }),
);
export type Library = z.infer<typeof library>;
export const attempt = z.object({
  ...lessonSchema.pick({ dialogue: true, vocabulary: true, grammar: true, level: true }).shape,
  title: z.string(),
  revision: z.number(),
  pass: z.number(),
  score: z.number().nullable(),
  required: lessonSchema.shape.required_steps,
  step: z.number(),
  version: z.number(),
  positions: z.record(z.string(), z.number()),
  seen: z.array(z.string()),
  opened: z.string().nullable(),
  finished: z.boolean(),
  completed: z.boolean(),
  questions: z.array(
    z.object({
      id: z.string(),
      prompt: z.string(),
      choices: z.record(z.string(), z.string()),
      answer: z.string().optional(),
      note: z.string().optional(),
      picked: z.string().optional(),
    }),
  ),
});
export type Attempt = z.infer<typeof attempt>;
export const bookmark = z.object({
  step: z.number().int().min(0).max(3),
  position: z.number().int().min(0).max(299),
  sense: z.string().max(80).optional(),
  line: z.string().max(80).optional(),
});
export type Bookmark = z.infer<typeof bookmark>;
export const steps = ["Hội thoại", "Từ vựng", "Ngữ pháp", "Kiểm tra"];
