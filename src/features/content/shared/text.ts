/**
 * Tiện ích chuẩn hóa văn bản tiếng Nhật/Việt an toàn cho cả trình duyệt và máy chủ.
 * Không import module Node.js để dùng được trực tiếp trong Client Component.
 */

/** Chuẩn hóa tiếng Nhật: NFKC + Katakana -> Hiragana + lowercase + gom khoảng trắng. */
export function normalizeJa(value: string): string {
  return value
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96));
}

/** Chuẩn hóa tiếng Việt không dấu (gồm đ/Đ -> d) để tìm "nuoc" ra "nước". */
export function stripVietnameseDiacritics(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Tạo chuỗi tìm kiếm hợp nhất gồm dạng gốc, Hiragana và tiếng Việt không dấu. */
export function buildSearchText(parts: (string | null | undefined)[]): string {
  const tokens = new Set<string>();
  for (const raw of parts) {
    if (!raw) continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    tokens.add(trimmed.normalize("NFKC").toLowerCase());
    tokens.add(normalizeJa(trimmed));
    tokens.add(stripVietnameseDiacritics(trimmed));
  }
  return [...tokens].join(" ").slice(0, 7900);
}

/** Ngăn Excel/CSV formula injection (CWE-1236) khi xuất dữ liệu ra bảng tính. */
export function sanitizeSpreadsheetCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (!str) return "";
  if (/^[=+\-@\t\r]/.test(str)) return `'${str}`;
  return str;
}

/** Loại bỏ dấu nháy đơn do sanitize thêm vào khi đọc ngược ô đã xuất. */
export function unsanitizeSpreadsheetCell(value: string): string {
  if (/^'[=+\-@\t\r]/.test(value)) return value.slice(1);
  return value;
}

/** Kiểm tra chuỗi có phải dòng ví dụ mẫu được đánh dấu trong template không. */
export function isMarkedExampleRow(row: Record<string, string>): boolean {
  const values = Object.values(row);
  if (values.some((v) => /^\s*\[?(MAU|MẪU|EXAMPLE)\]?/i.test(v))) return true;
  const key = (
    row.code ??
    row.sense_id ??
    row.word_code ??
    row.kanji_code ??
    row.grammar_code ??
    row.question_code ??
    row.dialogue_code ??
    ""
  ).trim();
  if (/^(EXAMPLE|MAU)[-_]/i.test(key)) return true;
  const flag = (row._is_example ?? row.is_example ?? "").trim().toLowerCase();
  return flag === "true" || flag === "1" || flag === "yes" || flag === "có" || flag === "co";
}

/** Tách chuỗi nhiều giá trị phân cách bởi `|` hoặc xuống dòng. */
export function splitMultiValue(raw: string | undefined | null): string[] {
  if (!raw) return [];
  return raw
    .split(/[|\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Chuẩn hóa mã ổn định giữ nguyên số 0 ở đầu. */
export function normalizeCode(raw: string | undefined | null): string {
  return (raw ?? "").normalize("NFKC").trim();
}
