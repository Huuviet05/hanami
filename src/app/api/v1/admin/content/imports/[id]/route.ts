import { z } from "zod";
import { session } from "@/features/account/session";
import { editorial } from "@/features/account/model";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers });
  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) {
    return Response.json({ code: "INVALID_ID", message_vi: "Mã lần nhập không hợp lệ." }, { status: 400, headers });
  }
  const { data, error } = await user.db.rpc("get_import_batch", { p_batch_id: id });
  if (error) {
    return Response.json({ code: "BATCH_READ_FAILED", message_vi: "Không tải được chi tiết lần nhập." }, { status: 503, headers });
  }
  if (!data) {
    return Response.json({ code: "NOT_FOUND", message_vi: "Không tìm thấy lần nhập này." }, { status: 404, headers });
  }
  return Response.json(data, { headers });
}
