import { z } from "zod";
import { session } from "@/features/account/session";
import { editorial } from "@/features/account/model";
import {
  ENTITY_TYPES,
  type LibraryEntityType,
} from "@/features/content/shared/types";
import { applyColumnMapping } from "@/features/content/import/mapping/apply-mapping";
import {
  summarizeValidatedRows,
  validateLessonPackages,
  validateMappedRow,
} from "@/features/content/import/validators/validate-rows";
import {
  classifyInFileDuplicates,
  mergeDatabaseDuplicates,
  type DbDuplicateEntry,
} from "@/features/content/import/duplicates/classify";
import type { Json } from "@/lib/supabase/database";

const headers = { "Cache-Control": "private, no-store" };

const payloadSchema = z.object({
  entity_type: z.enum(ENTITY_TYPES),
  sheet_name: z.string().max(120).optional(),
  mapping: z.record(z.string(), z.string()).default({}),
  defaults: z.record(z.string(), z.string()).default({}),
  skip_examples: z.boolean().default(true),
  rows: z
    .array(
      z.object({
        row_number: z.number().int().min(0),
        cells: z.record(z.string(), z.string()),
      }),
    )
    .max(10_000)
    .default([]),
  lesson_packages: z.array(z.unknown()).max(25).optional(),
});

export async function POST(request: Request) {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers });

  const body = await request.json().catch(() => null);
  const parsed = payloadSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { code: "INVALID_REQUEST", message_vi: "Dữ liệu kiểm tra chưa hợp lệ." },
      { status: 400, headers },
    );
  }

  const { entity_type, sheet_name, mapping, defaults, skip_examples, rows, lesson_packages } = parsed.data;

  if (entity_type === "lesson") {
    const result = validateLessonPackages(lesson_packages ?? []);
    return Response.json(
      {
        entity_type: "lesson",
        lesson_ok: result.ok,
        lessons: result.lessons,
        issues: result.issues,
        summary: {
          total: (lesson_packages ?? []).length,
          valid: result.ok ? result.lessons.length : 0,
          error: result.ok ? 0 : result.issues.filter((i) => i.severity === "error").length,
          warning: result.issues.filter((i) => i.severity === "warning").length,
          duplicate_in_file: 0,
          duplicate_in_db: 0,
          skipped: 0,
          will_create: result.ok ? result.lessons.length : 0,
          will_update: 0,
        },
        rows: [],
      },
      { headers },
    );
  }

  const mapped = applyColumnMapping(rows, mapping, defaults, sheet_name, skip_examples);
  const validated = mapped.map((row) => validateMappedRow(entity_type as LibraryEntityType, row));
  const withFileDups = classifyInFileDuplicates(validated);

  // Đối chiếu trùng với database theo lô <= 500 dòng.
  const candidates = withFileDups
    .filter((r) => r.normalized && r.status !== "error" && r.status !== "skipped")
    .map((r) => ({
      row_number: r.row_number,
      code: r.normalized!.code,
      primary_text: r.normalized!.primary_text,
      reading_text: r.normalized!.reading_text ?? "",
      meaning_vi: r.normalized!.meaning_vi,
      content_hash: r.normalized!.content_hash,
    }));

  const dbMatches: DbDuplicateEntry[] = [];
  for (let i = 0; i < candidates.length; i += 500) {
    const chunk = candidates.slice(i, i + 500);
    const { data, error } = await user.db.rpc("detect_content_duplicates", {
      payload: { item_type: entity_type, rows: chunk } as unknown as Json,
    });
    const matches = (data as { matches?: DbDuplicateEntry[] } | null)?.matches;
    if (error || !Array.isArray(matches)) {
      return Response.json({
        code: "DUPLICATE_CHECK_FAILED",
        message_vi: "Chưa đối chiếu được với kho học liệu. Vui lòng kiểm tra lại trước khi nhập.",
      }, { status: 503, headers });
    }
    dbMatches.push(...matches);
  }

  const existing = new Map(dbMatches.map(m => [m.row_number, m]));
  const merged = mergeDatabaseDuplicates(withFileDups, dbMatches).map(r => {
    const match = existing.get(r.row_number);
    // Không gán expected_item_id cho kết quả đối chiếu từ bảng bài học (chỉ gắn với kho độc lập).
    if (!match || match.match_source === "lesson" || !r.normalized || match.existing.code !== r.normalized.code) return r;
    return { ...r, normalized: {
      ...r.normalized, expected_item_id: match.existing.id, expected_version: match.existing.version,
    } };
  });
  const summary = summarizeValidatedRows(merged);

  return Response.json(
    {
      entity_type,
      rows: merged,
      summary,
    },
    { headers },
  );
}
