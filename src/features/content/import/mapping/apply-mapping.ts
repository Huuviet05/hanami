import { isMarkedExampleRow } from "../../shared/text";

export type MappedRow = {
  row_number: number;
  sheet_name?: string;
  raw: Record<string, string>;
  mapped: Record<string, string>;
  is_example: boolean;
};

/**
 * Áp dụng bảng ánh xạ cột `{ [header]: targetField }` + giá trị mặc định.
 * Tự nhận diện dòng ví dụ mẫu được đánh dấu trong template (`EXAMPLE-...`, `[MẪU]`).
 */
export function applyColumnMapping(
  rows: { row_number: number; cells: Record<string, string> }[],
  mapping: Record<string, string>,
  defaults: Record<string, string> = {},
  sheetName?: string,
  skipExamples = true,
): MappedRow[] {
  return rows.map((r) => {
    const mapped: Record<string, string> = {};
    for (const [k, v] of Object.entries(defaults)) {
      if (v.trim() !== "") mapped[k] = v.trim();
    }
    for (const [header, field] of Object.entries(mapping)) {
      if (!field) continue;
      const val = (r.cells[header] ?? "").trim();
      if (val !== "" || !(field in mapped)) {
        mapped[field] = val;
      }
    }
    const is_example = skipExamples && isMarkedExampleRow(mapped);
    return {
      row_number: r.row_number,
      ...(sheetName ? { sheet_name: sheetName } : {}),
      raw: r.cells,
      mapped,
      is_example,
    };
  });
}
