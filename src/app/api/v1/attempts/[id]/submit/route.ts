import { z } from "zod";
import { session } from "@/features/account/session";
import { accepts } from "@/features/cards/request";
import { recordOpsEvent } from "@/features/monitoring/logger";
import { submitAttemptInput } from "@/features/quiz/model";
import { apiError } from "@/features/quiz/errors";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!accepts(request)) return apiError("FORBIDDEN", "Yêu cầu không hợp lệ.", 403);
  const user = await session();
  if (!user) return apiError("UNAUTHENTICATED", "Vui lòng đăng nhập để nộp bài.", 401);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success)
    return apiError("NOT_FOUND", "Không tìm thấy lượt làm bài.", 404);
  const parsed = submitAttemptInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return apiError("INVALID_SUBMIT", "Thiếu mã yêu cầu hoặc đáp án chưa hợp lệ.", 422);
  const { data, error } = await user.db.rpc("grade_attempt", {
    payload: {
      attempt_id: id,
      request_id: parsed.data.request_id,
      ...(parsed.data.answers !== undefined ? { answers: parsed.data.answers } : {}),
    },
  });
  if (error) {
    if (error.code === "P0002") return apiError("NOT_FOUND", "Không tìm thấy lượt làm bài.", 404);
    if (error.code === "42501") return apiError("FORBIDDEN", "Bạn không có quyền nộp lượt này.", 403);
    if (error.message.includes("REQUIRED_STEP"))
      return apiError("REQUIRED_STEP", "Cần hoàn tất các bước học bắt buộc trước khi nộp bài.", 422);
    if (error.message.includes("INVALID_ANSWERS"))
      return apiError("INVALID_ANSWERS", "Một số đáp án không thuộc câu hỏi trong lượt.", 422);
    const incident_code = await recordOpsEvent("quiz", "grade_attempt", {
      ok: false,
      severity: "critical",
      httpStatus: 503,
      errorCode: error.code ?? "SUBMIT_FAILED",
    });
    return apiError(
      "SUBMIT_FAILED",
      "Chưa nộp được bài. Dữ liệu vẫn an toàn, hãy thử lại.",
      503,
      incident_code ? { incident_code } : {},
    );
  }
  if (data && typeof data === "object" && "conflict" in data) {
    const conflict = String(data.conflict);
    const msg =
      conflict === "payload_mismatch"
        ? "Mã yêu cầu đã được dùng với nội dung khác."
        : "Lượt làm này đã được nộp trước đó.";
    return apiError(conflict, msg, 409, data as Record<string, unknown>);
  }
  void recordOpsEvent("quiz", "grade_attempt", { ok: true });
  return Response.json(data, { headers: { "Cache-Control": "private, no-store" } });
}
