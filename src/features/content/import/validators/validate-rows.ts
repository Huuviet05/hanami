import {
  buildSearchText,
  computeContentHash,
  normalizeCode,
  splitMultiValue,
} from "../../shared/normalize";
import {
  dialogueRowSchema,
  grammarRowSchema,
  kanjiRowSchema,
  questionRowSchema,
  vocabularyRowSchema,
  type ImportEntityType,
  type LibraryEntityType,
  type NormalizedImportRow,
  type ValidatedImportRow,
  type ValidationIssue,
} from "../../shared/types";
import { parsePackage } from "../../schema";
import type { MappedRow } from "../mapping/apply-mapping";
import { buildPlacementFromFlatColumns, hasFlatPlacementFields, parsePlacements } from "../../shared/placements";

function parseDistractorNotes(raw: string): Record<string, string> {
  const notes: Record<string, string> = {};
  for (const part of splitMultiValue(raw)) {
    const m = part.match(/^([A-Da-d])\s*[:：\-]\s*(.+)$/);
    if (m) notes[m[1].toUpperCase()] = m[2].trim();
  }
  return notes;
}

function normalizeAsset(raw: string | undefined): string | null | undefined {
  const val = (raw ?? "").trim();
  return val === "" ? null : val;
}

function checkForcedDraftWarnings(
  m: Record<string, string>,
  row: number,
  sheet: string | undefined,
  code: string,
): ValidationIssue[] {
  const warnings: ValidationIssue[] = [];
  const rawStatus = (m.status ?? "").trim().toLowerCase();
  if (rawStatus && rawStatus !== "draft") {
    warnings.push({
      sheet,
      row,
      column: "status",
      code,
      value: rawStatus,
      severity: "warning",
      reason_vi: `Hệ thống bỏ qua trạng thái "${rawStatus}" và ép về bản nháp (draft).`,
      guidance_vi: "Mọi dữ liệu nhập hàng loạt phải qua bước kiểm duyệt trước khi xuất bản.",
    });
  }
  const rawRights = (m.rights_status ?? "").trim().toLowerCase();
  if (rawRights && rawRights !== "pending_editor_review") {
    warnings.push({
      sheet,
      row,
      column: "rights_status",
      code,
      value: rawRights,
      severity: "warning",
      reason_vi: `Hệ thống bỏ qua rights_status "${rawRights}" và đặt chờ duyệt quyền.`,
      guidance_vi: "Chỉ biên tập viên/quản trị viên xác nhận quyền sử dụng thủ công.",
    });
  }
  return warnings;
}

function guidanceForField(field: string, msg: string): string {
  if (field === "level") return "Vui lòng chọn N5, N4, N3, N2 hoặc N1.";
  if (field === "reading") return "Nhập cách đọc bằng Hiragana hoặc Katakana (không dùng Romaji).";
  if (field === "audio_asset_id") return "Tên tệp hợp lệ dạng ten-tep.mp3 hoặc ten-tep.wav (chỉ chữ Latin, số, -, _).";
  if (field === "image_asset_id") return "Tên tệp hợp lệ dạng ten-anh.png, .webp hoặc .jpg.";
  if (field.includes("code") || field === "sense_id") return "Chỉ dùng chữ Latin, số, gạch ngang (-) hoặc gạch dưới (_).";
  if (msg.toLowerCase().includes("thiếu")) return "Điền đầy đủ thông tin bắt buộc trước khi xác nhận nhập.";
  return "Kiểm tra lại định dạng giá trị ở ô tương ứng.";
}

export function validateMappedRow(
  entityType: LibraryEntityType,
  row: MappedRow,
): ValidatedImportRow {
  if (row.is_example) {
    return {
      row_number: row.row_number,
      sheet_name: row.sheet_name,
      raw: row.raw,
      normalized: null,
      status: "skipped",
      issues: [
        {
          sheet: row.sheet_name,
          row: row.row_number,
          column: "code",
          code: row.mapped.sense_id || row.mapped.code || row.mapped.line_code || "",
          severity: "warning",
          reason_vi: "Dòng ví dụ mẫu trong template đã được tự động bỏ qua.",
          guidance_vi: "Xóa hoặc thay tiền tố EXAMPLE- nếu đây là dữ liệu thật.",
        },
      ],
      duplicate: null,
    };
  }

  const m = row.mapped;
  const issues: ValidationIssue[] = [];
  const levelUpper = (m.level ?? "").trim().toUpperCase();

  if (entityType === "vocabulary") {
    const senseId = normalizeCode(m.sense_id || m.word_code || "");
    issues.push(...checkForcedDraftWarnings(m, row.row_number, row.sheet_name, senseId));
    const hasJsonPlacements = Boolean((m.placements ?? "").trim());
    const hasFlatPlacements = hasFlatPlacementFields(m);
    const resolvedPlacements = hasJsonPlacements && hasFlatPlacements
      ? null
      : hasJsonPlacements
        ? parsePlacements(m.placements)
        : buildPlacementFromFlatColumns(m);
    const parsed = vocabularyRowSchema.safeParse({
      placements: resolvedPlacements,
      word_code: normalizeCode(m.word_code),
      sense_id: senseId,
      surface: m.surface ?? "",
      reading: m.reading ?? "",
      gloss_vi: m.gloss_vi ?? "",
      part_of_speech: (m.part_of_speech ?? "").trim().toLowerCase(),
      level: levelUpper,
      topic: m.topic || "Giao tiếp",
      example_ja: m.example_ja ?? "",
      example_vi: m.example_vi ?? "",
      note_vi: m.note_vi ?? "",
      audio_asset_id: normalizeAsset(m.audio_asset_id),
      image_asset_id: normalizeAsset(m.image_asset_id),
      source: resolvedPlacements !== undefined ? m.source || "" : m.source || "Tự biên soạn cho Hanami",
    });
    if (!parsed.success) {
      for (const zErr of parsed.error.issues) {
        const col = String(zErr.path[0] ?? "row");
        issues.push({
          sheet: row.sheet_name,
          row: row.row_number,
          column: col,
          code: senseId,
          value: m[col],
          severity: "error",
          reason_vi: col === "placements"
            ? hasJsonPlacements && hasFlatPlacements
              ? "Dòng " + row.row_number + " · Chỉ điền cột vị trí phẳng hoặc cột placements JSON, không điền cả hai."
              : "Dòng " + row.row_number + " · Vị trí trong bộ không hợp lệ, thiếu trường hoặc bị lặp. Kiểm tra tên bộ, Unit, nhóm, Bài và số thứ tự."
            : `Dòng ${row.row_number} · ${col}: ${zErr.message}`,
          guidance_vi: col === "placements"
            ? "Điền đủ collection_name, unit_number, group_name, source_order (số nguyên dương); lesson_number có thể để trống."
            : guidanceForField(col, zErr.message),
        });
      }
      return { row_number: row.row_number, sheet_name: row.sheet_name, raw: row.raw, normalized: null, status: "error", issues, duplicate: null };
    }
    const v = parsed.data;
    const normalized: NormalizedImportRow = {
      row_number: row.row_number,
      sheet_name: row.sheet_name,
      code: v.sense_id,
      secondary_code: v.word_code || null,
      level: v.level,
      topic: v.topic || "Giao tiếp",
      subtype: v.part_of_speech,
      primary_text: v.surface,
      reading_text: v.reading,
      meaning_vi: v.gloss_vi,
      search_text: buildSearchText([v.sense_id, v.word_code, v.surface, v.reading, v.gloss_vi, v.topic, v.example_ja, v.example_vi]),
      content_hash: computeContentHash([v.surface, v.reading, v.gloss_vi, v.part_of_speech]),
      data: {
        ...(v.placements ? { placements: v.placements } : {}),
        part_of_speech: v.part_of_speech,
        example_ja: v.example_ja,
        example_vi: v.example_vi,
        note_vi: v.note_vi,
      },
      audio_asset_id: v.audio_asset_id ?? null,
      image_asset_id: v.image_asset_id ?? null,
      source: v.source || "Tự biên soạn cho Hanami",
    };
    return {
      row_number: row.row_number,
      sheet_name: row.sheet_name,
      raw: row.raw,
      normalized,
      status: issues.some((i) => i.severity === "warning") ? "warning" : "valid",
      issues,
      duplicate: null,
    };
  }

  if (entityType === "kanji") {
    const code = normalizeCode(m.code);
    issues.push(...checkForcedDraftWarnings(m, row.row_number, row.sheet_name, code));
    const strokesRaw = (m.strokes ?? "").trim();
    const strokes = strokesRaw === "" ? null : Number(strokesRaw);
    const parsed = kanjiRowSchema.safeParse({
      code,
      character: m.character ?? "",
      han_viet: m.han_viet ?? "",
      meaning_vi: m.meaning_vi ?? "",
      on_readings: m.on_readings ?? "",
      kun_readings: m.kun_readings ?? "",
      strokes: strokes !== null && Number.isNaN(strokes) ? -1 : strokes,
      radical: m.radical ?? "",
      level: levelUpper,
      example_word: m.example_word ?? "",
      example_reading: m.example_reading ?? "",
      example_meaning_vi: m.example_meaning_vi ?? "",
      mnemonic_vi: m.mnemonic_vi ?? "",
      source: m.source || "Tự biên soạn cho Hanami",
    });
    if (!parsed.success) {
      for (const zErr of parsed.error.issues) {
        const col = String(zErr.path[0] ?? "row");
        issues.push({
          sheet: row.sheet_name,
          row: row.row_number,
          column: col,
          code,
          value: m[col],
          severity: "error",
          reason_vi: `Dòng ${row.row_number} · ${col}: ${zErr.message}`,
          guidance_vi: guidanceForField(col, zErr.message),
        });
      }
      return { row_number: row.row_number, sheet_name: row.sheet_name, raw: row.raw, normalized: null, status: "error", issues, duplicate: null };
    }
    const k = parsed.data;
    const ons = splitMultiValue(k.on_readings);
    const kuns = splitMultiValue(k.kun_readings);
    const normalized: NormalizedImportRow = {
      row_number: row.row_number,
      sheet_name: row.sheet_name,
      code: k.code,
      secondary_code: null,
      level: k.level,
      topic: "Kanji",
      subtype: k.han_viet || null,
      primary_text: k.character,
      reading_text: [k.han_viet, ...ons, ...kuns].filter(Boolean).join(" · ") || null,
      meaning_vi: k.meaning_vi,
      search_text: buildSearchText([k.code, k.character, k.han_viet, k.meaning_vi, ...ons, ...kuns, k.example_word, k.example_meaning_vi]),
      content_hash: computeContentHash([k.character, [k.han_viet, ...ons, ...kuns].filter(Boolean).join(" · "), String(ons), String(kuns), k.meaning_vi]),
      data: {
        han_viet: k.han_viet,
        on_readings: ons,
        kun_readings: kuns,
        strokes: k.strokes ?? null,
        radical: k.radical,
        example_word: k.example_word,
        example_reading: k.example_reading,
        example_meaning_vi: k.example_meaning_vi,
        mnemonic_vi: k.mnemonic_vi,
      },
      audio_asset_id: null,
      image_asset_id: null,
      source: k.source || "Tự biên soạn cho Hanami",
    };
    return {
      row_number: row.row_number,
      sheet_name: row.sheet_name,
      raw: row.raw,
      normalized,
      status: issues.some((i) => i.severity === "warning") ? "warning" : "valid",
      issues,
      duplicate: null,
    };
  }

  if (entityType === "grammar") {
    const code = normalizeCode(m.code);
    issues.push(...checkForcedDraftWarnings(m, row.row_number, row.sheet_name, code));
    const parsed = grammarRowSchema.safeParse({
      code,
      pattern: m.pattern ?? "",
      formula: m.formula ?? "",
      explanation_vi: m.explanation_vi ?? "",
      usage_vi: m.usage_vi ?? "",
      context_vi: m.context_vi ?? "",
      note_vi: m.note_vi ?? "",
      level: levelUpper,
      topic: m.topic || "Ngữ pháp",
      example_ja: m.example_ja ?? "",
      example_vi: m.example_vi ?? "",
      source: m.source || "Tự biên soạn cho Hanami",
    });
    if (!parsed.success) {
      for (const zErr of parsed.error.issues) {
        const col = String(zErr.path[0] ?? "row");
        issues.push({
          sheet: row.sheet_name,
          row: row.row_number,
          column: col,
          code,
          value: m[col],
          severity: "error",
          reason_vi: `Dòng ${row.row_number} · ${col}: ${zErr.message}`,
          guidance_vi: guidanceForField(col, zErr.message),
        });
      }
      return { row_number: row.row_number, sheet_name: row.sheet_name, raw: row.raw, normalized: null, status: "error", issues, duplicate: null };
    }
    const g = parsed.data;
    const normalized: NormalizedImportRow = {
      row_number: row.row_number,
      sheet_name: row.sheet_name,
      code: g.code,
      secondary_code: null,
      level: g.level,
      topic: g.topic || "Ngữ pháp",
      subtype: null,
      primary_text: g.pattern,
      reading_text: g.formula,
      meaning_vi: g.explanation_vi,
      search_text: buildSearchText([g.code, g.pattern, g.formula, g.explanation_vi, g.context_vi, g.example_ja, g.example_vi, g.topic]),
      content_hash: computeContentHash([g.pattern, g.formula, g.explanation_vi]),
      data: {
        formula: g.formula,
        usage_vi: g.usage_vi,
        context_vi: g.context_vi,
        note_vi: g.note_vi,
        example_ja: g.example_ja,
        example_vi: g.example_vi,
      },
      audio_asset_id: null,
      image_asset_id: null,
      source: g.source || "Tự biên soạn cho Hanami",
    };
    return {
      row_number: row.row_number,
      sheet_name: row.sheet_name,
      raw: row.raw,
      normalized,
      status: issues.some((i) => i.severity === "warning") ? "warning" : "valid",
      issues,
      duplicate: null,
    };
  }

  if (entityType === "question") {
    const code = normalizeCode(m.code);
    issues.push(...checkForcedDraftWarnings(m, row.row_number, row.sheet_name, code));
    const parsed = questionRowSchema.safeParse({
      code,
      question_type: (m.question_type || "single_choice").trim().toLowerCase() === "particle" ? "particle" : "single_choice",
      skill: m.skill || "vocab",
      level: levelUpper,
      jlpt_group: (m.jlpt_group || "vocab").trim().toLowerCase(),
      topic: m.topic || "Tổng hợp",
      prompt: m.prompt ?? "",
      prompt_ja: m.prompt_ja ?? "",
      choice_a: m.choice_a ?? "",
      choice_b: m.choice_b ?? "",
      choice_c: m.choice_c ?? "",
      choice_d: m.choice_d ?? "",
      correct_option_id: (m.correct_option_id ?? "").trim().toUpperCase(),
      explanation_vi: m.explanation_vi ?? "",
      sense_id: m.sense_id ?? "",
      grammar_id: m.grammar_id ?? "",
      particle_sentence_ja: m.particle_sentence_ja ?? "",
      particle_sentence_vi: m.particle_sentence_vi ?? "",
      particle_role_vi: m.particle_role_vi ?? "",
      distractor_notes_raw: m.distractor_notes_raw ?? "",
      audio_asset_id: normalizeAsset(m.audio_asset_id),
      image_asset_id: normalizeAsset(m.image_asset_id),
      source: m.source || "Tự biên soạn cho Hanami",
    });
    if (!parsed.success) {
      for (const zErr of parsed.error.issues) {
        const col = String(zErr.path[0] ?? "row");
        issues.push({
          sheet: row.sheet_name,
          row: row.row_number,
          column: col,
          code,
          value: m[col],
          severity: "error",
          reason_vi: `Dòng ${row.row_number} · ${col}: ${zErr.message}`,
          guidance_vi: guidanceForField(col, zErr.message),
        });
      }
      return { row_number: row.row_number, sheet_name: row.sheet_name, raw: row.raw, normalized: null, status: "error", issues, duplicate: null };
    }
    const q = parsed.data;
    const choices: Record<string, string> = { A: q.choice_a, B: q.choice_b };
    if (q.choice_c) choices.C = q.choice_c;
    if (q.choice_d) choices.D = q.choice_d;
    const vals = Object.values(choices).map((x) => x.trim().toLowerCase());
    if (new Set(vals).size !== vals.length) {
      issues.push({
        sheet: row.sheet_name,
        row: row.row_number,
        column: "choices",
        code,
        severity: "error",
        reason_vi: `Dòng ${row.row_number} · Câu hỏi ${code} có phương án trả lời bị trùng nhau.`,
        guidance_vi: "Đảm bảo tất cả phương án A/B/C/D đều khác nhau.",
      });
    }
    if (!Object.hasOwn(choices, q.correct_option_id)) {
      issues.push({
        sheet: row.sheet_name,
        row: row.row_number,
        column: "correct_option_id",
        code,
        value: q.correct_option_id,
        severity: "error",
        reason_vi: `Dòng ${row.row_number} · Đáp án đúng "${q.correct_option_id}" không khớp với phương án nào có nội dung.`,
        guidance_vi: `Chọn một khóa hợp lệ trong: ${Object.keys(choices).join(", ")}.`,
      });
    }
    const distractorNotes = parseDistractorNotes(q.distractor_notes_raw);
    if (q.question_type === "particle") {
      if (!q.particle_sentence_ja || !q.particle_sentence_vi || !q.particle_role_vi) {
        issues.push({
          sheet: row.sheet_name,
          row: row.row_number,
          column: "particle_role_vi",
          code,
          severity: "error",
          reason_vi: `Dòng ${row.row_number} · Câu trợ từ ${code} thiếu câu hoàn chỉnh, nghĩa hoặc vai trò trợ từ đúng.`,
          guidance_vi: "Điền đủ particle_sentence_ja, particle_sentence_vi và particle_role_vi.",
        });
      }
      for (const k of Object.keys(choices)) {
        if (k !== q.correct_option_id && !distractorNotes[k]) {
          issues.push({
            sheet: row.sheet_name,
            row: row.row_number,
            column: "distractor_notes_raw",
            code,
            severity: "error",
            reason_vi: `Dòng ${row.row_number} · Câu trợ từ ${code} thiếu giải thích lý do phương án ${k} chưa phù hợp.`,
            guidance_vi: `Nhập theo dạng: ${k}: lý do chưa phù hợp | …`,
          });
        }
      }
    }
    if (issues.some((i) => i.severity === "error")) {
      return { row_number: row.row_number, sheet_name: row.sheet_name, raw: row.raw, normalized: null, status: "error", issues, duplicate: null };
    }
    const normalized: NormalizedImportRow = {
      row_number: row.row_number,
      sheet_name: row.sheet_name,
      code: q.code,
      secondary_code: q.sense_id || q.grammar_id || null,
      level: q.level,
      topic: q.topic || "Tổng hợp",
      subtype: q.question_type,
      primary_text: q.prompt,
      reading_text: q.prompt_ja || null,
      meaning_vi: q.explanation_vi,
      search_text: buildSearchText([q.code, q.prompt, q.prompt_ja, q.explanation_vi, q.topic, ...Object.values(choices)]),
      content_hash: computeContentHash([q.prompt, q.prompt_ja, JSON.stringify(choices), q.correct_option_id]),
      data: {
        question_type: q.question_type,
        skill: q.skill,
        jlpt_group: q.jlpt_group,
        choices,
        correct_option_id: q.correct_option_id,
        explanation_vi: q.explanation_vi,
        sense_id: q.sense_id || undefined,
        grammar_id: q.grammar_id || undefined,
        ...(q.question_type === "particle"
          ? {
              particle: {
                sentence_ja: q.particle_sentence_ja,
                sentence_vi: q.particle_sentence_vi,
                role_vi: q.particle_role_vi,
                distractor_notes_vi: distractorNotes,
              },
            }
          : {}),
      },
      audio_asset_id: q.audio_asset_id ?? null,
      image_asset_id: q.image_asset_id ?? null,
      source: q.source || "Tự biên soạn cho Hanami",
    };
    return {
      row_number: row.row_number,
      sheet_name: row.sheet_name,
      raw: row.raw,
      normalized,
      status: issues.some((i) => i.severity === "warning") ? "warning" : "valid",
      issues,
      duplicate: null,
    };
  }

  // dialogue
  const dlgCode = normalizeCode(m.dialogue_code);
  const lineCode = normalizeCode(m.line_code);
  const composedCode =
    lineCode && dlgCode && !lineCode.toLowerCase().startsWith(dlgCode.toLowerCase()) && !lineCode.includes("-")
      ? `${dlgCode}-${lineCode}`
      : lineCode || dlgCode;
  issues.push(...checkForcedDraftWarnings(m, row.row_number, row.sheet_name, composedCode));
  const parsed = dialogueRowSchema.safeParse({
    dialogue_code: dlgCode,
    line_code: composedCode,
    sort_order: Math.max(1, Number(m.sort_order) || 1),
    speaker_vi: m.speaker_vi ?? "",
    ja: m.ja ?? "",
    reading: m.reading ?? "",
    vi: m.vi ?? "",
    audio_asset_id: normalizeAsset(m.audio_asset_id),
    related_vocab: m.related_vocab ?? "",
    level: levelUpper || "N5",
    topic: m.topic || "Giao tiếp",
    source: m.source || "Tự biên soạn cho Hanami",
  });
  if (!parsed.success) {
    for (const zErr of parsed.error.issues) {
      const col = String(zErr.path[0] ?? "row");
      issues.push({
        sheet: row.sheet_name,
        row: row.row_number,
        column: col,
        code: composedCode,
        value: m[col],
        severity: "error",
        reason_vi: `Dòng ${row.row_number} · ${col}: ${zErr.message}`,
        guidance_vi: guidanceForField(col, zErr.message),
      });
    }
    return { row_number: row.row_number, sheet_name: row.sheet_name, raw: row.raw, normalized: null, status: "error", issues, duplicate: null };
  }
  const d = parsed.data;
  const normalized: NormalizedImportRow = {
    row_number: row.row_number,
    sheet_name: row.sheet_name,
    code: d.line_code,
    secondary_code: d.dialogue_code,
    level: d.level || "N5",
    topic: d.topic || "Giao tiếp",
    subtype: null,
    primary_text: d.ja,
    reading_text: d.reading || null,
    meaning_vi: d.vi,
    search_text: buildSearchText([d.dialogue_code, d.line_code, d.speaker_vi, d.ja, d.reading, d.vi, d.topic]),
    content_hash: computeContentHash([d.ja, d.speaker_vi, d.vi]),
    data: {
      speaker_vi: d.speaker_vi,
      sort_order: d.sort_order,
      related_vocab: splitMultiValue(d.related_vocab),
    },
    audio_asset_id: d.audio_asset_id ?? null,
    image_asset_id: null,
    source: d.source || "Tự biên soạn cho Hanami",
  };
  return {
    row_number: row.row_number,
    sheet_name: row.sheet_name,
    raw: row.raw,
    normalized,
    status: issues.some((i) => i.severity === "warning") ? "warning" : "valid",
    issues,
    duplicate: null,
  };
}

export function validateLessonPackages(packages: unknown[]): {
  ok: boolean;
  lessons: unknown[];
  issues: ValidationIssue[];
} {
  const pkg = parsePackage(packages);
  if ("error" in pkg) {
    return {
      ok: false,
      lessons: [],
      issues: [
        {
          sheet: "BaiHoc",
          row: 1,
          column: "lesson",
          code: "",
          severity: "error",
          reason_vi: pkg.error,
          guidance_vi: "Kiểm tra liên kết mã bài học, câu thoại, từ vựng, ngữ pháp và câu hỏi giữa các sheet.",
        },
      ],
    };
  }
  const issues: ValidationIssue[] = [];
  const sanitized = pkg.lessons.map((lesson, idx) => {
    if (lesson.rights_status !== "pending_editor_review") {
      issues.push({
        sheet: "BaiHoc",
        row: idx + 2,
        column: "rights_status",
        code: lesson.id,
        severity: "warning",
        reason_vi: `Bài ${lesson.id}: đã đặt lại chờ xác nhận quyền sử dụng (pending_editor_review).`,
        guidance_vi: "Biên tập viên xác nhận quyền sử dụng sau khi kiểm duyệt thực tế.",
      });
    }
    return { ...lesson, status: "draft" as const, rights_status: "pending_editor_review" as const };
  });
  return { ok: true, lessons: sanitized, issues };
}

export function summarizeValidatedRows(rows: ValidatedImportRow[]) {
  let valid = 0;
  let error = 0;
  let warning = 0;
  let dupInFile = 0;
  let dupInDb = 0;
  let skipped = 0;
  let willCreate = 0;
  const willUpdate = 0;

  for (const r of rows) {
    if (r.status === "skipped") {
      skipped++;
      continue;
    }
    if (r.status === "error") {
      error++;
      continue;
    }
    if (r.issues.some((i) => i.severity === "warning")) warning++;
    if (r.duplicate) {
      if (r.duplicate.scope === "file") dupInFile++;
      else dupInDb++;
      if (r.duplicate.kind === "exact_code" || r.duplicate.kind === "exact_content" || r.normalized?.expected_item_id) skipped++;
      else if (r.duplicate.kind === "same_surface_diff_reading" || r.duplicate.kind === "same_reading_diff_meaning") {
        willCreate++;
      }
    } else {
      valid++;
      willCreate++;
    }
  }
  return {
    total: rows.length,
    valid,
    error,
    warning,
    duplicate_in_file: dupInFile,
    duplicate_in_db: dupInDb,
    skipped,
    will_create: willCreate,
    will_update: willUpdate,
  };
}

export type ValidationSummary = ReturnType<typeof summarizeValidatedRows>;
export type { ImportEntityType };
