import { session } from "@/features/account/session";
import { skillAnalyticsSchema } from "@/features/analytics/model";
import { apiError } from "@/features/quiz/errors";
import { recordOpsEvent } from "@/features/monitoring/logger";

export async function GET(request: Request) {
  const user = await session();
  if (!user) return apiError("UNAUTHENTICATED", "Vui lòng đăng nhập.", 401);
  const url = new URL(request.url);
  const daysRaw = url.searchParams.get("days");
  const payload = {
    days: daysRaw && /^\d+$/.test(daysRaw) ? Number(daysRaw) : null,
    skill: url.searchParams.get("skill") || null,
    topic: url.searchParams.get("topic") || null,
    mode: url.searchParams.get("mode") || null,
    include_retry: url.searchParams.get("include_retry") === "1",
    include_hinted: url.searchParams.get("include_hinted") === "1",
  };
  const { data, error } = await user.db.rpc("skill_analytics", { payload });
  if (error) {
    const incident = await recordOpsEvent("quiz", "skill_analytics", {
      ok: false,
      httpStatus: 503,
      errorCode: error.code || "DB_ERROR",
    });
    return apiError("ANALYTICS_FAILED", "Chưa tải được thống kê.", 503, incident ? { incident_code: incident } : {});
  }
  const parsed = skillAnalyticsSchema.safeParse(data);
  if (!parsed.success) {
    return apiError("ANALYTICS_EMPTY", "Chưa có dữ liệu thống kê.", 404);
  }
  return Response.json(parsed.data, { headers: { "Cache-Control": "private, no-store" } });
}
