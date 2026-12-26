import { z } from "zod";
import { session } from "@/features/account/session";
import { editorial } from "@/features/account/model";
import { accepts } from "@/features/cards/request";
import type { Json } from "@/lib/supabase/database";

const headers = { "Cache-Control": "private, no-store" };

const workflowSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("mark_reviewed"),
    ids: z.array(z.uuid()).min(1).max(500),
    reason: z.string().trim().max(1000).optional(),
  }),
  z.object({
    action: z.literal("approve_rights"),
    ids: z.array(z.uuid()).min(1).max(500),
    reason: z.string().trim().min(5, "Cần ghi rõ căn cứ quyền sử dụng (tối thiểu 5 ký tự).").max(1000),
  }),
  z.object({
    action: z.literal("reset_draft"),
    ids: z.array(z.uuid()).min(1).max(500),
    reason: z.string().trim().max(1000).optional(),
  }),
  z.object({
    action: z.literal("publish"),
    ids: z.array(z.uuid()).min(1).max(500),
    reason: z.string().trim().max(1000).optional(),
  }),
  z.object({
    action: z.literal("unpublish"),
    ids: z.array(z.uuid()).min(1).max(500),
    reason: z.string().trim().min(3, "Cần nhập lý do ẩn/thu hồi (tối thiểu 3 ký tự).").max(1000),
  }),
]);

export async function POST(request: Request) {
  if (!accepts(request)) return new Response(null, { status: 403, headers });
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers });

  const body = await request.json().catch(() => null);
  const parsed = workflowSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "INVALID_WORKFLOW_REQUEST",
        message_vi: parsed.error.issues[0]?.message || "Yêu cầu duyệt hoặc xuất bản chưa hợp lệ.",
      },
      { status: 400, headers },
    );
  }

  const input = parsed.data;
  if ((input.action === "publish" || input.action === "unpublish") && user.role !== "admin") {
    return Response.json(
      {
        code: "ADMIN_REQUIRED",
        message_vi: "Chỉ quản trị viên mới có quyền xuất bản hoặc thu hồi học liệu dùng chung.",
      },
      { status: 403, headers },
    );
  }

  const rpcName =
    input.action === "publish"
      ? "publish_content_items"
      : input.action === "unpublish"
        ? "unpublish_content_items"
        : "review_content_items";

  const { data, error } = await user.db.rpc(rpcName, {
    payload: input as unknown as Json,
  });

  if (error) {
    const forbidden = error.code === "42501";
    return Response.json(
      {
        code: forbidden ? "FORBIDDEN" : "WORKFLOW_FAILED",
        message_vi: forbidden
          ? "Bạn không có quyền thực hiện thao tác này."
          : "Không thể cập nhật trạng thái học liệu. Vui lòng thử lại.",
      },
      { status: forbidden ? 403 : 400, headers },
    );
  }

  return Response.json(data, { headers });
}
