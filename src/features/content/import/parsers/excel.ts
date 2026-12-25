import ExcelJS from "exceljs";
import { normalizeCode } from "../../shared/text";
import type { ImportEntityType, ParsedTable } from "../../shared/types";
import { IMPORT_LIMITS, ImportParseError } from "./csv";

/**
 * Kiểm tra an toàn ZIP/OOXML trước khi nạp vào ExcelJS:
 * 1. Đúng magic bytes PK\x03\x04
 * 2. Từ chối macro (.xlsm / vbaProject.bin / vbaData.xml)
 * 3. Chống zip bomb (tổng dung lượng giải nén <= 25 MB, số mục <= 200)
 */
export function inspectXlsxZipSafety(buffer: Uint8Array): { entries: string[]; totalUncompressed: number } {
  if (buffer.byteLength < 22) {
    throw new ImportParseError("INVALID_XLSX", "Tệp Excel không hợp lệ hoặc bị hỏng.");
  }
  if (buffer[0] !== 0x50 || buffer[1] !== 0x4b || buffer[2] !== 0x03 || buffer[3] !== 0x04) {
    throw new ImportParseError(
      "INVALID_XLSX_MAGIC",
      "Tệp không phải định dạng Excel .xlsx hợp lệ (sai chữ ký tệp).",
    );
  }

  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  let eocdOffset = -1;
  const searchStart = Math.max(0, buffer.byteLength - 65557);
  for (let i = buffer.byteLength - 22; i >= searchStart; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new ImportParseError("INVALID_XLSX_ZIP", "Cấu trúc nén của tệp Excel không hợp lệ.");
  }

  const entryCount = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  if (entryCount > 250) {
    throw new ImportParseError("XLSX_TOO_MANY_ENTRIES", "Tệp Excel chứa quá nhiều thành phần nội bộ bất thường.");
  }

  const entries: string[] = [];
  let totalUncompressed = 0;
  let ptr = cdOffset;
  const decoder = new TextDecoder("utf-8", { fatal: false });

  for (let i = 0; i < entryCount; i++) {
    if (ptr + 46 > buffer.byteLength || view.getUint32(ptr, true) !== 0x02014b50) {
      throw new ImportParseError("INVALID_XLSX_CD", "Danh mục nội bộ tệp Excel không hợp lệ.");
    }
    const uncompressedSize = view.getUint32(ptr + 24, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const nameStart = ptr + 46;
    if (nameStart + nameLen > buffer.byteLength) {
      throw new ImportParseError("INVALID_XLSX_ENTRY", "Tên mục nén trong tệp Excel bị cắt cụt.");
    }
    const name = decoder.decode(buffer.subarray(nameStart, nameStart + nameLen));
    entries.push(name);
    totalUncompressed += uncompressedSize;

    const lower = name.toLowerCase();
    if (
      lower.includes("vbaproject.bin") ||
      lower.includes("vbadata.xml") ||
      lower.endsWith(".xlsm") ||
      lower.includes("activex/") ||
      lower.includes("embeddings/")
    ) {
      throw new ImportParseError(
        "MACRO_REJECTED",
        "Từ chối tệp chứa macro hoặc đối tượng nhúng để bảo đảm an toàn. Vui lòng lưu lại dưới dạng .xlsx thuần.",
      );
    }
    if (totalUncompressed > IMPORT_LIMITS.MAX_UNCOMPRESSED_BYTES) {
      throw new ImportParseError(
        "ZIP_BOMB_REJECTED",
        "Dung lượng sau giải nén vượt quá 25 MB. Tệp bị từ chối để tránh quá tải máy chủ.",
      );
    }

    ptr = nameStart + nameLen + extraLen + commentLen;
  }

  return { entries, totalUncompressed };
}

function cellValueToString(value: ExcelJS.CellValue): { text: string; isFormula: boolean } {
  if (value === null || value === undefined) return { text: "", isFormula: false };
  if (typeof value === "string") return { text: value.normalize("NFKC"), isFormula: false };
  if (typeof value === "number" || typeof value === "boolean") return { text: String(value), isFormula: false };
  if (value instanceof Date) return { text: value.toISOString().slice(0, 10), isFormula: false };
  if (typeof value === "object") {
    if ("formula" in value || "sharedFormula" in value) {
      // Không bao giờ thực thi công thức; đánh dấu cảnh báo và chỉ giữ giá trị thô (nếu có) hoặc chuỗi rỗng.
      const res = "result" in value ? value.result : "";
      const text =
        typeof res === "string" || typeof res === "number" || typeof res === "boolean"
          ? String(res)
          : "";
      return { text, isFormula: true };
    }
    if ("richText" in value && Array.isArray(value.richText)) {
      return {
        text: value.richText.map((part) => part.text ?? "").join("").normalize("NFKC"),
        isFormula: false,
      };
    }
    if ("text" in value && typeof value.text === "string") {
      return { text: value.text.normalize("NFKC"), isFormula: false };
    }
    if ("error" in value) {
      return { text: "", isFormula: false };
    }
  }
  return { text: "", isFormula: false };
}

function assembleLessonsFromSheets(sheets: ParsedTable["sheets"]): unknown[] {
  const byName = new Map(sheets.map((s) => [s.name.toLowerCase(), s.rows.map((r) => r.cells)]));
  const lessonsRows = byName.get("baihoc") ?? [];
  if (lessonsRows.length === 0) return [];

  const dlgRows = byName.get("hoithoai") ?? [];
  const vocabRows = byName.get("tuvung") ?? [];
  const grammarRows = byName.get("nguphap") ?? [];
  const qRows = byName.get("cauhoi") ?? [];
  const choiceRows = byName.get("luachon") ?? [];
  const linkRows = byName.get("lienket") ?? [];
  const assetRows = byName.get("tainguyen") ?? [];

  const assetByTarget = new Map<string, string>();
  for (const a of assetRows) {
    const key = `${a.lesson_id ?? ""}:${a.target_id ?? ""}:${a.asset_type ?? "audio"}`.toLowerCase();
    if (a.asset_name?.trim()) assetByTarget.set(key, a.asset_name.trim());
  }

  const isExample = (r: Record<string, string>) =>
    /^EXAMPLE[-_]/i.test(r.lesson_id ?? r.id ?? r.sense_id ?? "");

  return lessonsRows
    .filter((l) => l.lesson_id?.trim() && !isExample(l))
    .map((l) => {
      const lid = l.lesson_id.trim();
      const termsByLine = new Map<string, { surface: string; sense_id: string; reading?: string }[]>();
      for (const ln of linkRows) {
        if ((ln.lesson_id ?? "").trim() !== lid) continue;
        if ((ln.link_type ?? "dialogue_term").trim().toLowerCase() !== "dialogue_term") continue;
        const arr = termsByLine.get(ln.source_id ?? "") ?? [];
        arr.push({
          surface: (ln.surface ?? "").trim(),
          sense_id: (ln.target_id ?? "").trim(),
          ...(ln.reading?.trim() ? { reading: ln.reading.trim() } : {}),
        });
        termsByLine.set(ln.source_id ?? "", arr);
      }

      const dialogue = dlgRows
        .filter((d) => (d.lesson_id ?? "").trim() === lid && !isExample(d))
        .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0))
        .map((d) => {
          const lineId = (d.line_id || d.id || "").trim();
          const audio =
            d.audio_asset_id?.trim() ||
            assetByTarget.get(`${lid}:${lineId}:audio`.toLowerCase()) ||
            null;
          return {
            id: lineId,
            speaker_vi: (d.speaker_vi ?? "").trim(),
            ja: (d.ja ?? "").trim(),
            vi: (d.vi ?? "").trim(),
            audio_asset_id: audio,
            terms: termsByLine.get(lineId) ?? [],
          };
        });

      const vocabulary = vocabRows
        .filter((v) => (v.lesson_id ?? "").trim() === lid && !isExample(v))
        .map((v) => ({
          sense_id: (v.sense_id ?? "").trim(),
          surface: (v.surface ?? "").trim(),
          reading: (v.reading ?? "").trim(),
          gloss_vi: (v.gloss_vi ?? "").trim(),
          part_of_speech: (v.part_of_speech ?? "noun").trim(),
          example_ja: (v.example_ja ?? "").trim(),
          example_vi: (v.example_vi ?? "").trim(),
        }));

      const grammar = grammarRows
        .filter((g) => (g.lesson_id ?? "").trim() === lid && !isExample(g))
        .map((g) => ({
          id: (g.grammar_id || g.id || "").trim(),
          pattern: (g.pattern ?? "").trim(),
          explanation_vi: (g.explanation_vi ?? "").trim(),
          ...(g.formula?.trim() ? { formula: g.formula.trim() } : {}),
          ...(g.context_vi?.trim() ? { context_vi: g.context_vi.trim() } : {}),
          ...(g.note_vi?.trim() ? { note_vi: g.note_vi.trim() } : {}),
          ...(g.example_ja?.trim() ? { example_ja: g.example_ja.trim() } : {}),
          ...(g.example_vi?.trim() ? { example_vi: g.example_vi.trim() } : {}),
        }));

      const questions = qRows
        .filter((q) => (q.lesson_id ?? "").trim() === lid && !isExample(q))
        .map((q) => {
          const qid = (q.question_id || q.id || "").trim();
          const choices: Record<string, string> = {};
          const distractorNotes: Record<string, string> = {};
          for (const ch of choiceRows) {
            if ((ch.lesson_id ?? "").trim() === lid && (ch.question_id ?? "").trim() === qid) {
              const key = (ch.option_key ?? "").trim().toUpperCase();
              if (key && ch.choice_text?.trim()) choices[key] = ch.choice_text.trim();
              if (key && ch.distractor_note_vi?.trim()) distractorNotes[key] = ch.distractor_note_vi.trim();
            }
          }
          if (Object.keys(choices).length === 0) {
            for (const key of ["A", "B", "C", "D"] as const) {
              const val = q[`choice_${key.toLowerCase()}`];
              if (val?.trim()) choices[key] = val.trim();
            }
          }
          const img =
            q.image_asset_id?.trim() ||
            assetByTarget.get(`${lid}:${qid}:image`.toLowerCase()) ||
            null;
          const aud =
            q.audio_asset_id?.trim() ||
            assetByTarget.get(`${lid}:${qid}:audio`.toLowerCase()) ||
            null;
          const hasParticle =
            q.particle_sentence_ja?.trim() &&
            q.particle_sentence_vi?.trim() &&
            q.particle_role_vi?.trim();
          return {
            id: qid,
            level: (q.level || l.level || "N5").trim(),
            skill: (q.skill || "vocab").trim(),
            type: "single_choice" as const,
            prompt: (q.prompt ?? "").trim(),
            ...(q.topic?.trim() ? { topic: q.topic.trim() } : {}),
            ...(q.jlpt_group?.trim() ? { jlpt_group: q.jlpt_group.trim() } : {}),
            ...(q.prompt_ja?.trim() ? { prompt_ja: q.prompt_ja.trim() } : {}),
            ...(q.sense_id?.trim() ? { sense_id: q.sense_id.trim() } : {}),
            ...(q.grammar_id?.trim() ? { grammar_id: q.grammar_id.trim() } : {}),
            ...(img ? { image_asset_id: img } : {}),
            ...(aud ? { audio_asset_id: aud } : {}),
            ...(hasParticle
              ? {
                  particle: {
                    sentence_ja: q.particle_sentence_ja.trim(),
                    sentence_vi: q.particle_sentence_vi.trim(),
                    role_vi: q.particle_role_vi.trim(),
                    distractor_notes_vi: distractorNotes,
                  },
                }
              : {}),
            choices,
            correct_option_id: (q.correct_option_id ?? "").trim().toUpperCase(),
            explanation_vi: (q.explanation_vi ?? "").trim(),
          };
        });

      const steps = (l.required_steps || "read_dialogue|open_word|pass_quiz")
        .split(/[|,;\s]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      return {
        id: lid,
        revision: Math.max(1, Number(l.revision) || 1),
        title_vi: (l.title_vi ?? "").trim(),
        ...(l.topic?.trim() ? { topic: l.topic.trim() } : {}),
        level: (l.level || "N5").trim(),
        // Luôn ép bản nháp & chờ kiểm duyệt quyền trên mọi gói nhập.
        status: "draft" as const,
        source: (l.source || "Tự biên soạn cho Hanami").trim(),
        rights_status: "pending_editor_review" as const,
        required_steps: steps.length > 0 ? steps : ["read_dialogue", "open_word", "pass_quiz"],
        dialogue,
        vocabulary,
        grammar,
        quiz: {
          id: (l.quiz_id || `quiz-${lid}`).trim(),
          pass_min_correct: Math.max(1, Number(l.pass_min_correct) || 1),
          questions,
        },
      };
    });
}

export async function parseXlsxBuffer(
  buffer: Uint8Array,
  fileName: string,
  entityType: ImportEntityType,
): Promise<ParsedTable> {
  if (buffer.byteLength === 0) {
    throw new ImportParseError("EMPTY_FILE", "Tệp Excel đang rỗng.");
  }
  if (buffer.byteLength > IMPORT_LIMITS.MAX_FILE_BYTES) {
    throw new ImportParseError("FILE_TOO_LARGE", "Dung lượng tệp Excel vượt quá 10 MB.");
  }
  inspectXlsxZipSafety(buffer);

  const workbook = new ExcelJS.Workbook();
  try {
    const ab = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
    await workbook.xlsx.load(ab);
  } catch {
    throw new ImportParseError(
      "XLSX_READ_FAILED",
      "Không thể đọc cấu trúc tệp Excel. Vui lòng xuất lại dưới dạng .xlsx chuẩn.",
    );
  }

  if (workbook.worksheets.length === 0) {
    throw new ImportParseError("NO_SHEETS", "Tệp Excel không có sheet nào.");
  }
  if (workbook.worksheets.length > IMPORT_LIMITS.MAX_SHEETS) {
    throw new ImportParseError(
      "TOO_MANY_SHEETS",
      `Tệp Excel có ${workbook.worksheets.length} sheet (vượt giới hạn ${IMPORT_LIMITS.MAX_SHEETS} sheet).`,
    );
  }

  const sheets: ParsedTable["sheets"] = [];
  for (const ws of workbook.worksheets) {
    const headerRow = ws.getRow(1);
    const rawHeaders: string[] = [];
    const colCount = Math.min(IMPORT_LIMITS.MAX_COLUMNS + 1, Math.max(headerRow.cellCount, 0));
    if (colCount > IMPORT_LIMITS.MAX_COLUMNS) {
      throw new ImportParseError(
        "TOO_MANY_COLUMNS",
        `Sheet "${ws.name}" vượt quá ${IMPORT_LIMITS.MAX_COLUMNS} cột cho phép.`,
      );
    }
    for (let c = 1; c <= colCount; c++) {
      const { text } = cellValueToString(headerRow.getCell(c).value);
      rawHeaders.push(normalizeCode(text));
    }
    while (rawHeaders.length > 0 && rawHeaders[rawHeaders.length - 1] === "") {
      rawHeaders.pop();
    }
    if (rawHeaders.length === 0) {
      sheets.push({ name: ws.name, headers: [], rows: [], total_rows: 0, formula_cells: 0 });
      continue;
    }

    const headerCounts = new Map<string, number>();
    const headers = rawHeaders.map((h, idx) => {
      const base = h || `col_${idx + 1}`;
      const seen = headerCounts.get(base) ?? 0;
      headerCounts.set(base, seen + 1);
      return seen === 0 ? base : `${base}_${seen + 1}`;
    });

    const rows: { row_number: number; cells: Record<string, string> }[] = [];
    let formulaCells = 0;

    for (let r = 2; r <= ws.rowCount; r++) {
      const row = ws.getRow(r);
      if (!row.hasValues) continue;
      const cells: Record<string, string> = {};
      let nonEmpty = false;
      for (let c = 0; c < headers.length; c++) {
        const { text, isFormula } = cellValueToString(row.getCell(c + 1).value);
        if (isFormula) formulaCells++;
        if (text.length > IMPORT_LIMITS.MAX_CELL_CHARS) {
          throw new ImportParseError(
            "CELL_TOO_LONG",
            `Sheet "${ws.name}", dòng ${r}, cột "${headers[c]}": vượt quá ${IMPORT_LIMITS.MAX_CELL_CHARS} ký tự.`,
          );
        }
        cells[headers[c]] = text;
        if (text.trim() !== "") nonEmpty = true;
      }
      if (nonEmpty) {
        rows.push({ row_number: r, cells });
        if (rows.length > IMPORT_LIMITS.MAX_ROWS_PER_SHEET) {
          throw new ImportParseError(
            "TOO_MANY_ROWS",
            `Sheet "${ws.name}" vượt quá ${IMPORT_LIMITS.MAX_ROWS_PER_SHEET.toLocaleString("vi-VN")} dòng dữ liệu.`,
          );
        }
      }
    }

    sheets.push({
      name: ws.name,
      headers,
      rows,
      total_rows: rows.length,
      formula_cells: formulaCells,
    });
  }

  const table: ParsedTable = {
    format: "xlsx",
    file_name: fileName,
    sheets,
  };

  if (entityType === "lesson") {
    const assembled = assembleLessonsFromSheets(sheets);
    if (assembled.length > 0) {
      table.lesson_packages = assembled;
    }
  }

  return table;
}
