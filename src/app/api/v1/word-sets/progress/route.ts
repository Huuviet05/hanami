import { z } from "zod";
import { session } from "@/features/account/session";
import { accepts } from "@/features/cards/request";
import type { Json } from "@/lib/supabase/database";

const headers = { "Cache-Control": "private, no-store" };
const bodySchema = z.strictObject({ placement_id: z.uuid() });

export async function POST(request: Request) {
  if (!accepts(request)) return new Response(null, { status: 403, headers });
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { code: "INVALID_PLACEMENT", message_vi: "Mã vị trí từ không hợp lệ." },
      { status: 400, headers },
    );
  }

  const { data, error } = await user.db.rpc("mark_word_set_progress", {
    payload: parsed.data as unknown as Json,
  });
  if (error) {
    const forbidden = error.code === "42501";
    return Response.json(
      { code: forbidden ? "FORBIDDEN" : "PROGRESS_FAILED", message_vi: "Chưa lưu được tiến độ xem thẻ." },
      { status: forbidden ? 403 : 503, headers },
    );
  }
  return Response.json(data, { headers });
}
