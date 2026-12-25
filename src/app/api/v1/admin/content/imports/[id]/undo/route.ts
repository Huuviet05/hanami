import { z } from "zod";
import { session } from "@/features/account/session";
import { editorial } from "@/features/account/model";

const headers = { "Cache-Control": "private, no-store" };

const undoSchema = z.object({
  reason: z.string().trim().min(3, "Nhập lý do hoàn tác (tối thiểu 3 ký tự).").max(1000),
});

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
  const { data, error } = await user.db.rpc("preview_undo_import_batch", { p_batch_id: id });
  if (error || !data) {
    return Response.json({ code: "PREVIEW_FAILED", message_vi: "Chưa xem trước được tác động hoàn tác." }, { status: 400, headers });
  }
  return Response.json(data, { headers });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });
  if (user.role !== "admin") {
    return Response.json(
      { code: "ADMIN_ONLY", message_vi: "Chỉ quản trị viên (admin) mới được hoàn tác lần nhập." },
      { status: 403, headers },
    );
  }
  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) {
    return Response.json({ code: "INVALID_ID", message_vi: "Mã lần nhập không hợp lệ." }, { status: 400, headers });
  }
  const body = await request.json().catch(() => null);
  const parsed = undoSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { code: "INVALID_REASON", message_vi: parsed.error.issues[0]?.message || "Cần nhập lý do hoàn tác." },
      { status: 400, headers },
    );
  }
  const { data, error } = await user.db.rpc("undo_import_batch", {
    p_batch_id: id,
    p_reason: parsed.data.reason,
  });
  if (error) {
    return Response.json(
      {
        code: "UNDO_BLOCKED",
        message_vi: error.message.includes("UNDO_BLOCKED")
          ? error.message.replace(/^.*UNDO_BLOCKED\s*/, "")
          : "Không thể hoàn tác lần nhập này do có mục đã xuất bản, đang liên kết hoặc đã bị chỉnh sửa sau đó.",
      },
      { status: 409, headers },
    );
  }
  return Response.json(data, { headers });
}
