import { z } from "zod";
import { session } from "@/features/account/session";
import { editorial } from "@/features/account/model";
import type { Json } from "@/lib/supabase/database";

const headers = { "Cache-Control": "private, no-store" };

const bodySchema = z.object({
  links: z
    .array(
      z.object({
        item_id: z.uuid(),
        sort_order: z.number().int().min(0).max(500),
      }),
    )
    .max(500),
});

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers });

  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) {
    return Response.json({ code: "INVALID_ID", message_vi: "Mã phiên bản bài học không hợp lệ." }, { status: 400, headers });
  }
  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ code: "INVALID_LINKS", message_vi: "Danh sách liên kết bài học không hợp lệ." }, { status: 400, headers });
  }

  const { data, error } = await user.db.rpc("sync_lesson_content_links", {
    p_revision_id: id,
    p_links: parsed.data.links as unknown as Json,
  });
  if (error) {
    const immutable = error.message.includes("IMMUTABLE_REVISION");
    return Response.json(
      {
        code: immutable ? "IMMUTABLE_REVISION" : "SYNC_LINKS_FAILED",
        message_vi: immutable
          ? "Không thể sửa liên kết của phiên bản đã xuất bản hoặc đã thu hồi."
          : "Không đồng bộ được liên kết học liệu.",
      },
      { status: immutable ? 409 : 400, headers },
    );
  }
  return Response.json(data, { headers });
}
