import ExcelJS from "exceljs";
import { sanitizeSpreadsheetCell } from "../shared/text";
import {
  ENTITY_LABELS_VI,
  type ContentItem,
  type LibraryEntityType,
} from "../shared/types";
import type { LessonFile } from "../schema";

function csvEscape(value: string): string {
  const safe = sanitizeSpreadsheetCell(value);
  if (/[",\r\n]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}

const CODE_COLUMNS = new Set([
  "sense_id",
  "word_code",
  "code",
  "dialogue_code",
  "line_code",
  "lesson_id",
  "quiz_id",
  "grammar_id",
  "question_id",
  "audio_asset_id",
  "image_asset_id",
]);

/** Chuyển ContentItem về dòng phẳng khớp đúng cột template để đảm bảo Export → Re-import round-trip. */
export function contentItemToFlatRow(item: ContentItem): Record<string, string> {
  const d = item.data ?? {};
  switch (item.item_type) {
    case "vocabulary": {
      const normalized = Array.isArray(item.placements) && item.placements.length > 0 ? item.placements : null;
      const single = normalized && normalized.length === 1 ? normalized[0] : null;
      const rawPlacements = normalized
        ? normalized.map((p) => ({
            series: p.collection_name,
            edition: p.edition,
            unit: p.unit_number,
            title: p.group_name,
            lesson: p.lesson_number,
            position: p.source_order,
            ...(p.source_range ? { source_range: p.source_range } : {}),
          }))
        : d.placements;
      return {
        word_code: item.secondary_code ?? "",
        collection_name: single?.collection_name ?? "",
        edition: single?.edition ?? "",
        unit_number: single ? String(single.unit_number) : "",
        group_name: single?.group_name ?? "",
        lesson_number: single && single.lesson_number !== null ? String(single.lesson_number) : "",
        source_order: single ? String(single.source_order) : "",
        source_range: single?.source_range ?? "",
        placements: single ? "" : rawPlacements ? JSON.stringify(rawPlacements) : "",
        sense_id: item.code,
        surface: item.primary_text,
        reading: item.reading_text ?? "",
        gloss_vi: item.meaning_vi,
        part_of_speech: String(d.part_of_speech ?? item.subtype ?? "noun"),
        level: item.level,
        topic: item.topic,
        example_ja: String(d.example_ja ?? ""),
        example_vi: String(d.example_vi ?? ""),
        note_vi: String(d.note_vi ?? ""),
        audio_asset_id: item.audio_asset_id ?? "",
        image_asset_id: item.image_asset_id ?? "",
        source: item.source,
      };
    }
    case "kanji":
      return {
        code: item.code,
        character: item.primary_text,
        han_viet: String(d.han_viet ?? item.subtype ?? ""),
        meaning_vi: item.meaning_vi,
        on_readings: Array.isArray(d.on_readings) ? d.on_readings.join(" | ") : String(d.on_readings ?? ""),
        kun_readings: Array.isArray(d.kun_readings) ? d.kun_readings.join(" | ") : String(d.kun_readings ?? ""),
        strokes: d.strokes ? String(d.strokes) : "",
        radical: String(d.radical ?? ""),
        level: item.level,
        example_word: String(d.example_word ?? ""),
        example_reading: String(d.example_reading ?? ""),
        example_meaning_vi: String(d.example_meaning_vi ?? ""),
        mnemonic_vi: String(d.mnemonic_vi ?? ""),
        source: item.source,
      };
    case "grammar":
      return {
        code: item.code,
        pattern: item.primary_text,
        formula: String(d.formula ?? item.reading_text ?? ""),
        explanation_vi: item.meaning_vi,
        usage_vi: String(d.usage_vi ?? ""),
        context_vi: String(d.context_vi ?? ""),
        note_vi: String(d.note_vi ?? ""),
        level: item.level,
        topic: item.topic,
        example_ja: String(d.example_ja ?? ""),
        example_vi: String(d.example_vi ?? ""),
        source: item.source,
      };
    case "question": {
      const choices = (d.choices as Record<string, string> | undefined) ?? {};
      const particle = (d.particle as {
        sentence_ja?: string;
        sentence_vi?: string;
        role_vi?: string;
        distractor_notes_vi?: Record<string, string>;
      } | undefined) ?? {};
      const notesRaw = particle.distractor_notes_vi
        ? Object.entries(particle.distractor_notes_vi)
            .map(([k, v]) => `${k}: ${v}`)
            .join(" | ")
        : "";
      return {
        code: item.code,
        question_type: String(d.question_type ?? item.subtype ?? "single_choice"),
        skill: String(d.skill ?? "vocab"),
        level: item.level,
        jlpt_group: String(d.jlpt_group ?? "vocab"),
        topic: item.topic,
        prompt: item.primary_text,
        prompt_ja: item.reading_text ?? "",
        choice_a: choices.A ?? "",
        choice_b: choices.B ?? "",
        choice_c: choices.C ?? "",
        choice_d: choices.D ?? "",
        correct_option_id: String(d.correct_option_id ?? "A"),
        explanation_vi: String(d.explanation_vi ?? item.meaning_vi),
        sense_id: String(d.sense_id ?? ""),
        grammar_id: String(d.grammar_id ?? ""),
        particle_sentence_ja: particle.sentence_ja ?? "",
        particle_sentence_vi: particle.sentence_vi ?? "",
        particle_role_vi: particle.role_vi ?? "",
        distractor_notes_raw: notesRaw,
        audio_asset_id: item.audio_asset_id ?? "",
        image_asset_id: item.image_asset_id ?? "",
        source: item.source,
      };
    }
    case "dialogue":
      return {
        dialogue_code: item.secondary_code ?? "",
        line_code: item.code,
        sort_order: String(d.sort_order ?? 1),
        speaker_vi: String(d.speaker_vi ?? ""),
        ja: item.primary_text,
        reading: item.reading_text ?? "",
        vi: item.meaning_vi,
        audio_asset_id: item.audio_asset_id ?? "",
        related_vocab: Array.isArray(d.related_vocab) ? d.related_vocab.join(" | ") : String(d.related_vocab ?? ""),
        level: item.level,
        topic: item.topic,
        source: item.source,
      };
  }
}

export async function exportContentItems(
  items: ContentItem[],
  format: "xlsx" | "csv" | "json",
  options: {
    fileStem?: string;
    columns?: string[];
    multiType?: boolean;
  } = {},
): Promise<{ buffer: Buffer; fileName: string; contentType: string }> {
  const stem = options.fileStem || "hanami-content-export";
  const mixed = new Set(items.map(item => item.item_type)).size > 1;
  const rows: Record<string, string>[] = items.map(item => mixed
    ? { item_type: item.item_type, ...contentItemToFlatRow(item) }
    : contentItemToFlatRow(item));

  if (format === "json") {
    const filtered = options.columns?.length
      ? rows.map((r) => Object.fromEntries(options.columns!.filter((c) => c in r).map((c) => [c, r[c]])))
      : rows;
    return {
      buffer: Buffer.from(JSON.stringify(filtered, null, 2), "utf8"),
      fileName: `${stem}.json`,
      contentType: "application/json; charset=utf-8",
    };
  }

  if (format === "csv") {
    const allCols =
      options.columns?.length
        ? options.columns
        : rows.length > 0
          ? [...new Set(rows.flatMap(row => Object.keys(row)))]
          : ["code", "primary_text", "meaning_vi"];
    const header = allCols.map(csvEscape).join(",");
    const bodyLines = rows.map((r) => allCols.map((c) => csvEscape(r[c] ?? "")).join(","));
    const csv = `\uFEFF${header}\r\n${bodyLines.join("\r\n")}\r\n`;
    return {
      buffer: Buffer.from(csv, "utf8"),
      fileName: `${stem}.csv`,
      contentType: "text/csv; charset=utf-8",
    };
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = "Hanami CMS";
  wb.created = new Date();

  const groups = new Map<LibraryEntityType, Record<string, string>[]>();
  if (options.multiType || mixed) {
    for (const item of items) {
      const arr = groups.get(item.item_type) ?? [];
      arr.push(contentItemToFlatRow(item));
      groups.set(item.item_type, arr);
    }
  } else if (items.length > 0) {
    groups.set(items[0].item_type, rows);
  } else {
    groups.set("vocabulary", []);
  }

  for (const [type, list] of groups.entries()) {
    const sheetTitle = ENTITY_LABELS_VI[type].slice(0, 28);
    const ws = wb.addWorksheet(sheetTitle, { views: [{ state: "frozen", ySplit: 1 }] });
    const cols =
      options.columns?.length && !options.multiType
        ? options.columns
        : list.length > 0
          ? Object.keys(list[0])
          : ["sense_id", "surface", "reading", "gloss_vi", "level"];

    ws.columns = cols.map((key) => ({
      header: key,
      key,
      width: Math.min(40, Math.max(12, key.length + 6)),
      ...(CODE_COLUMNS.has(key) ? { style: { numFmt: "@" } } : {}),
    }));
    ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF20283C" } };

    for (const r of list) {
      const sanitized = Object.fromEntries(cols.map((c) => [c, sanitizeSpreadsheetCell(r[c] ?? "")]));
      ws.addRow(sanitized);
    }
    ws.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: cols.length },
    };
  }

  const out = await wb.xlsx.writeBuffer();
  return {
    buffer: Buffer.from(out),
    fileName: `${stem}.xlsx`,
    contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  };
}

export async function exportLessonsPackage(
  lessons: LessonFile[],
  format: "xlsx" | "json",
  fileStem = "hanami-lessons-export",
): Promise<{ buffer: Buffer; fileName: string; contentType: string }> {
  if (format === "json") {
    return {
      buffer: Buffer.from(JSON.stringify(lessons, null, 2), "utf8"),
      fileName: `${fileStem}.json`,
      contentType: "application/json; charset=utf-8",
    };
  }

  const wb = new ExcelJS.Workbook();
  const addSheet = (name: string, cols: string[], rows: Record<string, string>[]) => {
    const ws = wb.addWorksheet(name, { views: [{ state: "frozen", ySplit: 1 }] });
    ws.columns = cols.map((k) => ({
      header: k,
      key: k,
      width: Math.min(36, Math.max(14, k.length + 6)),
      ...(CODE_COLUMNS.has(k) ? { style: { numFmt: "@" } } : {}),
    }));
    ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF20283C" } };
    for (const r of rows) {
      ws.addRow(Object.fromEntries(cols.map((c) => [c, sanitizeSpreadsheetCell(r[c] ?? "")])));
    }
  };

  addSheet(
    "BaiHoc",
    ["lesson_id", "revision", "title_vi", "topic", "level", "source", "required_steps", "quiz_id", "pass_min_correct", "recommended_before"],
    lessons.map((l) => ({
      lesson_id: l.id,
      revision: String(l.revision),
      title_vi: l.title_vi,
      topic: l.topic ?? "",
      level: l.level,
      source: l.source,
      required_steps: l.required_steps.join("|"),
      recommended_before: l.recommended_before?.join("|") ?? "",
      quiz_id: l.quiz.id,
      pass_min_correct: String(l.quiz.pass_min_correct),
    })),
  );
  addSheet(
    "HoiThoai",
    ["lesson_id", "line_id", "sort_order", "speaker_vi", "ja", "vi", "audio_asset_id"],
    lessons.flatMap((l) =>
      l.dialogue.map((d, idx) => ({
        lesson_id: l.id,
        line_id: d.id,
        sort_order: String(idx + 1),
        speaker_vi: d.speaker_vi,
        ja: d.ja,
        vi: d.vi,
        audio_asset_id: d.audio_asset_id ?? "",
      })),
    ),
  );
  addSheet(
    "TuVung",
    ["lesson_id", "sense_id", "surface", "reading", "gloss_vi", "part_of_speech", "example_ja", "example_vi"],
    lessons.flatMap((l) =>
      l.vocabulary.map((v) => ({
        lesson_id: l.id,
        sense_id: v.sense_id,
        surface: v.surface,
        reading: v.reading,
        gloss_vi: v.gloss_vi,
        part_of_speech: v.part_of_speech,
        example_ja: v.example_ja,
        example_vi: v.example_vi,
      })),
    ),
  );
  addSheet(
    "NguPhap",
    ["lesson_id", "grammar_id", "pattern", "explanation_vi", "formula", "context_vi", "note_vi", "example_ja", "example_vi"],
    lessons.flatMap((l) =>
      l.grammar.map((g) => ({
        lesson_id: l.id,
        grammar_id: g.id,
        pattern: g.pattern,
        explanation_vi: g.explanation_vi,
        formula: g.formula ?? "",
        context_vi: g.context_vi ?? "",
        note_vi: g.note_vi ?? "",
        example_ja: g.example_ja ?? "",
        example_vi: g.example_vi ?? "",
      })),
    ),
  );
  addSheet(
    "CauHoi",
    ["lesson_id", "question_id", "level", "skill", "prompt", "prompt_ja", "correct_option_id", "explanation_vi", "sense_id", "grammar_id",
      "topic", "jlpt_group", "particle_sentence_ja", "particle_sentence_vi", "particle_role_vi"],
    lessons.flatMap((l) =>
      l.quiz.questions.map((q) => ({
        lesson_id: l.id,
        question_id: q.id,
        level: q.level,
        skill: q.skill,
        topic: q.topic ?? "",
        jlpt_group: q.jlpt_group ?? "",
        particle_sentence_ja: q.particle?.sentence_ja ?? "",
        particle_sentence_vi: q.particle?.sentence_vi ?? "",
        particle_role_vi: q.particle?.role_vi ?? "",
        prompt: q.prompt,
        prompt_ja: q.prompt_ja ?? "",
        correct_option_id: q.correct_option_id,
        explanation_vi: q.explanation_vi,
        sense_id: q.sense_id ?? "",
        grammar_id: q.grammar_id ?? "",
      })),
    ),
  );
  addSheet(
    "LuaChon",
    ["lesson_id", "question_id", "option_key", "choice_text", "distractor_note_vi"],
    lessons.flatMap((l) =>
      l.quiz.questions.flatMap((q) =>
        Object.entries(q.choices).map(([k, v]) => ({
          lesson_id: l.id,
          question_id: q.id,
          option_key: k,
          choice_text: v,
          distractor_note_vi: q.particle?.distractor_notes_vi[k] ?? "",
        })),
      ),
    ),
  );
  addSheet(
    "LienKet",
    ["lesson_id", "link_type", "source_id", "surface", "target_id", "reading"],
    lessons.flatMap((l) =>
      l.dialogue.flatMap((d) =>
        d.terms.map((t) => ({
          lesson_id: l.id,
          link_type: "dialogue_term",
          source_id: d.id,
          surface: t.surface,
          target_id: t.sense_id,
          reading: t.reading ?? "",
        })),
      ),
    ),
  );
  addSheet(
    "TaiNguyen",
    ["lesson_id", "target_id", "asset_type", "asset_name", "target_sheet"],
    lessons.flatMap((l) => [
      ...l.dialogue
        .filter((d) => d.audio_asset_id)
        .map((d) => ({ lesson_id: l.id, target_id: d.id, target_sheet: "HoiThoai", asset_type: "audio", asset_name: d.audio_asset_id ?? "" })),
      ...l.quiz.questions
        .filter((q) => q.audio_asset_id)
        .map((q) => ({ lesson_id: l.id, target_id: q.id, target_sheet: "CauHoi", asset_type: "audio", asset_name: q.audio_asset_id ?? "" })),
      ...l.quiz.questions
        .filter((q) => q.image_asset_id)
        .map((q) => ({ lesson_id: l.id, target_id: q.id, target_sheet: "CauHoi", asset_type: "image", asset_name: q.image_asset_id ?? "" })),
    ]),
  );

  const out = await wb.xlsx.writeBuffer();
  return {
    buffer: Buffer.from(out),
    fileName: `${fileStem}.xlsx`,
    contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  };
}
