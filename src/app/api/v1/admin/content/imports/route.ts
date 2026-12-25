import { session } from "@/features/account/session";
import { editorial } from "@/features/account/model";
import { ENTITY_TYPES } from "@/features/content/shared/types";
import type { Json } from "@/lib/supabase/database";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers });

  const url = new URL(request.url);
  const rawType = url.searchParams.get("entity_type") ?? "";
  const status = url.searchParams.get("status") ?? "";
  const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
  const page_size = Math.min(100, Math.max(1, Number(url.searchParams.get("page_size")) || 20));

  const filters = {
    ...((ENTITY_TYPES as readonly string[]).includes(rawType) ? { entity_type: rawType } : {}),
    ...(status ? { status } : {}),
    page,
    page_size,
  };

  const { data, error } = await user.db.rpc("list_import_batches", {
    filters: filters as unknown as Json,
  });
  if (error) {
    return Response.json(
      { code: "HISTORY_FAILED", message_vi: "Chưa tải được lịch sử nhập hàng loạt." },
      { status: 503, headers },
    );
  }
  return Response.json(data, { headers });
}
