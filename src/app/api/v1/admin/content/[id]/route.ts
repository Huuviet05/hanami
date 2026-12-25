import { z } from "zod";
import { session } from "@/features/account/session";
import { editorial } from "@/features/account/model";
import {
  buildContentItemPayload,
  upsertContentItemInputSchema,
} from "@/features/content/library/repository";
import type { Json } from "@/lib/supabase/database";

const headers = { "Cache-Control": "private, no-store" };

const archiveBodySchema = z.object({
  action: z.enum(["archive", "restore"]).default("archive"),
  reason: z.string().trim().max(500).optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers });
  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) {
    return Response.json({ code: "INVALID_ID", message_vi: "Mã bản ghi không hợp lệ." }, { status: 400, headers });
  }
  const { data, error } = await user.db.rpc("get_content_item", { p_id: id });
  if (error) {
    return Response.json({ code: "DETAIL_FAILED", message_vi: "Chưa tải được chi tiết học liệu." }, { status: 503, headers });
  }
  if (!data) {
    return Response.json({ code: "NOT_FOUND", message_vi: "Không tìm thấy mục học liệu." }, { status: 404, headers });
  }
  return Response.json(data, { headers });
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers });
  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) {
    return Response.json({ code: "INVALID_ID", message_vi: "Mã bản ghi không hợp lệ." }, { status: 400, headers });
  }
  const body = await request.json().catch(() => null);
  const parsed = upsertContentItemInputSchema.safeParse({ ...body, id });
  if (!parsed.success || !parsed.data.expected_version) {
    const first = !parsed.success ? parsed.error.issues[0]?.message : "Thiếu phiên bản chỉnh sửa (expected_version).";
    return Response.json({ code: "INVALID_CONTENT", message_vi: first || "Dữ liệu cập nhật chưa hợp lệ." }, { status: 400, headers });
  }
  const payload = buildContentItemPayload(parsed.data);
  const { data, error } = await user.db.rpc("upsert_content_item", {
    payload: payload as unknown as Json,
  });
  if (error) {
    const immutable = error.message.includes("PUBLISHED_IMMUTABLE");
    return Response.json(
      {
        code: immutable ? "PUBLISHED_IMMUTABLE" : "CONTENT_UPDATE_FAILED",
        message_vi: immutable
          ? "Không thể sửa trực tiếp học liệu đã xuất bản. Hãy tạo bản mới hoặc quy trình đính chính."
          : "Không thể lưu cập nhật học liệu.",
      },
      { status: immutable ? 409 : 400, headers },
    );
  }
  const result = data as { conflict?: boolean };
  return Response.json(data, { status: result?.conflict ? 409 : 200, headers });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers });
  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) {
    return Response.json({ code: "INVALID_ID", message_vi: "Mã bản ghi không hợp lệ." }, { status: 400, headers });
  }
  const body = await request.json().catch(() => ({}));
  const parsed = archiveBodySchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ code: "INVALID_ACTION", message_vi: "Thao tác không hợp lệ." }, { status: 400, headers });
  }
  const { data, error } = await user.db.rpc("archive_content_items", {
    payload: { ids: [id], action: parsed.data.action, reason: parsed.data.reason } as unknown as Json,
  });
  if (error) {
    return Response.json({ code: "ARCHIVE_FAILED", message_vi: "Không thể thay đổi trạng thái mục này." }, { status: 400, headers });
  }
  return Response.json(data, { headers });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers });
  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) {
    return Response.json({ code: "INVALID_ID", message_vi: "Mã bản ghi không hợp lệ." }, { status: 400, headers });
  }
  const body = await request.json().catch(() => ({}));
  const reason = typeof body?.reason === "string" ? body.reason.trim().slice(0, 500) : undefined;
  const { data, error } = await user.db.rpc("archive_content_items", {
    payload: { ids: [id], action: "archive", reason } as unknown as Json,
  });
  if (error) {
    return Response.json({ code: "ARCHIVE_FAILED", message_vi: "Không thể lưu trữ mục này." }, { status: 400, headers });
  }
  return Response.json(data, { headers });
}
