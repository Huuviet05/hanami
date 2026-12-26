import { z } from "zod";
import { JLPT_LEVELS } from "@/features/content/shared/types";

export const WORD_SET_LEVEL_ORDER = JLPT_LEVELS;

export const wordSetLevelSummarySchema = z.object({
  level: z.enum(JLPT_LEVELS),
  set_count: z.number().int().nonnegative(),
  placement_count: z.number().int().nonnegative(),
  unique_sense_count: z.number().int().nonnegative(),
  seen_count: z.number().int().nonnegative(),
  saved_count: z.number().int().nonnegative(),
});

export const wordSetLessonSummarySchema = z.object({
  lesson_number: z.number().int().nullable(),
  min_order: z.number().int(),
  max_order: z.number().int(),
  total_placements: z.number().int().nonnegative(),
  unique_senses: z.number().int().nonnegative(),
  seen_count: z.number().int().nonnegative(),
  saved_count: z.number().int().nonnegative(),
});

export const wordSetUnitSummarySchema = z.object({
  unit_number: z.number().int(),
  group_name: z.string(),
  min_order: z.number().int(),
  max_order: z.number().int(),
  source_range: z.string().nullable().optional(),
  total_placements: z.number().int().nonnegative(),
  seen_count: z.number().int().nonnegative(),
  saved_count: z.number().int().nonnegative(),
  lessons: z.array(wordSetLessonSummarySchema),
});

export const wordSetSummarySchema = z.object({
  level: z.enum(JLPT_LEVELS),
  collection_name: z.string(),
  edition: z.string(),
  total_placements: z.number().int().nonnegative(),
  unique_senses: z.number().int().nonnegative(),
  seen_count: z.number().int().nonnegative(),
  saved_count: z.number().int().nonnegative(),
  units: z.array(wordSetUnitSummarySchema),
});

export const wordSetResumeSchema = z.object({
  placement_id: z.uuid(),
  level: z.enum(JLPT_LEVELS),
  collection_name: z.string(),
  edition: z.string(),
  unit_number: z.number().int(),
  group_name: z.string(),
  lesson_number: z.number().int().nullable(),
  source_order: z.number().int(),
  surface: z.string(),
  last_seen_at: z.string(),
});

export const wordSetOverviewSchema = z.object({
  levels: z.array(wordSetLevelSummarySchema),
  sets: z.array(wordSetSummarySchema),
  resume: wordSetResumeSchema.nullable(),
  counts: z.object({
    published_lesson_vocab: z.number().int().nonnegative(),
    published_standalone_vocab: z.number().int().nonnegative(),
    published_placements: z.number().int().nonnegative(),
  }),
});
export type WordSetOverview = z.infer<typeof wordSetOverviewSchema>;
export type WordSetSummary = z.infer<typeof wordSetSummarySchema>;
export type WordSetUnitSummary = z.infer<typeof wordSetUnitSummarySchema>;
export type WordSetLessonSummary = z.infer<typeof wordSetLessonSummarySchema>;

export const wordSetCardSchema = z.object({
  placement_id: z.uuid(),
  item_id: z.uuid(),
  sense_id: z.string(),
  word_code: z.string().nullable().optional(),
  collection_name: z.string(),
  edition: z.string(),
  level: z.enum(JLPT_LEVELS),
  unit_number: z.number().int(),
  group_name: z.string(),
  lesson_number: z.number().int().nullable(),
  source_order: z.number().int(),
  source_range: z.string().nullable().optional(),
  surface: z.string(),
  reading: z.string(),
  part_of_speech: z.string(),
  gloss_vi: z.string(),
  topic: z.string(),
  example_ja: z.string(),
  example_vi: z.string(),
  note_vi: z.string(),
  source: z.string(),
  audio_asset_id: z.string().nullable(),
  has_audio: z.boolean(),
  seen: z.boolean(),
  seen_count: z.number().int().nonnegative(),
  last_seen_at: z.string().nullable(),
  saved_note_id: z.uuid().nullable(),
  saved_directions: z.array(z.enum(["ja", "vi"])),
});
export type WordSetCard = z.infer<typeof wordSetCardSchema>;

export const wordSetCardsResponseSchema = z.object({
  cards: z.array(wordSetCardSchema),
  total: z.number().int().nonnegative(),
});

export const posLabelVi: Record<string, string> = {
  noun: "Danh từ",
  verb: "Động từ",
  adjective: "Tính từ",
  adverb: "Trạng từ",
  particle: "Trợ từ",
  expression: "Cụm từ",
  counter: "Lượng từ",
  pronoun: "Đại từ",
  conjunction: "Liên từ",
};

export function formatUnitLessonTitle(unitNumber: number, groupName: string, lessonNumber: number | null, sourceRange?: string | null) {
  const unit = `Unit ${String(unitNumber).padStart(2, "0")}`;
  if (lessonNumber !== null) return `${unit} · ${groupName} · Bài ${lessonNumber}`;
  return sourceRange ? `${unit} · ${groupName} (${sourceRange})` : `${unit} · ${groupName}`;
}
