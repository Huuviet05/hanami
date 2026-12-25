import { session } from "@/features/account/session";
import { editorial } from "@/features/account/model";
import { accepts } from "@/features/cards/request";
import { apiError } from "@/features/quiz/errors";
import { contentReportListSchema, submitReportSchema } from "@/features/reports/model";
import { recordOpsEvent } from "@/features/monitoring/logger";

export async function POST(request: Request) {
  if (!accepts(request)) return apiError("FORBIDDEN", "Yêu cầu không hợp lệ.", 403);
  const user = await session();
  if (!user) return apiError("UNAUTHENTICATED", "Vui lòng đăng nhập để báo lỗi học liệu.", 401);
  const parsed = submitReportSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError("INVALID_REPORT", "Thông tin báo lỗi chưa hợp lệ.", 422);

  // Explicitly pass only allowed content metadata (never email, answers, private notes or session tokens).
  const { data, error } = await user.db.rpc("submit_content_report", {
    payload: {
      content_type: parsed.data.content_type,
      content_id: parsed.data.content_id,
      lesson_id: parsed.data.lesson_id ?? null,
      lesson_revision_id: parsed.data.lesson_revision_id ?? null,
      question_revision_id: parsed.data.question_revision_id ?? null,
      content_version: parsed.data.content_version ?? 1,
      reason: parsed.data.reason,
      description: parsed.data.description ?? "",
    },
  });
  if (error) {
    const incident = await recordOpsEvent("content", "submit_report", {
      ok: false,
      httpStatus: 503,
      errorCode: error.code || "REPORT_ERROR",
      meta: { content_type: parsed.data.content_type },
    });
    return apiError(
      "REPORT_FAILED",
      "Chưa gửi được báo lỗi. Hãy thử lại.",
      503,
      incident ? { incident_code: incident } : {},
    );
  }
  if (data && typeof data === "object" && "error" in data && data.error === "RATE_LIMITED") {
    return apiError("RATE_LIMITED", "Bạn đã gửi quá nhiều báo lỗi trong giờ này. Vui lòng thử lại sau.", 429, {
      retry_after_seconds: 3600,
    });
  }
  const duplicate = Boolean(data && typeof data === "object" && "duplicate" in data && data.duplicate);
  return Response.json(data, {
    status: duplicate ? 200 : 201,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function GET(request: Request) {
  const user = await session();
  if (!user) return apiError("UNAUTHENTICATED", "Vui lòng đăng nhập.", 401);
  if (!editorial(user.role)) return apiError("FORBIDDEN", "Bạn không có quyền truy cập.", 403);
  const url = new URL(request.url);
  const { data, error } = await user.db.rpc("list_content_reports", {
    payload: {
      status: url.searchParams.get("status") || "",
      reason: url.searchParams.get("reason") || "",
      content_type: url.searchParams.get("content_type") || "",
    },
  });
  if (error) return apiError("REPORT_LIST_FAILED", "Chưa tải được danh sách báo lỗi.", 503);
  const parsed = contentReportListSchema.safeParse(data);
  if (!parsed.success) return apiError("REPORT_LIST_FAILED", "Dữ liệu báo lỗi không hợp lệ.", 503);
  return Response.json(parsed.data, { headers: { "Cache-Control": "private, no-store" } });
}
