import { z } from "zod";
import { session } from "@/features/account/session";
import { mistakeStatus, quizMode } from "@/features/quiz/model";
import { getMistakes } from "@/features/quiz/repository";
import { apiError } from "@/features/quiz/errors";

export async function GET(request: Request) {
  const user = await session();
  if (!user) return apiError("UNAUTHENTICATED", "Vui lòng đăng nhập để xem sổ lỗi.", 401);
  const raw = Object.fromEntries(new URL(request.url).searchParams);
  const clean = Object.fromEntries(Object.entries(raw).filter(([, value]) => value !== ""));
  const parsed = z
    .object({
      status: mistakeStatus.optional(),
      skill: z.string().trim().min(1).max(80).optional(),
      source_mode: quizMode.optional(),
      limit: z.coerce.number().int().min(1).max(100).default(30),
      offset: z.coerce.number().int().min(0).default(0),
    })
    .safeParse(clean);
  if (!parsed.success)
    return apiError("INVALID_FILTERS", "Bộ lọc sổ lỗi chưa hợp lệ.", 422);
  const data = await getMistakes(user, parsed.data);
  if (!data) return apiError("MISTAKES_UNAVAILABLE", "Chưa tải được sổ lỗi. Hãy thử lại.", 503);
  return Response.json(data, { headers: { "Cache-Control": "private, no-store" } });
}
