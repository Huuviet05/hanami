import { z } from "zod";
import { session } from "@/features/account/session";
import { editorial } from "@/features/account/model";
import {
  DUPLICATE_STRATEGIES,
  ENTITY_TYPES,
  normalizedImportRowSchema,
} from "@/features/content/shared/types";
import { validateLessonPackages } from "@/features/content/import/validators/validate-rows";
import { computeContentHashForType } from "@/features/content/library/repository";
import { buildSearchText } from "@/features/content/shared/normalize";
import type { Json } from "@/lib/supabase/database";

const headers = { "Cache-Control": "private, no-store" };

const commitSchema = z.object({
  entity_type: z.enum(ENTITY_TYPES),
  idempotency_key: z.string().trim().min(8).max(128),
  batch_id: z.uuid().optional(),
  chunk_index: z.number().int().min(0).max(500).default(0),
  is_final_chunk: z.boolean().default(true),
  source_format: z.enum(["xlsx", "csv", "tsv", "json"]).default("xlsx"),
  file_name: z.string().trim().min(1).max(255),
  sheet_name: z.string().trim().max(120).optional(),
  duplicate_strategy: z.enum(DUPLICATE_STRATEGIES).default("skip"),
  total_rows: z.number().int().min(0).max(20_000).default(0),
  duration_ms: z.number().int().min(0).max(600_000).default(0),
  mapping_snapshot: z.record(z.string(), z.string()).default({}),
  rows: z.array(normalizedImportRowSchema).max(500).optional(),
  lessons: z.array(z.unknown()).max(25).optional(),
});

export async function POST(request: Request) {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers });

  const body = await request.json().catch(() => null);
  const parsed = commitSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { code: "INVALID_COMMIT", message_vi: "Dữ liệu xác nhận nhập chưa hợp lệ (tối đa 500 dòng mỗi lô)." },
      { status: 400, headers },
    );
  }

  const p = parsed.data;
  if (p.entity_type === "lesson") {
    const check = validateLessonPackages(p.lessons ?? []);
    if (!check.ok || check.lessons.length === 0) {
      return Response.json(
        {
          code: "INVALID_LESSON_PACKAGE",
          message_vi: check.issues[0]?.reason_vi || "Gói bài học không hợp lệ.",
        },
        { status: 400, headers },
      );
    }
    const { data, error } = await user.db.rpc("commit_lesson_import_batch", {
      payload: {
        idempotency_key: p.idempotency_key,
        source_format: p.source_format,
        file_name: p.file_name,
        duration_ms: p.duration_ms,
        lessons: check.lessons,
      } as unknown as Json,
    });
    if (error) {
      const dup = error.message.match(/DUPLICATE_LESSON \d+ ([\w-]+)/);
      return Response.json(
        {
          code: dup ? "DUPLICATE_LESSON" : "LESSON_IMPORT_FAILED",
          message_vi: dup
            ? `Bài học ${dup[1]} đã tồn tại ở phiên bản này. Tăng revision nếu muốn tạo bản mới.`
            : "Không thể nhập gói bài học. Toàn bộ giao dịch đã được hoàn lại nguyên vẹn.",
        },
        { status: dup ? 409 : 400, headers },
      );
    }
    return Response.json(data, { headers });
  }

  const type = p.entity_type;
  const rows = (p.rows ?? []).map((r) => ({
    ...r,
    // Bảo đảm search_text & content_hash luôn được tính chuẩn phía máy chủ.
    search_text:
      r.search_text ||
      buildSearchText([r.code, r.secondary_code, r.primary_text, r.reading_text, r.meaning_vi, r.topic]),
    content_hash: computeContentHashForType(type, r),
  }));

  if (rows.length === 0) {
    return Response.json({ code: "EMPTY_ROWS", message_vi: "Không có dòng hợp lệ nào để lưu." }, { status: 400, headers });
  }

  const { data, error } = await user.db.rpc("commit_content_import", {
    payload: {
      idempotency_key: p.idempotency_key,
      batch_id: p.batch_id,
      chunk_index: p.chunk_index,
      is_final_chunk: p.is_final_chunk,
      entity_type: p.entity_type,
      source_format: p.source_format,
      file_name: p.file_name,
      sheet_name: p.sheet_name,
      duplicate_strategy: p.duplicate_strategy,
      total_rows: p.total_rows || rows.length,
      duration_ms: p.duration_ms,
      mapping_snapshot: p.mapping_snapshot,
      rows,
    } as unknown as Json,
  });

  if (error) {
    const conflict = /IMPORT_CONFLICT|INVALID_CHUNK|IDEMPOTENCY_MISMATCH|BATCH_CLOSED/.test(error.message) || error.code === "23505";
    if (conflict) {
      return Response.json({
        code: "IMPORT_CONFLICT",
        message_vi: "Dữ liệu hoặc đợt nhập đã thay đổi. Kiểm tra lịch sử và đối chiếu lại tệp trước khi nhập tiếp. Các lô đã lưu vẫn được giữ.",
      }, { status: 409, headers });
    }
    return Response.json(
      { code: "COMMIT_FAILED", message_vi: "Không thể lưu lô dữ liệu nhập. Giao dịch đã hoàn lại an toàn." },
      { status: 400, headers },
    );
  }
  return Response.json(data, { headers });
}
