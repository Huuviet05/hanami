import { session } from "@/features/account/session";
import { editorial } from "@/features/account/model";

const headers = { "Cache-Control": "private, no-store" };

export async function PUT() {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers });

  return Response.json({
    code: "ATOMIC_SAVE_REQUIRED",
    message_vi: "Hãy tải lại trình soạn thảo để lưu bài và liên kết cùng lúc.",
  }, { status: 409, headers });
}
