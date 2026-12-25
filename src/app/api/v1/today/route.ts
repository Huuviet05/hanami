import { session } from "@/features/account/session";
import { todayDashboardSchema } from "@/features/dashboard/today-model";
import { apiError } from "@/features/quiz/errors";
import { recordOpsEvent } from "@/features/monitoring/logger";

export async function GET() {
  const user = await session();
  if (!user) return apiError("UNAUTHENTICATED", "Vui lòng đăng nhập.", 401);
  const { data, error } = await user.db.rpc("today_dashboard");
  if (error) {
    const incident = await recordOpsEvent("content", "today_dashboard", {
      ok: false,
      httpStatus: 503,
      errorCode: error.code || "DB_ERROR",
    });
    return apiError("TODAY_FAILED", "Chưa tải được dữ liệu Hôm nay.", 503, incident ? { incident_code: incident } : {});
  }
  const parsed = todayDashboardSchema.safeParse(data);
  if (!parsed.success) {
    return apiError("PROFILE_MISSING", "Vui lòng chọn mục tiêu học tập trước.", 404);
  }
  return Response.json(parsed.data, { headers: { "Cache-Control": "private, no-store" } });
}
