import { normalizeCode } from "../../shared/text";
import type { ParsedTable } from "../../shared/types";

export const IMPORT_LIMITS = {
  MAX_FILE_BYTES: 10 * 1024 * 1024,
  MAX_UNCOMPRESSED_BYTES: 25 * 1024 * 1024,
  MAX_SHEETS: 12,
  MAX_ROWS_PER_SHEET: 10_000,
  MAX_COLUMNS: 60,
  MAX_CELL_CHARS: 4_000,
} as const;

export class ImportParseError extends Error {
  readonly code: string;
  readonly line?: number;
  constructor(code: string, message_vi: string, line?: number) {
    super(message_vi);
    this.code = code;
    this.line = line;
    this.name = "ImportParseError";
  }
}

/** Phát hiện dấu phân cách phổ biến (`,`, `;`, `\t`) dựa trên dòng tiêu đề đầu tiên ngoài dấu ngoặc kép. */
export function detectDelimiter(sample: string, fileName: string): "," | ";" | "\t" {
  if (/\.tsv$/i.test(fileName)) return "\t";
  let inQuotes = false;
  let comma = 0;
  let semi = 0;
  let tab = 0;
  for (let i = 0; i < sample.length; i++) {
    const ch = sample[i];
    if (ch === '"') {
      if (inQuotes && sample[i + 1] === '"') {
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (!inQuotes && (ch === "\n" || ch === "\r")) {
      if (comma + semi + tab > 0) break;
      continue;
    }
    if (!inQuotes) {
      if (ch === ",") comma++;
      else if (ch === ";") semi++;
      else if (ch === "\t") tab++;
    }
  }
  if (tab > comma && tab >= semi) return "\t";
  if (semi > comma && semi > tab) return ";";
  return ",";
}

/**
 * Parser CSV/TSV chuẩn RFC-4180 hỗ trợ UTF-8 BOM, dấu phẩy/xuống dòng trong ngoặc kép,
 * thoát `""` và giữ nguyên số 0 ở đầu (`"0012"`).
 */
export function parseDelimitedText(
  text: string,
  delimiter: "," | ";" | "\t",
): { rows: { row_number: number; values: string[] }[] } {
  const input = text.replace(/^\uFEFF/, "");
  const rows: { row_number: number; values: string[] }[] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let lineNo = 1;
  let rowStartLine = 1;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        if (ch === "\n") lineNo++;
        else if (ch === "\r") {
          if (input[i + 1] === "\n") {
            field += "\n";
            i++;
            lineNo++;
            continue;
          }
          lineNo++;
        }
        field += ch;
      }
      if (field.length > IMPORT_LIMITS.MAX_CELL_CHARS) {
        throw new ImportParseError(
          "CELL_TOO_LONG",
          `Dòng ${rowStartLine}: một ô vượt quá ${IMPORT_LIMITS.MAX_CELL_CHARS} ký tự.`, rowStartLine,
        );
      }
      continue;
    }

    if (ch === '"' && field.length === 0) {
      inQuotes = true;
      continue;
    }
    if (ch === delimiter) {
      row.push(field);
      if (row.length > IMPORT_LIMITS.MAX_COLUMNS) {
        throw new ImportParseError(
          "TOO_MANY_COLUMNS",
          `Dòng ${rowStartLine}: vượt quá ${IMPORT_LIMITS.MAX_COLUMNS} cột cho phép.`, rowStartLine,
        );
      }
      field = "";
      continue;
    }
    if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && input[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((cell) => cell.trim() !== "")) {
        rows.push({ row_number: rowStartLine, values: row });
        if (rows.length > IMPORT_LIMITS.MAX_ROWS_PER_SHEET + 1) {
          throw new ImportParseError(
            "TOO_MANY_ROWS",
            `Tệp vượt quá giới hạn ${IMPORT_LIMITS.MAX_ROWS_PER_SHEET.toLocaleString("vi-VN")} dòng dữ liệu.`,
          );
        }
      }
      row = [];
      lineNo++;
      rowStartLine = lineNo;
      continue;
    }
    field += ch;
    if (field.length > IMPORT_LIMITS.MAX_CELL_CHARS) {
      throw new ImportParseError(
        "CELL_TOO_LONG",
        `Dòng ${rowStartLine}: một ô vượt quá ${IMPORT_LIMITS.MAX_CELL_CHARS} ký tự.`, rowStartLine,
      );
    }
  }

  if (inQuotes) {
    throw new ImportParseError(
      "UNCLOSED_QUOTE",
      `Dòng ${rowStartLine}: dấu ngoặc kép (") mở chưa được đóng lại.`, rowStartLine,
    );
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((cell) => cell.trim() !== "")) {
      rows.push({ row_number: rowStartLine, values: row });
    }
  }

  return { rows };
}

export function parseCsvBuffer(buffer: Uint8Array, fileName: string): ParsedTable {
  if (buffer.byteLength === 0) {
    throw new ImportParseError("EMPTY_FILE", "Tệp đang rỗng, không có dữ liệu để nhập.");
  }
  if (buffer.byteLength > IMPORT_LIMITS.MAX_FILE_BYTES) {
    throw new ImportParseError(
      "FILE_TOO_LARGE",
      "Dung lượng tệp vượt quá 10 MB. Vui lòng tách nhỏ tệp trước khi tải lên.",
    );
  }

  let decoded: string;
  try {
    decoded = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    throw new ImportParseError(
      "INVALID_ENCODING",
      "Tệp CSV/TSV phải được lưu bằng bảng mã UTF-8 (khuyến nghị UTF-8 BOM) để giữ nguyên tiếng Việt và tiếng Nhật.",
    );
  }

  const delimiter = detectDelimiter(decoded.slice(0, 4096), fileName);
  const { rows } = parseDelimitedText(decoded, delimiter);
  if (rows.length === 0) {
    throw new ImportParseError("EMPTY_TABLE", "Không tìm thấy dòng tiêu đề trong tệp.");
  }

  const rawHeaders = rows[0].values.map((h, idx) => normalizeCode(h) || `col_${idx + 1}`);
  const headerCounts = new Map<string, number>();
  const headers = rawHeaders.map((h) => {
    const seen = headerCounts.get(h) ?? 0;
    headerCounts.set(h, seen + 1);
    return seen === 0 ? h : `${h}_${seen + 1}`;
  });

  const dataRows = rows.slice(1).map((r) => {
    const cells: Record<string, string> = {};
    for (let i = 0; i < headers.length; i++) {
      cells[headers[i]] = (r.values[i] ?? "").normalize("NFKC");
    }
    return { row_number: r.row_number, cells };
  });

  return {
    format: /\.tsv$/i.test(fileName) || delimiter === "\t" ? "tsv" : "csv",
    file_name: fileName,
    sheets: [
      {
        name: "DuLieu",
        headers,
        rows: dataRows,
        total_rows: dataRows.length,
        formula_cells: 0,
      },
    ],
  };
}
