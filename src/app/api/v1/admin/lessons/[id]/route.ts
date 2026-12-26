import { z } from "zod";
import { session } from "@/features/account/session";
import { editorial } from "@/features/account/model";
import { parsePackage } from "@/features/content/schema";
import type { Json } from "@/lib/supabase/database";

const pickedSchema = z.array(z.object({ item_id: z.uuid(), version: z.number().int().positive() })).max(500);

const headers = { "Cache-Control": "private, no-store" };

const updatePayload = z.object({
  expected_edit_version: z.number().int().positive(),
  body: z.unknown(),
  picked_items: pickedSchema.default([]),
});

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers });
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return new Response(null, { status: 404, headers });
  const [record, check] = await Promise.all([
    user.db
      .from("lesson_revisions")
      .select("id,lesson_id,revision,body,edit_version,updated_at,published_at,withdrawn_at,withdrawal_mode")
      .eq("id", id)
      .maybeSingle(),
    user.db.rpc("review_issues", { draft_id: id }),
  ]);
  if (record.error) {
    return Response.json(
      { code: "CMS_READ_FAILED", message_vi: "Chưa tải được bản nháp." },
      { status: 503, headers },
    );
  }
  if (!record.data) return new Response(null, { status: 404, headers });
  return Response.json(
    { ...record.data, issues: check.data ?? [] },
    { headers },
  );
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers });
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return new Response(null, { status: 404, headers });

  const raw = updatePayload.safeParse(await request.json().catch(() => null));
  if (!raw.success) {
    return Response.json(
      { code: "INVALID_REQUEST", message_vi: "Thiếu phiên bản chỉnh sửa hoặc nội dung bài học." },
      { status: 400, headers },
    );
  }
  const pkg = parsePackage(raw.data.body);
  if ("error" in pkg || pkg.lessons.length !== 1) {
    return Response.json(
      { code: "INVALID_PACKAGE", message_vi: "error" in pkg ? pkg.error : "Dữ liệu bài học không hợp lệ." },
      { status: 400, headers },
    );
  }

  const { data, error } = await user.db.rpc("update_lesson_draft", {
    draft_id: id,
    expected_edit_version: raw.data.expected_edit_version,
    doc: { ...pkg.lessons[0], _picked_items: raw.data.picked_items } as unknown as Json,
  });
  if (error) {
    if (error.message.includes("LINK_CONFLICT")) {
      return Response.json({ code: "LINK_CONFLICT", message_vi: "Học liệu vừa thay đổi hoặc đã lưu trữ. Chọn lại mục từ kho trước khi lưu." }, { status: 409, headers });
    }
    const immutable =
      error.message.includes("PUBLISHED_IMMUTABLE") || error.message.includes("WITHDRAWN_IMMUTABLE");
    const badId = error.message.includes("INVALID_IDENTITY");
    return Response.json(
      {
        code: immutable ? "IMMUTABLE_REVISION" : badId ? "INVALID_IDENTITY" : "CMS_UPDATE_FAILED",
        message_vi: immutable
          ? "Phiên bản đã xuất bản hoặc đã thu hồi không được sửa trực tiếp. Hãy tạo bản đính chính mới."
          : badId
            ? "Không được đổi mã bài học, số revision hoặc trạng thái draft khi đang cập nhật."
            : "Chưa lưu được bản nháp. Kiểm tra dữ liệu và thử lại.",
      },
      { status: immutable ? 403 : 400, headers },
    );
  }
  if (data && typeof data === "object" && "conflict" in data && data.conflict === true) {
    return Response.json(
      {
        conflict: true,
        code: "EDIT_CONFLICT",
        current_edit_version: (data as { current_edit_version?: number }).current_edit_version,
        updated_at: (data as { updated_at?: string }).updated_at,
        message_vi:
          "Bản nháp này đã được cập nhật ở phiên hoặc tab khác. Tải phiên bản mới nhất trước khi lưu tiếp để tránh ghi đè.",
      },
      { status: 409, headers },
    );
  }
  return Response.json(data, { headers });
}
