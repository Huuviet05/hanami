import type { DuplicateKind, DuplicateMatch, ValidatedImportRow } from "../../shared/types";

export type DbDuplicateEntry = {
  row_number: number;
  match_kind: DuplicateKind;
  match_source?: "library" | "lesson";
  lesson_id?: string | null;
  existing: {
    id: string;
    code: string;
    primary_text: string;
    reading_text: string | null;
    meaning_vi: string;
    level: string;
    status: string;
    version: number;
    lesson_id?: string | null;
  };
};

function labelForKind(
  kind: DuplicateKind,
  scope: "file" | "database",
  ref: string,
  matchSource?: "library" | "lesson",
  lessonId?: string | null,
): string {
  const where =
    scope === "file"
      ? `trong tệp (${ref})`
      : matchSource === "lesson"
        ? `trong bài học đã xuất bản ${lessonId ? lessonId + " " : ""}(${ref})`
        : `trong Kho học liệu (${ref})`;
  switch (kind) {
    case "exact_code":
      return `Trùng mã ổn định ${where}.`;
    case "exact_content":
      return `Trùng hoàn toàn nội dung ${where}.`;
    case "same_surface_reading_diff_meaning":
      return `Cùng chữ viết và cách đọc nhưng khác nghĩa — cần duyệt lại ${where}.`;
    case "same_surface_diff_reading":
      return `Cùng mặt chữ nhưng khác cách đọc (không tự gộp, ví dụ 開く あく/ひらく hoặc 生) ${where}.`;
    case "same_reading_diff_meaning":
      return `Đồng âm nhưng khác nghĩa (không tự gộp, ví dụ 橋/箸) ${where}.`;
    case "partial":
      return `Trùng một phần nội dung ${where}.`;
    default:
      return "";
  }
}

/**
 * Phát hiện trùng trong cùng tệp và gắn nhãn rõ ràng:
 * - Không bao giờ tự gộp từ đồng âm (橋 vs 箸) hay cùng mặt chữ khác cách đọc (生).
 * - Từ đồng âm/đồng hình khác mã được đánh dấu cảnh báo (giữ `warning` để có thể nhập cả hai).
 */
export function classifyInFileDuplicates(rows: ValidatedImportRow[]): ValidatedImportRow[] {
  const byCode = new Map<string, number>();
  const byHash = new Map<string, number>();
  const bySurface = new Map<string, { row: number; reading: string }>();
  const byReading = new Map<string, { row: number; meaning: string }>();

  return rows.map((r) => {
    if (!r.normalized || r.status === "error" || r.status === "skipped") return r;
    const n = r.normalized;
    let match: DuplicateMatch | null = null;

    if (byCode.has(n.code)) {
      const prevRow = byCode.get(n.code)!;
      match = {
        scope: "file",
        kind: "exact_code",
        matched_row: prevRow,
        message_vi: labelForKind("exact_code", "file", `dòng ${prevRow}`),
      };
    } else if (byHash.has(n.content_hash)) {
      const prevRow = byHash.get(n.content_hash)!;
      match = {
        scope: "file",
        kind: "exact_content",
        matched_row: prevRow,
        message_vi: labelForKind("exact_content", "file", `dòng ${prevRow}`),
      };
    } else {
      const surf = bySurface.get(n.primary_text);
      if (surf && (n.reading_text ?? "") === surf.reading) {
        match = {
          scope: "file",
          kind: "same_surface_reading_diff_meaning",
          matched_row: surf.row,
          message_vi: labelForKind("same_surface_reading_diff_meaning", "file", `dòng ${surf.row}`),
        };
      } else if (surf && (n.reading_text ?? "") !== surf.reading) {
        match = {
          scope: "file",
          kind: "same_surface_diff_reading",
          matched_row: surf.row,
          message_vi: labelForKind("same_surface_diff_reading", "file", `dòng ${surf.row}`),
        };
      } else if (n.reading_text) {
        const read = byReading.get(n.reading_text);
        if (read && n.meaning_vi.toLowerCase() !== read.meaning.toLowerCase()) {
          match = {
            scope: "file",
            kind: "same_reading_diff_meaning",
            matched_row: read.row,
            message_vi: labelForKind("same_reading_diff_meaning", "file", `dòng ${read.row}`),
          };
        }
      }
    }

    if (!byCode.has(n.code)) byCode.set(n.code, r.row_number);
    if (!byHash.has(n.content_hash)) byHash.set(n.content_hash, r.row_number);
    if (!bySurface.has(n.primary_text)) {
      bySurface.set(n.primary_text, { row: r.row_number, reading: n.reading_text ?? "" });
    }
    if (n.reading_text && !byReading.has(n.reading_text)) {
      byReading.set(n.reading_text, { row: r.row_number, meaning: n.meaning_vi });
    }

    if (!match) return r;
    const isHardDup = match.kind === "exact_code" || match.kind === "exact_content";
    return {
      ...r,
      status: isHardDup ? "duplicate" : "warning",
      duplicate: match,
      issues: [
        ...r.issues,
        {
          sheet: r.sheet_name,
          row: r.row_number,
          column: isHardDup ? "code" : "reading",
          code: n.code,
          severity: "warning",
          reason_vi: match.message_vi,
          guidance_vi: isHardDup
            ? "Chọn chiến lược xử lý trùng ở bước 5 (mặc định: bỏ qua dòng trùng)."
            : "Giữ cả hai mục nếu đây là hai nghĩa/cách đọc khác nhau.",
        },
      ],
    };
  });
}

/** Gắn kết quả đối chiếu trùng với database lên các dòng chưa trùng trong tệp. */
export function mergeDatabaseDuplicates(
  rows: ValidatedImportRow[],
  dbMatches: DbDuplicateEntry[],
): ValidatedImportRow[] {
  const byRow = new Map(dbMatches.map((m) => [m.row_number, m]));
  return rows.map((r) => {
    if (!r.normalized || r.status === "error" || r.status === "skipped" || r.duplicate) return r;
    const m = byRow.get(r.row_number);
    if (!m) return r;
    const isHardDup = m.match_kind === "exact_code" || m.match_kind === "exact_content";
    const message_vi = labelForKind(m.match_kind, "database", m.existing.code, m.match_source, m.lesson_id);
    return {
      ...r,
      status: isHardDup ? "duplicate" : "warning",
      duplicate: {
        scope: "database",
        kind: m.match_kind,
        match_source: m.match_source ?? "library",
        lesson_id: m.lesson_id ?? null,
        existing: m.existing,
        message_vi,
      },
      issues: [
        ...r.issues,
        {
          sheet: r.sheet_name,
          row: r.row_number,
          column: isHardDup ? "code" : "reading",
          code: r.normalized.code,
          severity: "warning",
          reason_vi: message_vi,
          guidance_vi: isHardDup
            ? "Ở bước 5 chọn Bỏ qua (mặc định), Tạo mã mới, hoặc Cập nhật bản nháp."
            : "Hệ thống không tự gộp từ đồng âm/đồng hình. Giữ mã riêng để nhập cả hai.",
        },
      ],
    };
  });
}
