import { parseJson } from "../../parse-json";
import { normalizeCode } from "../../shared/text";
import type { ImportEntityType, ParsedTable } from "../../shared/types";
import { IMPORT_LIMITS, ImportParseError } from "./csv";

function stringifyCell(val: unknown): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "string") return val.normalize("NFKC");
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  if (Array.isArray(val)) return val.map((x) => String(x ?? "").trim()).filter(Boolean).join(" | ");
  return JSON.stringify(val);
}

/**
 * Tái sử dụng `parseJson` (từ chối khóa trùng, comment, dấu phẩy thừa).
 * Hỗ trợ: mảng đối tượng, `{ items: [...] }`, hoặc gói bài học `LessonFile | LessonFile[]`.
 */
export function parseJsonBuffer(
  buffer: Uint8Array,
  fileName: string,
  entityType: ImportEntityType,
): ParsedTable {
  if (buffer.byteLength === 0) {
    throw new ImportParseError("EMPTY_FILE", "Tệp JSON đang rỗng.");
  }
  if (buffer.byteLength > IMPORT_LIMITS.MAX_FILE_BYTES) {
    throw new ImportParseError("FILE_TOO_LARGE", "Dung lượng tệp JSON vượt quá 10 MB.");
  }
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(buffer).replace(/^\uFEFF/, "");
  } catch {
    throw new ImportParseError("INVALID_ENCODING", "Tệp JSON phải dùng bảng mã UTF-8.");
  }

  const parsed = parseJson(text);
  if ("error" in parsed) {
    throw new ImportParseError("INVALID_JSON", parsed.error);
  }

  const root = parsed.data;
  if (entityType === "lesson") {
    const items = Array.isArray(root)
      ? root
      : root && typeof root === "object" && "lessons" in root && Array.isArray((root as { lessons: unknown }).lessons)
        ? (root as { lessons: unknown[] }).lessons
        : [root];
    return {
      format: "json",
      file_name: fileName,
      sheets: [
        {
          name: "BaiHoc",
          headers: ["id", "title_vi", "level", "revision"],
          rows: items.map((item, i) => {
            const obj = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
            return {
              row_number: i + 1,
              cells: {
                id: stringifyCell(obj.id),
                title_vi: stringifyCell(obj.title_vi),
                level: stringifyCell(obj.level),
                revision: stringifyCell(obj.revision),
              },
            };
          }),
          total_rows: items.length,
          formula_cells: 0,
        },
      ],
      lesson_packages: items,
    };
  }

  const records = Array.isArray(root)
    ? root
    : root && typeof root === "object" && "items" in root && Array.isArray((root as { items: unknown }).items)
      ? (root as { items: unknown[] }).items
      : root && typeof root === "object"
        ? [root]
        : null;

  if (!records || records.length === 0) {
    throw new ImportParseError("EMPTY_JSON", "Tệp JSON không chứa mảng dữ liệu hợp lệ.");
  }
  if (records.length > IMPORT_LIMITS.MAX_ROWS_PER_SHEET) {
    throw new ImportParseError(
      "TOO_MANY_ROWS",
      `Tệp JSON vượt quá ${IMPORT_LIMITS.MAX_ROWS_PER_SHEET.toLocaleString("vi-VN")} bản ghi.`,
    );
  }

  const headerSet = new Set<string>();
  for (const rec of records) {
    if (!rec || typeof rec !== "object" || Array.isArray(rec)) {
      throw new ImportParseError("INVALID_JSON_ITEM", "Mỗi phần tử trong mảng JSON phải là một đối tượng.");
    }
    for (const key of Object.keys(rec)) {
      headerSet.add(normalizeCode(key));
      if (headerSet.size > IMPORT_LIMITS.MAX_COLUMNS) {
        throw new ImportParseError(
          "TOO_MANY_COLUMNS",
          `Tệp JSON có quá nhiều trường (vượt ${IMPORT_LIMITS.MAX_COLUMNS} cột).`,
        );
      }
    }
  }
  const headers = [...headerSet];
  const rows = records.map((rec, i) => {
    const obj = rec as Record<string, unknown>;
    const cells: Record<string, string> = {};
    for (const h of headers) {
      cells[h] = entityType === "vocabulary" && h === "placements" && Array.isArray(obj[h])
        ? JSON.stringify(obj[h])
        : stringifyCell(obj[h]);
    }
    return { row_number: i + 1, cells };
  });

  return {
    format: "json",
    file_name: fileName,
    sheets: [
      {
        name: "DuLieu",
        headers,
        rows,
        total_rows: rows.length,
        formula_cells: 0,
      },
    ],
  };
}
