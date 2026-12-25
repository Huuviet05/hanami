import { z } from "zod";
import { session } from "@/features/account/session";
import { editorial } from "@/features/account/model";
import { accepts } from "@/features/cards/request";
import { apiError } from "@/features/quiz/errors";
import { resolveReportSchema } from "@/features/reports/model";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!accepts(request)) return apiError("FORBIDDEN", "Yêu cầu không hợp lệ.", 403);
  const user = await session();
  if (!user) return apiError("UNAUTHENTICATED", "Vui lòng đăng nhập.", 401);
  if (!editorial(user.role)) return apiError("FORBIDDEN", "Bạn không có quyền xử lý báo lỗi.", 403);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return apiError("NOT_FOUND", "Không tìm thấy báo lỗi.", 404);
  const parsed = resolveReportSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError("INVALID_UPDATE", "Nội dung cập nhật chưa hợp lệ.", 422);
  const { data, error } = await user.db.rpc("resolve_content_report", {
    payload: {
      id,
      status: parsed.data.status,
      category: parsed.data.category ?? "",
      resolution_note: parsed.data.resolution_note ?? "",
    },
  });
  if (error) {
    if (error.code === "P0002") return apiError("NOT_FOUND", "Không tìm thấy báo lỗi.", 404);
    return apiError("UPDATE_FAILED", "Chưa cập nhật được báo lỗi.", 503);
  }
  return Response.json(data, { headers: { "Cache-Control": "private, no-store" } });
}
