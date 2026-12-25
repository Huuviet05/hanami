import { session } from "@/features/account/session";
import { editorial } from "@/features/account/model";
import {
  buildContentItemPayload,
  libraryFilterSchema,
  normalizeSearchQuery,
  upsertContentItemInputSchema,
} from "@/features/content/library/repository";
import { contentItemSchema } from "@/features/content/shared/types";
import type { Json } from "@/lib/supabase/database";
import { z } from "zod";

const headers = { "Cache-Control": "private, no-store" };

const listResponseSchema = z.object({
  items: z.array(contentItemSchema),
  total: z.number(),
  page: z.number(),
  page_size: z.number(),
  topics: z.array(z.string()),
});

export async function GET(request: Request) {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers });

  const url = new URL(request.url);
  const rawIds = url.searchParams.get("ids");
  const parsedFilter = libraryFilterSchema.safeParse({
    item_type: url.searchParams.get("item_type") || undefined,
    level: url.searchParams.get("level") || undefined,
    status: url.searchParams.get("status") || undefined,
    topic: url.searchParams.get("topic") || undefined,
    subtype: url.searchParams.get("subtype") || undefined,
    missing_media: url.searchParams.get("missing_media") === "1" || url.searchParams.get("missing_media") === "true" ? true : undefined,
    query: url.searchParams.get("query") || undefined,
    sort: url.searchParams.get("sort") || undefined,
    page: url.searchParams.get("page") ? Number(url.searchParams.get("page")) : undefined,
    page_size: url.searchParams.get("page_size") ? Number(url.searchParams.get("page_size")) : undefined,
    ids: rawIds ? rawIds.split(",").filter(Boolean) : undefined,
  });

  if (!parsedFilter.success) {
    return Response.json(
      { code: "INVALID_FILTER", message_vi: "Bộ lọc không hợp lệ." },
      { status: 400, headers },
    );
  }

  const query = normalizeSearchQuery(parsedFilter.data.query);
  const filters = {
    ...parsedFilter.data,
    ...(query ? { query } : {}),
  };

  const { data, error } = await user.db.rpc("list_content_items", {
    filters: filters as unknown as Json,
  });
  const parsed = listResponseSchema.safeParse(data);
  if (error || !parsed.success) {
    return Response.json(
      { code: "LIBRARY_LIST_FAILED", message_vi: "Chưa tải được danh sách học liệu." },
      { status: 503, headers },
    );
  }
  return Response.json(parsed.data, { headers });
}

export async function POST(request: Request) {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers });

  const body = await request.json().catch(() => null);
  const parsed = upsertContentItemInputSchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return Response.json(
      {
        code: "INVALID_CONTENT",
        message_vi: first?.message || "Dữ liệu học liệu chưa hợp lệ.",
        issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      },
      { status: 400, headers },
    );
  }

  const payload = buildContentItemPayload({ ...parsed.data, id: undefined, expected_version: undefined });
  const { data, error } = await user.db.rpc("upsert_content_item", {
    payload: payload as unknown as Json,
  });
  if (error) {
    const dup = error.message.includes("DUPLICATE_CODE");
    return Response.json(
      {
        code: dup ? "DUPLICATE_CODE" : "CONTENT_CREATE_FAILED",
        message_vi: dup
          ? `Mã ${payload.code} đã tồn tại trong cùng loại học liệu.`
          : "Không thể tạo học liệu mới. Kiểm tra lại dữ liệu đầu vào.",
      },
      { status: dup ? 409 : 400, headers },
    );
  }
  return Response.json(data, { status: 201, headers });
}
