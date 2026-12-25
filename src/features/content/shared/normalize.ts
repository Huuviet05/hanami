import { createHash } from "node:crypto";

export {
  buildSearchText,
  isMarkedExampleRow,
  normalizeCode,
  normalizeJa,
  sanitizeSpreadsheetCell,
  splitMultiValue,
  stripVietnameseDiacritics,
  unsanitizeSpreadsheetCell,
} from "./text";

/**
 * Tính SHA-256 chuẩn hóa (server-only) để nhận diện trùng nội dung chính xác
 * (không gộp từ khác cách đọc như 生 hoặc khác nghĩa như 橋・箸).
 */
export function computeContentHash(parts: (string | null | undefined)[]): string {
  const canonical = parts
    .map((p) => (p ?? "").normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase())
    .join("|");
  return createHash("sha256").update(canonical, "utf8").digest("hex");
}
