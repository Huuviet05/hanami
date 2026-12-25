import { session } from "@/features/account/session";
import { bankCountInput, bankCountResult } from "@/features/quiz/model";
import { apiError } from "@/features/quiz/errors";

export async function GET(request: Request) {
  const user = await session();
  if (!user) return apiError("UNAUTHENTICATED", "Vui lòng đăng nhập để tiếp tục.", 401);
  const raw = Object.fromEntries(new URL(request.url).searchParams);
  const clean = Object.fromEntries(Object.entries(raw).filter(([, value]) => value !== ""));
  const parsed = bankCountInput.safeParse(clean);
  if (!parsed.success)
    return apiError("INVALID_FILTERS", "Bộ lọc chưa hợp lệ. Kiểm tra cấp độ, chủ đề và nhóm câu.", 422);
  const { data, error } = await user.db.rpc("question_bank_count", { payload: parsed.data });
  const result = bankCountResult.safeParse(data);
  if (error || !result.success)
    return apiError("BANK_UNAVAILABLE", "Chưa tải được số lượng câu hỏi. Hãy thử lại.", 503);
  return Response.json(result.data, { headers: { "Cache-Control": "private, no-store" } });
}
