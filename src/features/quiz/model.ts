import { z } from "zod";

import { bankVersion, formId, matchesSkill } from "../jlpt/forms";

export const quizMode = z.enum(["lesson", "quick", "kana", "particle", "jlpt", "mistake"]);
export type QuizMode = z.infer<typeof quizMode>;

export const jlptLevel = z.enum(["N5", "N4", "N3", "N2", "N1"]);
export type JlptLevel = z.infer<typeof jlptLevel>;

export const jlptGroup = z.enum(["vocab", "grammar", "reading", "listening"]);
export type JlptGroup = z.infer<typeof jlptGroup>;

export const mistakeStatus = z.enum(["needs_review", "consolidating", "resolved"]);
export type MistakeStatus = z.infer<typeof mistakeStatus>;

export const questionOutcome = z.enum(["correct", "wrong", "blank"]);
export type QuestionOutcome = z.infer<typeof questionOutcome>;

export const questionParticle = z.object({
  sentence_ja: z.string(),
  sentence_vi: z.string(),
  role_vi: z.string(),
  distractor_notes_vi: z.record(z.string(), z.string()),
});
export type QuestionParticle = z.infer<typeof questionParticle>;

export const senseSnapshot = z.object({
  sense_id: z.string(),
  surface: z.string(),
  reading: z.string(),
  gloss_vi: z.string(),
  part_of_speech: z.string(),
  example_ja: z.string(),
  example_vi: z.string(),
  lesson_id: z.string().nullish(),
  line_id: z.string().nullish(),
});
export type SenseSnapshot = z.infer<typeof senseSnapshot>;

// PostgreSQL returns null for withdrawal_mode = 'purge' on active questions.
const removalFlag = z.preprocess((value) => value === null ? false : value, z.boolean().optional());

/**
 * Public item schema while an attempt is STILL OPEN.
 * Never includes correct_option_id, explanation_vi, particle, outcome, or sense_snapshot.
 */
export const quizItemOpen = z.object({
  item_id: z.uuid(),
  position: z.int().nonnegative(),
  question_code: z.string(),
  level: jlptLevel,
  topic: z.string(),
  skill: z.string(),
  jlpt_group: jlptGroup,
  source_label: z.string(),
  lesson_id: z.string().nullish(),
  prompt: z.string(),
  prompt_ja: z.string().nullish(),
  image_asset_id: z.string().nullish(),
  audio_asset_id: z.string().nullish(),
  choices: z.record(z.string(), z.string()),
  option_order: z.array(z.string()),
  selected_option_id: z.string().nullable(),
  answer_sequence: z.int().nonnegative(),
  has_linked_vocab: z.boolean().default(false),
  lesson_revision_id: z.string().nullish(),
  question_revision_id: z.string().nullish(),
  content_version: z.int().positive().optional(),
  withdrawn: z.boolean().optional(),
  removed: removalFlag,
  removed_notice_vi: z.string().nullish(),
});

/**
 * Reviewed item schema returned ONLY after submission.
 */
export const quizItemReviewed = quizItemOpen.extend({
  correct_option_id: z.string().nullish().transform((value) => value ?? undefined),
  explanation_vi: z.string().optional(),
  outcome: questionOutcome.optional(),
  is_correct: z.boolean().optional(),
  particle: questionParticle.nullish(),
  sense_snapshot: senseSnapshot.nullish(),
});
export type QuizItem = z.infer<typeof quizItemReviewed>;

export const mistakeUpdate = z.object({
  question_code: z.string(),
  status: mistakeStatus,
  streak: z.int().nonnegative(),
  wrong_count: z.int().positive(),
});
export type MistakeUpdate = z.infer<typeof mistakeUpdate>;

export const quizResult = z.object({
  attempt_id: z.uuid(),
  status: z.literal("submitted"),
  mode: quizMode,
  correct: z.int().nonnegative(),
  wrong: z.int().nonnegative(),
  blank: z.int().nonnegative(),
  total: z.int().nonnegative(),
  percent: z.number().nullable(),
  pass_min: z.int().nullable().optional(),
  lesson_completed: z.boolean().nullable().optional(),
  mistake_item_ids: z.array(z.string()),
  mistake_updates: z.array(mistakeUpdate).default([]),
  submitted_at: z.string(),
  submitted_local_day: z.string(),
});
export type QuizResult = z.infer<typeof quizResult>;

export const quizAttempt = z.object({
  id: z.uuid(),
  mode: quizMode,
  config: z.record(z.string(), z.unknown()).default({}),
  lesson_id: z.string().nullish(),
  finished: z.boolean(),
  started_at: z.string(),
  submitted_at: z.string().nullish(),
  timezone: z.string(),
  result: quizResult.nullish(),
  items: z.array(quizItemReviewed),
});
export type QuizAttempt = z.infer<typeof quizAttempt>;

export const bankCountInput = z.object({
  mode: z.enum(["quick", "particle", "jlpt"]).default("quick"),
  level: jlptLevel.optional(),
  topic: z.string().trim().min(1).max(120).optional(),
  jlpt_group: jlptGroup.optional(),
  form: formId.optional(),
  bank_version: z.coerce.number().pipe(z.literal(bankVersion)).optional(),
}).refine((v) => v.mode === "jlpt" ? matchesSkill(v) : !v.form && !v.bank_version)
  .transform((v) => v.mode === "jlpt" ? { ...v, bank_version: bankVersion } : v);
export const bankCountResult = z.object({
  available: z.int().nonnegative(),
  mode: z.string(),
  level: z.string().nullish(),
  topic: z.string().nullish(),
  jlpt_group: z.string().nullish(),
});
export type BankCountResult = z.infer<typeof bankCountResult>;

export const practiceOverview = z.object({
  total_questions: z.int().nonnegative(),
  particle_count: z.int().nonnegative(),
  levels: z.array(z.object({ level: jlptLevel, count: z.int().nonnegative() })),
  topics: z.array(z.object({ topic: z.string(), level: jlptLevel, count: z.int().nonnegative() })),
  jlpt_n5: z.object({
    total: z.int().nonnegative(),
    vocab: z.int().nonnegative(),
    grammar: z.int().nonnegative(),
    reading: z.int().nonnegative(),
    listening: z.int().nonnegative(),
  }),
  mistakes: z.object({
    needs_review: z.int().nonnegative(),
    consolidating: z.int().nonnegative(),
    resolved: z.int().nonnegative(),
  }),
  open_attempts: z.array(
    z.object({
      id: z.uuid(),
      mode: quizMode,
      config: z.record(z.string(), z.unknown()).default({}),
      started_at: z.string(),
      total: z.int().nonnegative(),
      answered: z.int().nonnegative(),
    }),
  ),
  recent_attempts: z.array(
    z.object({
      id: z.uuid(),
      mode: quizMode,
      config: z.record(z.string(), z.unknown()).default({}),
      submitted_at: z.string(),
      correct: z.int().nullable(),
      total: z.int().nullable(),
      percent: z.number().nullable(),
    }),
  ),
});
export type PracticeOverview = z.infer<typeof practiceOverview>;

export const createAttemptInput = z.discriminatedUnion("mode", [
  z.strictObject({
    mode: z.literal("quick"),
    level: jlptLevel.optional(),
    jlpt_group: jlptGroup.optional(),
    topic: z.string().trim().min(1).max(120).optional(),
    count: z.union([z.literal(5), z.literal(10), z.literal(20)]),
    allow_fewer: z.boolean().default(false),
    request_id: z.string().trim().min(1).max(100).optional(),
  }),
  z.strictObject({
    mode: z.literal("particle"),
    level: jlptLevel.optional(),
    topic: z.string().trim().min(1).max(120).optional(),
    count: z.union([z.literal(5), z.literal(10), z.literal(20)]),
    allow_fewer: z.boolean().default(false),
    request_id: z.string().trim().min(1).max(100).optional(),
  }),
  z.strictObject({
    mode: z.literal("jlpt"),
    level: jlptLevel.default("N5"),
    bank_version: z.literal(bankVersion).default(bankVersion),
    form: formId.optional(),
    topic: z.string().trim().min(1).max(120).optional(),
    jlpt_group: jlptGroup.optional(),
    count: z.int().min(1).max(20),
    allow_fewer: z.boolean().default(false),
    request_id: z.string().trim().min(1).max(100).optional(),
  }).refine(matchesSkill),
  z.strictObject({
    mode: z.literal("kana"),
    script: z.enum(["hiragana", "katakana"]),
    direction: z.enum(["char_to_sound", "sound_to_char"]),
    rows: z.array(z.string().min(1).max(10)).min(1).max(16),
    count: z.union([z.literal(5), z.literal(10), z.literal(20)]),
    allow_fewer: z.boolean().default(false),
    request_id: z.string().trim().min(1).max(100).optional(),
  }),
  z.strictObject({
    mode: z.literal("mistake"),
    mistake_ids: z.array(z.uuid()).min(1).max(50),
    request_id: z.string().trim().min(1).max(100).optional(),
  }),
]);
export type CreateAttemptInput = z.infer<typeof createAttemptInput>;

export const saveAnswerInput = z.strictObject({
  item_id: z.uuid(),
  option_id: z.string().regex(/^[A-Z]$/).nullable(),
  sequence: z.int().positive().max(1_000_000),
});
export type SaveAnswerInput = z.infer<typeof saveAnswerInput>;

export const submitAttemptInput = z.strictObject({
  request_id: z.string().trim().min(1).max(100),
  answers: z.record(z.string(), z.string().regex(/^[A-Z]$/).nullable()).optional(),
});
export type SubmitAttemptInput = z.infer<typeof submitAttemptInput>;

export const mistakeItem = z.object({
  id: z.uuid(),
  question_code: z.string(),
  level: jlptLevel,
  topic: z.string(),
  skill: z.string(),
  jlpt_group: jlptGroup,
  prompt: z.string(),
  prompt_ja: z.string().nullish(),
  image_asset_id: z.string().nullish(),
  audio_asset_id: z.string().nullish(),
  choices: z.record(z.string(), z.string()),
  correct_option_id: z.string(),
  explanation_vi: z.string(),
  particle: questionParticle.nullish(),
  sense_snapshot: senseSnapshot.nullish(),
  saved_note_id: z.uuid().nullish(),
  wrong_count: z.int().positive(),
  status: mistakeStatus,
  correct_day_streak: z.int().nonnegative(),
  last_correct_local_day: z.string().nullish(),
  last_wrong_at: z.string(),
  last_wrong_local_day: z.string(),
  last_outcome: z.enum(["wrong", "blank"]),
  last_selected_option_id: z.string().nullish(),
  last_attempt_id: z.uuid().nullish(),
  source_mode: quizMode,
  source_label: z.string(),
  source_lesson_id: z.string().nullish(),
  lesson_revision_id: z.string().nullish(),
  question_revision_id: z.string().nullish(),
  content_version: z.int().positive().optional(),
  withdrawn: z.boolean().optional(),
  removed: removalFlag,
  removed_notice_vi: z.string().nullish(),
});
export type MistakeItem = z.infer<typeof mistakeItem>;

export const mistakeList = z.object({
  timezone: z.string(),
  total: z.int().nonnegative(),
  counts: z.object({
    needs_review: z.int().nonnegative(),
    consolidating: z.int().nonnegative(),
    resolved: z.int().nonnegative(),
  }),
  skills: z.array(z.string()),
  items: z.array(mistakeItem),
});
export type MistakeList = z.infer<typeof mistakeList>;

export const modeLabels: Record<QuizMode, string> = {
  lesson: "Kiểm tra cuối bài",
  quick: "Luyện nhanh",
  kana: "Luyện bảng chữ",
  particle: "Bài tập trợ từ",
  jlpt: "Bài luyện Hanami",
  mistake: "Luyện lại câu sai",
};

export const jlptGroupLabels: Record<JlptGroup, string> = {
  vocab: "Từ vựng",
  grammar: "Ngữ pháp",
  reading: "Đọc hiểu",
  listening: "Nghe hiểu",
};

export const mistakeStatusLabels: Record<MistakeStatus, string> = {
  needs_review: "Cần ôn",
  consolidating: "Đang củng cố",
  resolved: "Đã khắc phục",
};

const skillMap: Record<string, string> = {
  reading_kana: "Đọc kana",
  vocab: "Từ vựng",
  grammar: "Ngữ pháp",
  particle: "Trợ từ",
  comprehension: "Đọc hiểu",
  reading: "Đọc hiểu",
  listening: "Nghe hiểu",
  expression: "Diễn đạt",
  application: "Vận dụng",
  kana: "Bảng chữ",
};
export function skillLabel(skill: string) {
  return Object.hasOwn(skillMap, skill) ? skillMap[skill] : skill;
}

export function formatPercent(percent: number | null | undefined, total: number) {
  if (!total || percent === null || percent === undefined) return "Chưa có dữ liệu";
  const rounded = Math.round(percent * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
}

export function formatDateTime(value: string, timezone: string, locale = "vi-VN") {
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

export function isJapaneseText(value: string) {
  return /[ぁ-ヿ一-龯々]/.test(value);
}

export function sanitizeQuizItemForOpen<T extends Record<string, unknown>>(item: T) {
  return quizItemOpen.parse(item);
}
