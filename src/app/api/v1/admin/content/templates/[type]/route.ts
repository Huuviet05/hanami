import { session } from "@/features/account/session";
import { editorial } from "@/features/account/model";
import { ENTITY_TYPES, type ImportEntityType } from "@/features/content/shared/types";
import { generateTemplateBuffer } from "@/features/content/templates/generate";

const headersBase = { "Cache-Control": "private, no-store" };

export async function GET(
  request: Request,
  context: { params: Promise<{ type: string }> },
) {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers: headersBase });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers: headersBase });

  const { type } = await context.params;
  if (!(ENTITY_TYPES as readonly string[]).includes(type)) {
    return Response.json({ code: "INVALID_TYPE", message_vi: "Loại học liệu không hợp lệ." }, { status: 400, headers: headersBase });
  }
  const url = new URL(request.url);
  const rawFormat = (url.searchParams.get("format") ?? "xlsx").toLowerCase();
  const format = rawFormat === "csv" || rawFormat === "json" ? rawFormat : "xlsx";

  if (type === "lesson" && format === "csv") {
    return Response.json({ code: "LESSON_FORMAT", message_vi: "Gói bài học cần Excel nhiều sheet hoặc JSON." },
      { status: 400, headers: headersBase });
  }
  const { buffer, fileName, contentType } = await generateTemplateBuffer(type as ImportEntityType, format);
  return new Response(new Uint8Array(buffer), {
    status: 200,
    headers: {
      ...headersBase,
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${fileName}"`,
    },
  });
}
