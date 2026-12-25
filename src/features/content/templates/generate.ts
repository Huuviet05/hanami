import ExcelJS from "exceljs";
import { sanitizeSpreadsheetCell } from "../shared/text";
import type { ImportEntityType } from "../shared/types";
import { TEMPLATE_DEFINITIONS } from "./definitions";

function csvEscape(value: string): string {
  const safe = sanitizeSpreadsheetCell(value);
  if (/[",\r\n]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}

export async function generateTemplateBuffer(
  entityType: ImportEntityType,
  format: "xlsx" | "csv" | "json",
): Promise<{ buffer: Buffer; fileName: string; contentType: string }> {
  const def = TEMPLATE_DEFINITIONS[entityType];

  if (format === "csv") {
    const primary = def.sheets[0];
    const header = primary.columns.map((c) => csvEscape(c.key)).join(",");
    const sample = primary.columns.map((c) => csvEscape(primary.exampleRow[c.key] ?? "")).join(",");
    // UTF-8 BOM giúp Microsoft Excel mở đúng tiếng Việt và tiếng Nhật.
    const body = `\uFEFF${header}\r\n${sample}\r\n`;
    return {
      buffer: Buffer.from(body, "utf8"),
      fileName: `${def.file_stem}.csv`,
      contentType: "text/csv; charset=utf-8",
    };
  }

  if (format === "json") {
    const payload =
      entityType === "lesson"
        ? [
            {
              id: "EXAMPLE-LES-001",
              revision: 1,
              title_vi: "Bài mẫu Gọi nước",
              topic: "Gọi món",
              level: "N5",
              status: "draft",
              source: "Tự biên soạn cho Hanami",
              rights_status: "pending_editor_review",
              required_steps: ["read_dialogue", "open_word", "pass_quiz"],
              dialogue: [
                { id: "s-01", speaker_vi: "Khách", ja: "水をください。", vi: "Cho tôi xin nước.", audio_asset_id: null, terms: [{ surface: "水", sense_id: "w-01" }] },
              ],
              vocabulary: [
                { sense_id: "w-01", surface: "水", reading: "みず", gloss_vi: "nước uống", part_of_speech: "noun", example_ja: "水をください。", example_vi: "Cho tôi xin nước." },
              ],
              grammar: [
                { id: "g-01", pattern: "N をください", explanation_vi: "Yêu cầu hoặc gọi món lịch sự.", formula: "N + を + ください", context_vi: "Ở quán ăn.", note_vi: "Không dùng với động từ.", example_ja: "水をください。", example_vi: "Cho tôi xin nước." },
              ],
              quiz: {
                id: "quiz-ex-01",
                pass_min_correct: 1,
                questions: [
                  { id: "q-01", level: "N5", skill: "vocab", type: "single_choice", prompt: "Từ 水 có nghĩa là gì?", prompt_ja: "水", sense_id: "w-01", choices: { A: "Nước", B: "Lửa" }, correct_option_id: "A", explanation_vi: "水 (みず) nghĩa là nước." },
                ],
              },
            },
          ]
        : [def.sheets[0].exampleRow];
    return {
      buffer: Buffer.from(JSON.stringify(payload, null, 2), "utf8"),
      fileName: `${def.file_stem}.json`,
      contentType: "application/json; charset=utf-8",
    };
  }

  // XLSX workbook (no macros, frozen headers, autofilter, data validation, @ text format)
  const wb = new ExcelJS.Workbook();
  wb.creator = "Hanami CMS";
  wb.created = new Date();

  const guide = wb.addWorksheet("HuongDan", { views: [{ state: "frozen", ySplit: 1 }] });
  guide.columns = [
    { header: "Sheet / Cột", key: "col", width: 28 },
    { header: "Bắt buộc", key: "req", width: 12 },
    { header: "Mô tả & lưu ý nhập", key: "desc", width: 64 },
  ];
  guide.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  guide.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF20283C" } };
  for (const line of def.intro_vi) {
    guide.addRow({ col: def.title_vi, req: "Lưu ý", desc: line });
  }
  guide.addRow({ col: "", req: "", desc: "" });
  for (const sheet of def.sheets) {
    for (const col of sheet.columns) {
      guide.addRow({
        col: `${sheet.name} → ${col.key} (${col.label_vi})`,
        req: col.required ? "Có" : "Không",
        desc: col.description_vi,
      });
    }
  }

  for (const sheetSpec of def.sheets) {
    const ws = wb.addWorksheet(sheetSpec.name, { views: [{ state: "frozen", ySplit: 1 }] });
    ws.columns = sheetSpec.columns.map((c) => ({
      header: c.key,
      key: c.key,
      width: c.width,
      ...(c.textFormat ? { style: { numFmt: "@" } } : {}),
    }));

    const headerRow = ws.getRow(1);
    headerRow.height = 24;
    sheetSpec.columns.forEach((col, i) => {
      const cell = headerRow.getCell(i + 1);
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
      cell.alignment = { vertical: "middle", horizontal: "left" };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: col.required ? "FFC53D58" : "FF53658A" },
      };
      cell.note = `${col.label_vi}${col.required ? " (bắt buộc)" : " (tùy chọn)"}\n${col.description_vi}`;
      if (col.dropdown && col.dropdown.length > 0) {
        const colLetter = ws.getColumn(i + 1).letter;
        const listFormula = `"${col.dropdown.join(",")}"`;
        for (let r = 2; r <= 200; r++) {
          ws.getCell(`${colLetter}${r}`).dataValidation = {
            type: "list",
            allowBlank: !col.required,
            formulae: [listFormula],
            showErrorMessage: true,
            errorTitle: "Giá trị không hợp lệ",
            error: `Chọn một giá trị trong: ${col.dropdown.join(", ")}`,
          };
        }
      }
    });

    const exRow = ws.addRow(
      Object.fromEntries(
        sheetSpec.columns.map((c) => [c.key, sanitizeSpreadsheetCell(sheetSpec.exampleRow[c.key] ?? "")]),
      ),
    );
    exRow.font = { italic: true, color: { argb: "FF596276" } };

    ws.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: sheetSpec.columns.length },
    };
  }

  const out = await wb.xlsx.writeBuffer();
  return {
    buffer: Buffer.from(out),
    fileName: `${def.file_stem}.xlsx`,
    contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  };
}
