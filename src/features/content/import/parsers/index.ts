import type { ImportEntityType, ParsedTable } from "../../shared/types";
import { ImportParseError, parseCsvBuffer } from "./csv";
import { parseXlsxBuffer } from "./excel";
import { parseJsonBuffer } from "./json";

export { IMPORT_LIMITS, ImportParseError } from "./csv";

export async function parseImportFile(
  buffer: Uint8Array,
  fileName: string,
  entityType: ImportEntityType,
): Promise<ParsedTable> {
  const cleanName = fileName.trim() || "upload";
  const ext = cleanName.split(".").pop()?.toLowerCase() ?? "";

  if (ext === "xlsm" || ext === "xlsb") {
    throw new ImportParseError(
      "MACRO_FORMAT_BLOCKED",
      "Không hỗ trợ tệp chứa macro (.xlsm/.xlsb). Vui lòng lưu lại thành .xlsx thuần.",
    );
  }
  if (ext === "xls") {
    throw new ImportParseError(
      "LEGACY_XLS",
      "Không hỗ trợ định dạng Excel cũ (.xls). Vui lòng mở bằng Excel và lưu sang .xlsx hoặc .csv (UTF-8).",
    );
  }
  if (ext === "xlsx") {
    return parseXlsxBuffer(buffer, cleanName, entityType);
  }
  if (ext === "csv" || ext === "tsv") {
    if (entityType === "lesson") throw new ImportParseError("LESSON_FORMAT", "Gói bài học cần Excel nhiều sheet hoặc JSON.");
    return parseCsvBuffer(buffer, cleanName);
  }
  if (ext === "json") {
    return parseJsonBuffer(buffer, cleanName, entityType);
  }
  throw new ImportParseError(
    "UNSUPPORTED_FORMAT",
    "Định dạng chưa được hỗ trợ. Vui lòng dùng .xlsx, .csv, .tsv hoặc .json.",
  );
}
