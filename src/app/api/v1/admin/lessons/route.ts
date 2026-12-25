import { z } from "zod";
import { session } from "@/features/account/session";
import { editorial } from "@/features/account/model";
import { parsePackage } from "@/features/content/schema";
import { cmsRevisionSummarySchema } from "@/features/content/cms-types";
import type { Json } from "@/lib/supabase/database";

const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers });
  const { data, error } = await user.db.rpc("list_cms_revisions");
  const parsed = z.array(cmsRevisionSummarySchema).safeParse(data);
  if (error || !parsed.success) {
    return Response.json(
      { code: "CMS_LIST_FAILED", message_vi: "Chưa tải được danh sách học liệu." },
      { status: 503, headers },
    );
  }
  return Response.json({ items: parsed.data }, { headers });
}

export async function POST(request: Request) {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers });
  const body = await request.json().catch(() => null);
  const pkg = parsePackage(body);
  if ("error" in pkg || pkg.lessons.length !== 1) {
    return Response.json(
      { code: "INVALID_PACKAGE", message_vi: "error" in pkg ? pkg.error : "Chỉ tạo từng bài học một lần." },
      { status: 400, headers },
    );
  }
  const { data, error } = await user.db.rpc("create_lesson_draft", {
    doc: pkg.lessons[0] as unknown as Json,
  });
  if (error) {
    const dup = error.message.match(/DUPLICATE_LESSON \d+ ([\w-]+)/);
    return Response.json(
      {
        code: dup ? "DUPLICATE_LESSON" : "CMS_CREATE_FAILED",
        message_vi: dup
          ? `Bài ${dup[1]} phiên bản này đã tồn tại. Tăng số revision hoặc mở bản hiện có để chỉnh sửa.`
          : "Không thể tạo bản nháp mới. Kiểm tra lại dữ liệu bài học.",
      },
      { status: dup ? 409 : 400, headers },
    );
  }
  return Response.json(data, { status: 201, headers });
}
