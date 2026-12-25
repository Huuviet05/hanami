import { z } from "zod";
import { session } from "@/features/account/session";
import { accepts } from "@/features/cards/request";
import { recordOpsEvent } from "@/features/monitoring/logger";
import { saveAnswerInput } from "@/features/quiz/model";
import { apiError } from "@/features/quiz/errors";

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!accepts(request)) return apiError("FORBIDDEN", "Yêu cầu không hợp lệ.", 403);
  const user = await session();
  if (!user) return apiError("UNAUTHENTICATED", "Vui lòng đăng nhập để lưu đáp án.", 401);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success)
    return apiError("NOT_FOUND", "Không tìm thấy lượt làm bài.", 404);
  const parsed = saveAnswerInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return apiError("INVALID_ANSWER", "Lựa chọn hoặc thứ tự lưu chưa hợp lệ.", 422);
  const { data, error } = await user.db.rpc("save_attempt_answer", {
    payload: { attempt_id: id, ...parsed.data },
  });
  if (error) {
    if (error.code === "P0002") return apiError("NOT_FOUND", "Không tìm thấy lượt làm hoặc câu hỏi.", 404);
    if (error.code === "42501") return apiError("FORBIDDEN", "Bạn không có quyền sửa lượt này.", 403);
    if (error.code === "22023") return apiError("INVALID_ANSWER", "Phương án không thuộc câu hỏi này.", 422);
    const incident_code = await recordOpsEvent("sync", "save_attempt_answer", {
      ok: false,
      severity: "error",
      httpStatus: 503,
      errorCode: error.code ?? "SAVE_FAILED",
    });
    return apiError(
      "SAVE_FAILED",
      "Chưa lưu được lựa chọn. Hãy thử lại.",
      503,
      incident_code ? { incident_code } : {},
    );
  }
  if (data && typeof data === "object" && "conflict" in data) {
    const conflict = data.conflict;
    const message =
      conflict === "locked"
        ? "Lượt làm đã được nộp và không thể thay đổi."
        : "Đã có lựa chọn mới hơn trên thiết bị khác.";
    return apiError(String(conflict), message, 409, data as Record<string, unknown>);
  }
  return Response.json(data, { headers: { "Cache-Control": "private, no-store" } });
}
