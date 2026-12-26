import { z } from "zod";
import { placementRecordSchema, placements } from "./placements";

export const ENTITY_TYPES = ["vocabulary", "kanji", "grammar", "question", "dialogue", "lesson"] as const;
export type ImportEntityType = (typeof ENTITY_TYPES)[number];

export const LIBRARY_ENTITY_TYPES = ["vocabulary", "kanji", "grammar", "question", "dialogue"] as const;
export type LibraryEntityType = (typeof LIBRARY_ENTITY_TYPES)[number];

export const JLPT_LEVELS = ["N5", "N4", "N3", "N2", "N1"] as const;
export type JlptLevel = (typeof JLPT_LEVELS)[number];

export const CONTENT_STATUSES = ["draft", "reviewed", "published", "archived"] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export const DUPLICATE_STRATEGIES = ["skip", "update_draft", "create_new", "correction_draft"] as const;
export type DuplicateStrategy = (typeof DUPLICATE_STRATEGIES)[number];

export const ENTITY_LABELS_VI: Record<ImportEntityType, string> = {
  vocabulary: "Từ vựng",
  kanji: "Kanji",
  grammar: "Ngữ pháp",
  question: "Câu hỏi trắc nghiệm",
  dialogue: "Hội thoại",
  lesson: "Bài học hoàn chỉnh",
};

export const CONTENT_STATUS_LABELS_VI: Record<ContentStatus, string> = {
  draft: "Bản nháp",
  reviewed: "Đã kiểm duyệt",
  published: "Đã xuất bản",
  archived: "Đã lưu trữ",
};

export const DUPLICATE_STRATEGY_LABELS_VI: Record<DuplicateStrategy, { label: string; desc: string }> = {
  skip: {
    label: "Bỏ qua mục trùng (mặc định)",
    desc: "Giữ nguyên dữ liệu hiện có trong kho, không ghi đè.",
  },
  create_new: {
    label: "Tạo mục mới với mã mới",
    desc: "Thêm hậu tố số vào mã trùng để giữ cả hai bản ghi.",
  },
  update_draft: {
    label: "Cập nhật bản nháp hiện có",
    desc: "Chỉ cập nhật mục draft/reviewed. Không bao giờ ghi đè bản đã xuất bản.",
  },
  correction_draft: {
    label: "Tạo bản sửa cho mục nháp",
    desc: "Tăng phiên bản bản nháp và lưu snapshot trước khi sửa để có thể hoàn tác.",
  },
};

export const codeSchema = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/, {
  message: "Mã chỉ gồm chữ Latin, số, gạch ngang (-) hoặc gạch dưới (_), tối đa 80 ký tự.",
});
export const levelSchema = z.enum(JLPT_LEVELS, {
  error: "Cấp độ phải là N5, N4, N3, N2 hoặc N1.",
});
export const audioNameSchema = z.string().regex(/^[A-Za-z0-9_-]{1,96}\.(mp3|wav)$/, {
  message: "Tên âm thanh chỉ gồm chữ Latin, số, -, _ và kết thúc bằng .mp3 hoặc .wav.",
});
export const imageNameSchema = z.string().regex(/^[A-Za-z0-9_-]{1,96}\.(png|webp|jpg|jpeg)$/, {
  message: "Tên ảnh chỉ gồm chữ Latin, số, -, _ và kết thúc bằng .png, .webp, .jpg hoặc .jpeg.",
});
export const kanaReadingSchema = z
  .string()
  .regex(/^[ぁ-ゖァ-ヺー・ 　]+$/, { message: "Cách đọc phải viết hoàn toàn bằng Hiragana hoặc Katakana." })
  .regex(/[ぁ-ゖァ-ヺ]/, { message: "Cách đọc cần ít nhất một ký tự kana." });

export const PART_OF_SPEECH_OPTIONS = [
  "noun",
  "verb",
  "adjective",
  "adverb",
  "particle",
  "expression",
  "counter",
  "pronoun",
  "conjunction",
] as const;

export const JLPT_GROUPS = ["vocab", "grammar", "reading", "listening"] as const;

// --- Per-entity validated data schemas (unified across Library, Import, Export, Templates) ---

export const vocabularyRowSchema = z.object({
  placements: placements.optional(),
  word_code: codeSchema.optional().or(z.literal("")),
  sense_id: codeSchema,
  surface: z.string().trim().min(1, "Thiếu từ vựng tiếng Nhật.").max(240),
  reading: kanaReadingSchema,
  gloss_vi: z.string().trim().min(1, "Thiếu nghĩa tiếng Việt.").max(1000),
  part_of_speech: z.string().trim().min(1, "Thiếu loại từ.").max(60),
  level: levelSchema,
  topic: z.string().trim().max(120).optional().default("Giao tiếp"),
  example_ja: z.string().trim().max(1000).optional().default(""),
  example_vi: z.string().trim().max(1000).optional().default(""),
  note_vi: z.string().trim().max(1000).optional().default(""),
  audio_asset_id: audioNameSchema.nullable().optional(),
  image_asset_id: imageNameSchema.nullable().optional(),
  source: z.string().trim().max(500).optional().default("Tự biên soạn cho Hanami"),
  rights_status: z.string().trim().optional(),
}).superRefine((value, ctx) => {
  if (!value.placements) return;
  for (const field of ["source", "example_ja", "example_vi"] as const) {
    if (!value[field]) ctx.addIssue({ code: "custom", path: [field], message: "Bộ từ vựng cần nguồn và ví dụ song ngữ." });
  }
  if (!(PART_OF_SPEECH_OPTIONS as readonly string[]).includes(value.part_of_speech))
    ctx.addIssue({ code: "custom", path: ["part_of_speech"], message: "Chọn loại từ trong mẫu." });
});

export const kanjiRowSchema = z.object({
  code: codeSchema,
  character: z
    .string()
    .trim()
    .min(1, "Thiếu chữ Kanji.")
    .max(4, "Mỗi dòng chỉ nên chứa một chữ Kanji."),
  han_viet: z.string().trim().max(120).optional().default(""),
  meaning_vi: z.string().trim().min(1, "Thiếu nghĩa tiếng Việt.").max(500),
  on_readings: z.string().trim().max(300).optional().default(""),
  kun_readings: z.string().trim().max(300).optional().default(""),
  strokes: z.number().int().min(1).max(64).nullable().optional(),
  radical: z.string().trim().max(60).optional().default(""),
  level: levelSchema,
  example_word: z.string().trim().max(240).optional().default(""),
  example_reading: z.string().trim().max(240).optional().default(""),
  example_meaning_vi: z.string().trim().max(500).optional().default(""),
  mnemonic_vi: z.string().trim().max(1000).optional().default(""),
  source: z.string().trim().max(500).optional().default("Tự biên soạn cho Hanami"),
  rights_status: z.string().trim().optional(),
});

export const grammarRowSchema = z.object({
  code: codeSchema,
  pattern: z.string().trim().min(1, "Thiếu mẫu ngữ pháp.").max(300),
  formula: z.string().trim().min(1, "Thiếu cấu trúc ngữ pháp.").max(500),
  explanation_vi: z.string().trim().min(1, "Thiếu giải thích nghĩa tiếng Việt.").max(2000),
  usage_vi: z.string().trim().max(1500).optional().default(""),
  context_vi: z.string().trim().min(1, "Thiếu hoàn cảnh sử dụng.").max(1500),
  note_vi: z.string().trim().max(1500).optional().default(""),
  level: levelSchema,
  topic: z.string().trim().max(120).optional().default("Ngữ pháp"),
  example_ja: z.string().trim().min(1, "Thiếu ví dụ tiếng Nhật.").max(1500),
  example_vi: z.string().trim().min(1, "Thiếu bản dịch ví dụ.").max(1500),
  source: z.string().trim().max(500).optional().default("Tự biên soạn cho Hanami"),
  rights_status: z.string().trim().optional(),
});

export const questionRowSchema = z.object({
  code: codeSchema,
  question_type: z.enum(["single_choice", "particle"]).optional().default("single_choice"),
  skill: z.string().trim().min(1).max(60).optional().default("vocab"),
  level: levelSchema,
  jlpt_group: z.enum(JLPT_GROUPS).optional().default("vocab"),
  topic: z.string().trim().max(120).optional().default("Tổng hợp"),
  prompt: z.string().trim().min(1, "Thiếu câu hỏi tiếng Việt.").max(2000),
  prompt_ja: z.string().trim().max(2000).optional().default(""),
  choice_a: z.string().trim().min(1, "Thiếu phương án A.").max(500),
  choice_b: z.string().trim().min(1, "Thiếu phương án B.").max(500),
  choice_c: z.string().trim().max(500).optional().default(""),
  choice_d: z.string().trim().max(500).optional().default(""),
  correct_option_id: z.string().trim().min(1, "Thiếu đáp án đúng."),
  explanation_vi: z.string().trim().min(1, "Thiếu lời giải tiếng Việt.").max(2400),
  sense_id: z.string().trim().max(80).optional().default(""),
  grammar_id: z.string().trim().max(80).optional().default(""),
  particle_sentence_ja: z.string().trim().max(1000).optional().default(""),
  particle_sentence_vi: z.string().trim().max(1000).optional().default(""),
  particle_role_vi: z.string().trim().max(1000).optional().default(""),
  distractor_notes_raw: z.string().trim().max(2000).optional().default(""),
  audio_asset_id: audioNameSchema.nullable().optional(),
  image_asset_id: imageNameSchema.nullable().optional(),
  source: z.string().trim().max(500).optional().default("Tự biên soạn cho Hanami"),
  rights_status: z.string().trim().optional(),
});

export const dialogueRowSchema = z.object({
  dialogue_code: codeSchema,
  line_code: codeSchema,
  sort_order: z.number().int().min(1).max(200).optional().default(1),
  speaker_vi: z.string().trim().min(1, "Thiếu vai người nói.").max(120),
  ja: z.string().trim().min(1, "Thiếu câu hội thoại tiếng Nhật.").max(2000),
  reading: z.string().trim().max(2000).optional().default(""),
  vi: z.string().trim().min(1, "Thiếu bản dịch tiếng Việt.").max(2000),
  audio_asset_id: audioNameSchema.nullable().optional(),
  related_vocab: z.string().trim().max(500).optional().default(""),
  level: levelSchema.optional().default("N5"),
  topic: z.string().trim().max(120).optional().default("Giao tiếp"),
  source: z.string().trim().max(500).optional().default("Tự biên soạn cho Hanami"),
  rights_status: z.string().trim().optional(),
});

export const contentItemSchema = z.object({
  id: z.uuid(),
  item_type: z.enum(LIBRARY_ENTITY_TYPES),
  code: z.string(),
  secondary_code: z.string().nullable(),
  level: levelSchema,
  topic: z.string(),
  subtype: z.string().nullable(),
  primary_text: z.string(),
  reading_text: z.string().nullable(),
  meaning_vi: z.string(),
  data: z.record(z.string(), z.unknown()),
  audio_asset_id: z.string().nullable(),
  image_asset_id: z.string().nullable(),
  source: z.string(),
  rights_status: z.enum(["pending_editor_review", "approved"]),
  status: z.enum(CONTENT_STATUSES),
  version: z.number().int().positive(),
  content_hash: z.string(),
  last_import_batch_id: z.string().nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
  archived_at: z.string().nullable().optional(),
  linked_lessons_count: z.number().int().optional(),
  placements: z.array(placementRecordSchema).optional(),
  audio_exists: z.boolean().nullable().optional(),
  image_exists: z.boolean().nullable().optional(),
});
export type ContentItem = z.infer<typeof contentItemSchema>;

export const contentLibraryOverviewSchema = z.object({
  lessons_total: z.number(),
  lessons_draft: z.number(),
  lessons_published: z.number(),
  by_type: z.record(z.string(), z.number()),
  by_level: z.record(z.string(), z.number()),
  draft_count: z.number(),
  published_count: z.number(),
  archived_count: z.number(),
  pending_review_count: z.number(),
  missing_audio_count: z.number(),
  assets_audio_count: z.number(),
  assets_media_count: z.number(),
  recent_imports: z.array(
    z.object({
      id: z.string(),
      batch_code: z.string(),
      entity_type: z.string(),
      source_format: z.string(),
      file_name: z.string(),
      status: z.string(),
      total_rows: z.number(),
      created_count: z.number(),
      updated_count: z.number(),
      skipped_count: z.number(),
      error_count: z.number(),
      duration_ms: z.number(),
      created_at: z.string(),
    }),
  ),
});
export type ContentLibraryOverview = z.infer<typeof contentLibraryOverviewSchema>;

export const importBatchSchema = z.object({
  id: z.string(),
  batch_code: z.string(),
  entity_type: z.enum(ENTITY_TYPES),
  source_format: z.enum(["xlsx", "csv", "tsv", "json"]),
  file_name: z.string(),
  sheet_name: z.string().nullable(),
  duplicate_strategy: z.enum(DUPLICATE_STRATEGIES),
  status: z.enum(["processing", "completed", "partial", "failed", "undone"]),
  total_rows: z.number(),
  created_count: z.number(),
  updated_count: z.number(),
  skipped_count: z.number(),
  error_count: z.number(),
  duration_ms: z.number(),
  actor_label: z.string().optional(),
  undone_at: z.string().nullable(),
  undo_reason: z.string().nullable(),
  created_at: z.string(),
  completed_at: z.string().nullable(),
});
export type ImportBatch = z.infer<typeof importBatchSchema>;

export const normalizedImportRowSchema = z.object({
  expected_item_id: z.uuid().optional(),
  expected_version: z.number().int().positive().optional(),
  row_number: z.number().int().min(0),
  sheet_name: z.string().optional(),
  code: z.string(),
  secondary_code: z.string().nullable().optional(),
  level: levelSchema,
  topic: z.string(),
  subtype: z.string().nullable().optional(),
  primary_text: z.string(),
  reading_text: z.string().nullable().optional(),
  meaning_vi: z.string(),
  search_text: z.string(),
  content_hash: z.string(),
  data: z.record(z.string(), z.unknown()),
  audio_asset_id: z.string().nullable().optional(),
  image_asset_id: z.string().nullable().optional(),
  source: z.string(),
});
export type NormalizedImportRow = z.infer<typeof normalizedImportRowSchema>;

export type ValidationIssue = {
  sheet?: string;
  row: number;
  column: string;
  code: string;
  value?: string;
  severity: "error" | "warning";
  reason_vi: string;
  guidance_vi: string;
};

export type DuplicateKind =
  | "none"
  | "exact_code"
  | "exact_content"
  | "same_surface_reading_diff_meaning"
  | "same_surface_diff_reading"
  | "same_reading_diff_meaning"
  | "partial";

export type DuplicateMatch = {
  scope: "file" | "database";
  kind: DuplicateKind;
  match_source?: "library" | "lesson";
  lesson_id?: string | null;
  matched_row?: number;
  existing?: {
    id: string;
    code: string;
    primary_text: string;
    reading_text: string | null;
    meaning_vi: string;
    level: string;
    status: string;
    version: number;
    lesson_id?: string | null;
  };
  message_vi: string;
};

export type ValidatedImportRow = {
  row_number: number;
  sheet_name?: string;
  raw: Record<string, string>;
  normalized: NormalizedImportRow | null;
  status: "valid" | "warning" | "error" | "duplicate" | "skipped";
  issues: ValidationIssue[];
  duplicate: DuplicateMatch | null;
};

export type ParsedTable = {
  format: "xlsx" | "csv" | "tsv" | "json";
  file_name: string;
  sheets: {
    name: string;
    headers: string[];
    rows: { row_number: number; cells: Record<string, string> }[];
    total_rows: number;
    formula_cells: number;
  }[];
  /** Present when JSON or multi-sheet Lesson workbook is parsed as lesson packages. */
  lesson_packages?: unknown[];
};
