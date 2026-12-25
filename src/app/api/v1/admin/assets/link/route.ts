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
        bucket: z.enum(["lesson-audio", "lesson-media"]),
        asset_name: z.string().trim().min(1).max(120),
      }),
    )
    .min(1)
    .max(200),
});

export async function POST(request: Request) {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers });

  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { code: "INVALID_LINKS", message_vi: "Danh sách liên kết tài nguyên chưa hợp lệ." },
      { status: 400, headers },
    );
  }

  const { data, error } = await user.db.rpc("link_assets_to_content", {
    payload: parsed.data as unknown as Json,
  });
  if (error) {
    return Response.json(
      { code: "LINK_FAILED", message_vi: "Không thể gắn tài nguyên vào học liệu." },
      { status: 400, headers },
    );
  }
  return Response.json(data, { headers });
}
