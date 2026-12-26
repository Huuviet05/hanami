import type { ParsedTable } from "../../shared/types";
import { ImportParseError } from "./csv";

type Row = ParsedTable["sheets"][number]["rows"][number];
const tables = ["baihoc", "hoithoai", "tuvung", "nguphap", "cauhoi", "luachon", "lienket", "tainguyen"];

// Validate BEFORE folding arrays into dictionaries. Sheet order is arbitrary.
export function checkLessonRelations(sheets: ParsedTable["sheets"]) {
  const keys = new Set<string>();
  const media = new Map<string, string>();
  const key = (...parts: string[]) => JSON.stringify(parts);
  for (const name of tables) {
    const sheet = sheets.find(s => s.name.toLowerCase() === name);
    if (!sheet) continue;
    const fail = (row: Row, column: string, reason: string): never => {
      throw new ImportParseError("INVALID_RELATION",
        `Sheet ${sheet.name}, dòng ${row.row_number}, cột ${column} — ${reason}.`);
    };
    for (const row of sheet.rows) {
      const r = row.cells;
      const lid = r.lesson_id?.trim();
      if (/^EXAMPLE[-_]/i.test(lid)) continue;
      if (!lid) fail(row, "lesson_id", "thiếu mã bài");
      const need = (table: string, column: string, id = r[column]) => {
        if (!keys.has(key(table, lid, id?.trim() ?? ""))) fail(row, column, "không tìm thấy mã tham chiếu");
      };
      const unique = (column: string, ...ids: string[]) => {
        if (ids.some(v => !v)) fail(row, column, "thiếu mã");
        const k = key(name, lid, ...ids);
        if (keys.has(k)) fail(row, column, "trùng khóa trong bài");
        keys.add(k);
      };
      if (name !== "baihoc") need("baihoc", "lesson_id");
      switch (name) {
        case "baihoc":
          unique("lesson_id", lid);
          break;
        case "hoithoai":
        case "cauhoi":
        case "tuvung":
        case "nguphap": {
          const column = { hoithoai: "line_id", cauhoi: "question_id", tuvung: "sense_id", nguphap: "grammar_id" }[name];
          const id = (r[column] || (name === "tuvung" ? "" : r.id) || "").trim();
          unique(column, id);
          if (name === "cauhoi") {
            if (r.sense_id?.trim()) need("tuvung", "sense_id");
            if (r.grammar_id?.trim()) need("nguphap", "grammar_id");
            const fields = ["particle_sentence_ja", "particle_sentence_vi", "particle_role_vi"];
            const missing = fields.find(f => !r[f]?.trim());
            if (missing && fields.some(f => r[f]?.trim())) fail(row, missing, "thiếu thông tin trợ từ");
          }
          if (name === "cauhoi" || name === "hoithoai") {
            for (const type of ["audio", "image"]) {
              const asset = r[type + "_asset_id"]?.trim();
              if (asset) media.set(key(name, lid, id, type), asset);
            }
          }
          break;
        }
        case "luachon":
          need("cauhoi", "question_id");
          unique("option_key", r.question_id.trim(), r.option_key?.trim().toUpperCase());
          if (!r.choice_text?.trim()) fail(row, "choice_text", "thiếu nội dung lựa chọn");
          break;
        case "lienket":
          if ((r.link_type ?? "dialogue_term").trim().toLowerCase() !== "dialogue_term")
            fail(row, "link_type", "loại liên kết không được hỗ trợ");
          need("hoithoai", "source_id");
          need("tuvung", "target_id");
          break;
        case "tainguyen": {
          const type = (r.asset_type ?? "audio").trim().toLowerCase();
          if (!["audio", "image"].includes(type)) fail(row, "asset_type", "loại tài nguyên không hợp lệ");
          const id = r.target_id?.trim();
          const candidates = ["cauhoi", "hoithoai"].filter(target =>
            (type !== "image" || target === "cauhoi") &&
            (!r.target_sheet || r.target_sheet.trim().toLowerCase() === target) &&
            keys.has(key(target, lid, id)));
          if (candidates.length !== 1) fail(row, "target_id", "đích không tồn tại hoặc cần ghi rõ target_sheet");
          unique("target_id", candidates[0], id, type);
          const k = key(candidates[0], lid, id, type);
          const asset = r.asset_name?.trim();
          if (!asset || (media.has(k) && media.get(k) !== asset)) fail(row, "asset_name", "tên tệp thiếu hoặc mâu thuẫn");
          media.set(k, asset);
        }
      }
    }
  }
  return (table: string, lid: string, id: string, type: string) => media.get(key(table, lid, id, type));
}
