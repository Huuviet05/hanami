import "server-only";
import { z } from "zod";
import {
  buildSearchText,
  computeContentHash,
  normalizeCode,
  normalizeJa,
  stripVietnameseDiacritics,
} from "@/features/content/shared/normalize";
import {
  audioNameSchema,
  codeSchema,
  imageNameSchema,
  JLPT_LEVELS,
  LIBRARY_ENTITY_TYPES,
  type LibraryEntityType,
} from "@/features/content/shared/types";

export const libraryFilterSchema = z.object({
  item_type: z.enum(LIBRARY_ENTITY_TYPES).optional(),
  level: z.enum(JLPT_LEVELS).optional(),
  status: z.enum(["draft", "reviewed", "published", "archived", "all"]).optional(),
  topic: z.string().trim().max(120).optional(),
  subtype: z.string().trim().max(80).optional(),
  missing_media: z.boolean().optional(),
  query: z.string().trim().max(160).optional(),
  sort: z.enum(["updated_desc", "updated_asc", "created_desc", "created_asc", "code_asc"]).optional(),
  page: z.number().int().min(1).max(1000).optional(),
  page_size: z.number().int().min(1).max(100).optional(),
  ids: z.array(z.uuid()).max(500).optional(),
});

export const upsertContentItemInputSchema = z.object({
  id: z.uuid().optional(),
  expected_version: z.number().int().positive().optional(),
  item_type: z.enum(LIBRARY_ENTITY_TYPES),
  code: codeSchema,
  secondary_code: codeSchema.nullable().optional().or(z.literal("")),
  level: z.enum(JLPT_LEVELS).default("N5"),
  topic: z.string().trim().max(120).default("Giao tiếp"),
  subtype: z.string().trim().max(80).nullable().optional(),
  primary_text: z.string().trim().min(1, "Thiếu nội dung chính.").max(2400),
  reading_text: z.string().trim().max(2400).nullable().optional(),
  meaning_vi: z.string().trim().max(2400).default(""),
  data: z.record(z.string(), z.unknown()).default({}),
  audio_asset_id: audioNameSchema.nullable().optional().or(z.literal("")),
  image_asset_id: imageNameSchema.nullable().optional().or(z.literal("")),
  source: z.string().trim().max(500).default("Tự biên soạn cho Hanami"),
  reason: z.string().trim().max(500).optional(),
});

export function buildContentItemPayload(input: z.infer<typeof upsertContentItemInputSchema>) {
  const code = normalizeCode(input.code);
  const secondary = input.secondary_code ? normalizeCode(input.secondary_code) : null;
  const reading = input.reading_text?.trim() || null;
  const dataValues = Object.values(input.data).flatMap((v) =>
    typeof v === "string" ? [v] : Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [],
  );
  const search_text = buildSearchText([
    code,
    secondary,
    input.primary_text,
    reading,
    input.meaning_vi,
    input.topic,
    ...dataValues.slice(0, 10),
  ]);
  const content_hash = computeContentHashForType(input.item_type, {
    primary_text: input.primary_text,
    reading_text: reading,
    meaning_vi: input.meaning_vi,
    subtype: input.subtype ?? null,
    data: input.data,
  });

  return {
    id: input.id,
    expected_version: input.expected_version,
    item_type: input.item_type,
    code,
    secondary_code: secondary,
    level: input.level,
    topic: input.topic || "Giao tiếp",
    subtype: input.subtype?.trim() || null,
    primary_text: input.primary_text,
    reading_text: reading,
    meaning_vi: input.meaning_vi,
    search_text,
    content_hash,
    data: input.data,
    audio_asset_id: input.audio_asset_id?.trim() || null,
    image_asset_id: input.image_asset_id?.trim() || null,
    source: input.source || "Tự biên soạn cho Hanami",
    reason: input.reason?.trim() || undefined,
  };
}

/**
 * Hash theo ngữ nghĩa từng loại học liệu:
 * - Từ vựng: surface + reading + meaning (tránh gộp 生 hoặc 橋/箸).
 * - Kanji: character + on + kun + han_viet.
 * - Ngữ pháp: pattern + formula + meaning.
 * - Câu hỏi: prompt + prompt_ja + choices.
 * - Hội thoại: ja + speaker + vi.
 */
export function computeContentHashForType(
  itemType: LibraryEntityType,
  row: {
    primary_text: string;
    reading_text?: string | null;
    meaning_vi?: string;
    subtype?: string | null;
    data?: Record<string, unknown>;
  },
): string {
  const data = row.data ?? {};
  switch (itemType) {
    case "vocabulary":
      return computeContentHash([row.primary_text, row.reading_text, row.meaning_vi, row.subtype]);
    case "kanji":
      return computeContentHash([
        row.primary_text,
        row.reading_text,
        String(data.on_readings ?? ""),
        String(data.kun_readings ?? ""),
        row.meaning_vi,
      ]);
    case "grammar":
      return computeContentHash([row.primary_text, String(data.formula ?? ""), row.meaning_vi]);
    case "question":
      return computeContentHash([
        row.primary_text,
        row.reading_text,
        JSON.stringify(data.choices ?? {}),
        String(data.correct_option_id ?? ""),
      ]);
    case "dialogue":
      return computeContentHash([row.primary_text, String(data.speaker_vi ?? ""), row.meaning_vi]);
  }
}

export function normalizeSearchQuery(raw: string | null | undefined): string | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;
  const normalized = normalizeJa(stripVietnameseDiacritics(trimmed));
  return normalized || trimmed.toLowerCase();
}
