import { z } from "zod";
import { session } from "@/features/account/session";
import { accepts } from "@/features/cards/request";
import { settings } from "@/lib/supabase/client";
import { createAttemptInput } from "@/features/quiz/model";
import { generateKanaQuestions } from "@/features/quiz/kana-generator";
import { apiError } from "@/features/quiz/errors";

const createResponse = z.union([
  z.object({ attempt_id: z.uuid(), replayed: z.boolean(), total: z.int().optional() }),
  z.object({ error: z.enum(["INSUFFICIENT_QUESTIONS", "NO_QUESTIONS"]), available: z.int(), requested: z.int() }),
]);

export async function POST(request: Request) {
  const config = settings();
  if (!config || !accepts(request))
    return apiError("FORBIDDEN", "Yêu cầu không hợp lệ.", 403);
  const user = await session();
  if (!user) return apiError("UNAUTHENTICATED", "Vui lòng đăng nhập để tạo bài luyện.", 401);
  const parsed = createAttemptInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return apiError("INVALID_INPUT", "Thiết lập bài luyện chưa hợp lệ. Hãy kiểm tra bộ lọc.", 422);

  const input = parsed.data;
  if (input.mode === "kana") {
    const generated = generateKanaQuestions({
      script: input.script,
      rows: input.rows,
      direction: input.direction,
      count: input.count,
      allowFewer: input.allow_fewer,
    });
    if (!generated.ok) {
      const status = generated.reason === "INSUFFICIENT_QUESTIONS" ? 409 : 422;
      return apiError(generated.reason, generated.message_vi, status, {
        available: generated.available,
        requested: generated.requested,
      });
    }
    const { data, error } = await user.db.rpc("create_quiz_attempt", {
      payload: {
        mode: "kana",
        issuer: config.issuer,
        script: input.script,
        direction: input.direction,
        rows: input.rows,
        count: input.count,
        request_id: input.request_id,
        items: generated.items,
      },
    });
    const out = createResponse.safeParse(data);
    if (error || !out.success || !("attempt_id" in out.data))
      return apiError("CREATE_FAILED", "Chưa tạo được lượt luyện bảng chữ. Hãy thử lại.", 503);
    return Response.json(out.data, {
      status: out.data.replayed ? 200 : 201,
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  const { data, error } = await user.db.rpc("create_quiz_attempt", { payload: input });
  if (error) {
    if (error.code === "42501") return apiError("FORBIDDEN", "Bạn không có quyền tạo lượt này.", 403);
    if (error.code === "22023") return apiError("INVALID_INPUT", "Tham số bài luyện chưa hợp lệ.", 422);
    return apiError("CREATE_FAILED", "Chưa tạo được bài luyện. Hãy thử lại.", 503);
  }
  const out = createResponse.safeParse(data);
  if (!out.success) return apiError("CREATE_FAILED", "Phản hồi tạo bài luyện chưa hợp lệ.", 503);
  if ("error" in out.data) {
    const { error: errCode, available, requested } = out.data;
    if (errCode === "NO_QUESTIONS") {
      return apiError(
        "NO_QUESTIONS",
        "Chưa có câu hỏi đã duyệt phù hợp với bộ lọc hiện tại.",
        422,
        { available, requested },
      );
    }
    return apiError(
      "INSUFFICIENT_QUESTIONS",
      `Chỉ có ${available} câu phù hợp (bạn chọn ${requested} câu). Bạn có thể làm ${available} câu hoặc đổi bộ lọc.`,
      409,
      { available, requested },
    );
  }
  return Response.json(out.data, {
    status: out.data.replayed ? 200 : 201,
    headers: { "Cache-Control": "private, no-store" },
  });
}
