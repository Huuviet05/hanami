import { z } from "zod";
import { session } from "@/features/account/session";
import { getQuizAttempt } from "@/features/quiz/repository";
import { apiError } from "@/features/quiz/errors";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await session();
  if (!user) return apiError("UNAUTHENTICATED", "Vui lòng đăng nhập để xem lượt làm.", 401);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success)
    return apiError("NOT_FOUND", "Không tìm thấy lượt làm bài.", 404);
  const attempt = await getQuizAttempt(user, id);
  if (attempt.error) return apiError("LOAD_FAILED", "Chưa tải được lượt làm bài.", 503);
  if (!attempt.data) return apiError("NOT_FOUND", "Không tìm thấy lượt làm bài.", 404);
  return Response.json(attempt.data, { headers: { "Cache-Control": "private, no-store" } });
}
