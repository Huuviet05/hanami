import { z } from "zod";
import { session } from "@/features/account/session";
import { editorial } from "@/features/account/model";
import type { Json } from "@/lib/supabase/database";

const headers = { "Cache-Control": "private, no-store" };

const bodySchema = z.object({
  ids: z.array(z.uuid()).min(1, "Chọn ít nhất một mục.").max(200),
  action: z.enum(["archive", "restore"]).default("archive"),
  reason: z.string().trim().max(500).optional(),
});

export async function POST(request: Request) {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers });

  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { code: "INVALID_REQUEST", message_vi: parsed.error.issues[0]?.message || "Yêu cầu không hợp lệ." },
      { status: 400, headers },
    );
  }

  const { data, error } = await user.db.rpc("archive_content_items", {
    payload: parsed.data as unknown as Json,
  });
  if (error) {
    return Response.json(
      { code: "ARCHIVE_FAILED", message_vi: "Không thể cập nhật trạng thái lưu trữ." },
      { status: 400, headers },
    );
  }
  return Response.json(data, { headers });
}
