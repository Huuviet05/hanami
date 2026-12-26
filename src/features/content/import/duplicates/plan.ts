import type { DuplicateStrategy, ValidatedImportRow } from "../../shared/types";

// The counts describe the selected policy, not a generic classification of warnings.
export function importPlan(rows: ValidatedImportRow[], strategy: DuplicateStrategy) {
  let create = 0, update = 0, skip = 0;
  let conflict = "";
  const seen = new Set<string>();
  for (const row of rows) {
    const n = row.normalized;
    if (!n || row.status === "error" || row.status === "skipped") continue;
    const exact = row.duplicate?.kind === "exact_content" || row.duplicate?.kind === "exact_code";
    if (strategy === "create_new") create++;
    else if (strategy === "skip") {
      if (exact || n.expected_item_id) skip++;
      else create++;
    } else if (seen.has(n.code)) {
      conflict = "Mã " + n.code + " xuất hiện nhiều lần. Chỉ giữ một dòng cho mỗi mã muốn cập nhật.";
    } else if (n.expected_item_id) {
      const status = row.duplicate?.existing?.status;
      if (status === "published" || status === "archived") {
        conflict = "Mục " + n.code + " đã xuất bản hoặc lưu trữ. Hãy bỏ qua hoặc tạo mã mới.";
      } else update++;
    } else if (exact) skip++;
    else create++;
    seen.add(n.code);
  }
  return { create, update, skip, conflict };
}
