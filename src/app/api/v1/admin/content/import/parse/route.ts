import { session } from "@/features/account/session";
import { editorial } from "@/features/account/model";
import { ENTITY_TYPES, type ImportEntityType } from "@/features/content/shared/types";
import { IMPORT_LIMITS, ImportParseError, parseImportFile } from "@/features/content/import/parsers";
import { suggestColumnMapping } from "@/features/content/import/mapping/aliases";

const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: Request) {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers });

  const form = await request.formData().catch(() => null);
  if (!form) {
    return Response.json({ code: "INVALID_FORM", message_vi: "Không đọc được biểu mẫu tải tệp." }, { status: 400, headers });
  }

  const rawType = String(form.get("entity_type") ?? "");
  if (!(ENTITY_TYPES as readonly string[]).includes(rawType)) {
    return Response.json({ code: "INVALID_TYPE", message_vi: "Loại học liệu không hợp lệ." }, { status: 400, headers });
  }
  const entityType = rawType as ImportEntityType;
  const file = form.get("file");
  if (!(file instanceof File)) {
    return Response.json({ code: "MISSING_FILE", message_vi: "Vui lòng chọn tệp dữ liệu." }, { status: 400, headers });
  }
  if (file.size > IMPORT_LIMITS.MAX_FILE_BYTES) {
    return Response.json(
      { code: "FILE_TOO_LARGE", message_vi: "Dung lượng tệp vượt quá 10 MB." },
      { status: 413, headers },
    );
  }

  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const table = await parseImportFile(bytes, file.name, entityType);
    const dataSheet =
      table.sheets.find((s) => s.name.toLowerCase() !== "huongdan" && s.headers.length > 0) ?? table.sheets[0];
    const suggestions = dataSheet ? suggestColumnMapping(dataSheet.headers, entityType) : [];
    const presetsRes = await user.db.rpc("list_mapping_presets", { p_entity_type: entityType });

    return Response.json(
      {
        table,
        default_sheet: dataSheet?.name ?? "",
        suggestions,
        presets: Array.isArray(presetsRes.data) ? presetsRes.data : [],
      },
      { headers },
    );
  } catch (err) {
    if (err instanceof ImportParseError) {
      return Response.json({ code: err.code, message_vi: err.message }, { status: 400, headers });
    }
    return Response.json(
      { code: "PARSE_FAILED", message_vi: "Không thể đọc tệp dữ liệu. Kiểm tra định dạng UTF-8 / .xlsx." },
      { status: 400, headers },
    );
  }
}
