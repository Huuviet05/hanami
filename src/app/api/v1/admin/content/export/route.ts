import { z } from "zod";
import { session } from "@/features/account/session";
import { editorial } from "@/features/account/model";
import {
  contentItemSchema,
  JLPT_LEVELS,
  LIBRARY_ENTITY_TYPES,
} from "@/features/content/shared/types";
import { libraryFilterSchema, normalizeSearchQuery } from "@/features/content/library/repository";
import { exportContentItems, exportLessonsPackage } from "@/features/content/export/serialize";
import type { LessonFile } from "@/features/content/schema";
import type { Json } from "@/lib/supabase/database";

const headersBase = { "Cache-Control": "private, no-store" };

const exportRequestSchema = z.object({
  format: z.enum(["xlsx", "csv", "json"]).default("xlsx"),
  scope: z.enum(["selected", "filtered", "type", "level", "lesson", "full"]).default("filtered"),
  item_type: z.enum(LIBRARY_ENTITY_TYPES).optional(),
  level: z.enum(JLPT_LEVELS).optional(),
  ids: z.array(z.uuid()).max(500).optional(),
  lesson_revision_id: z.uuid().optional(),
  columns: z.array(z.string().max(64)).max(40).optional(),
  filters: libraryFilterSchema.optional(),
});

export async function POST(request: Request) {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers: headersBase });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers: headersBase });

  const body = await request.json().catch(() => null);
  const parsed = exportRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { code: "INVALID_EXPORT", message_vi: "Yêu cầu xuất dữ liệu chưa hợp lệ." },
      { status: 400, headers: headersBase },
    );
  }
  const p = parsed.data;

  if (p.scope === "lesson" && p.lesson_revision_id) {
    const { data, error } = await user.db
      .from("lesson_revisions")
      .select("lesson_id,revision,body")
      .eq("id", p.lesson_revision_id)
      .maybeSingle();
    if (error || !data) {
      return Response.json({ code: "LESSON_NOT_FOUND", message_vi: "Không tìm thấy bài học cần xuất." }, { status: 404, headers: headersBase });
    }
    const lesson = data.body as unknown as LessonFile;
    const fmt = p.format === "csv" ? "xlsx" : p.format;
    const out = await exportLessonsPackage([lesson], fmt, `hanami-${data.lesson_id}-r${data.revision}`);
    return new Response(new Uint8Array(out.buffer), {
      status: 200,
      headers: {
        ...headersBase,
        "Content-Type": out.contentType,
        "Content-Disposition": `attachment; filename="${out.fileName}"`,
      },
    });
  }

  const allItems: z.infer<typeof contentItemSchema>[] = [];
  const baseFilter =
    p.scope === "selected"
      ? { ids: p.ids ?? [], status: "all" as const }
      : p.scope === "type"
        ? { item_type: p.item_type }
        : p.scope === "level"
          ? { level: p.level }
          : p.scope === "full"
            ? {}
            : {
                ...(p.filters ?? {}),
                ...(p.item_type ? { item_type: p.item_type } : {}),
                ...(p.filters?.query ? { query: normalizeSearchQuery(p.filters.query) } : {}),
              };

  // Fetch up to 50 pages (5,000 rows cap per export request).
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await user.db.rpc("list_content_items", {
      filters: { ...baseFilter, page, page_size: 100 } as unknown as Json,
    });
    if (error) {
      return Response.json({ code: "EXPORT_READ_FAILED", message_vi: "Không tải được dữ liệu để xuất." }, { status: 503, headers: headersBase });
    }
    const parsedPage = z
      .object({ items: z.array(contentItemSchema), total: z.number() })
      .safeParse(data);
    if (!parsedPage.success) break;
    allItems.push(...parsedPage.data.items);
    if (allItems.length >= parsedPage.data.total || parsedPage.data.items.length < 100) break;
  }

  const stem =
    p.scope === "full"
      ? "hanami-full-library"
      : p.item_type
        ? `hanami-${p.item_type}`
        : p.level
          ? `hanami-${p.level}`
          : "hanami-export";

  const out = await exportContentItems(allItems, p.format, {
    fileStem: stem,
    columns: p.columns,
    multiType: p.scope === "full" || p.scope === "level",
  });

  return new Response(new Uint8Array(out.buffer), {
    status: 200,
    headers: {
      ...headersBase,
      "Content-Type": out.contentType,
      "Content-Disposition": `attachment; filename="${out.fileName}"`,
    },
  });
}
