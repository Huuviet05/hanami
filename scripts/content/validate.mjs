#!/usr/bin/env node
/**
 * Hanami · Content validation and publish-readiness reporter.
 * Reuses src/features/content/{parse-json,schema}.ts and mirrors
 * `hanami_private.blockers(doc)` 1-to-1 so editors catch errors before import.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseJson } from "../../src/features/content/parse-json.ts";
import { parsePackage } from "../../src/features/content/schema.ts";

const REQUIRED_GRAMMAR_KEYS = ["formula", "context_vi", "note_vi", "example_ja", "example_vi"];

function hasNonEmptyFile(mediaDir, bucket, assetId) {
  if (!mediaDir) return null;
  const candidates = [join(mediaDir, bucket, assetId), join(mediaDir, assetId)];
  for (const file of candidates) {
    if (existsSync(file)) {
      try {
        return statSync(file).size > 0;
      } catch {
        return false;
      }
    }
  }
  return false;
}

/**
 * Pure analyzer for one JSON text string.
 * Returns { ok, publish_ready, file, lessons, errors, blockers, warnings, summary }.
 */
export function analyzeContentFile(rawText, { file = "package.json", mediaDir = null } = {}) {
  const errors = [];
  const blockers = [];
  const warnings = [];

  const parsed = parseJson(rawText);
  if ("error" in parsed) {
    errors.push(parsed.error);
    return {
      ok: false,
      publish_ready: false,
      file,
      lessons: [],
      errors,
      blockers,
      warnings,
      summary: { lessons: 0, dialogue_lines: 0, vocabulary: 0, grammar: 0, questions: 0, audio_refs: 0, image_refs: 0 },
    };
  }

  const pkg = parsePackage(parsed.data);
  if ("error" in pkg) {
    errors.push(pkg.error);
    return {
      ok: false,
      publish_ready: false,
      file,
      lessons: [],
      errors,
      blockers,
      warnings,
      summary: { lessons: 0, dialogue_lines: 0, vocabulary: 0, grammar: 0, questions: 0, audio_refs: 0, image_refs: 0 },
    };
  }

  const lessonReports = [];
  const summary = {
    lessons: pkg.lessons.length,
    dialogue_lines: 0,
    vocabulary: 0,
    grammar: 0,
    questions: 0,
    audio_refs: 0,
    image_refs: 0,
  };

  for (const lesson of pkg.lessons) {
    const lessonBlockers = [];
    const lessonWarnings = [];
    summary.dialogue_lines += lesson.dialogue.length;
    summary.vocabulary += lesson.vocabulary.length;
    summary.grammar += lesson.grammar.length;
    summary.questions += lesson.quiz.questions.length;

    // 1. Rights check (mirrors hanami_private.blockers)
    if (lesson.rights_status !== "approved") {
      lessonBlockers.push("Chưa xác nhận quyền sử dụng.");
    }

    // 2. Dialogue audio & linked terms
    for (const line of lesson.dialogue) {
      if (!line.audio_asset_id) {
        lessonBlockers.push(`Thiếu âm thanh ở ${line.id}.`);
      } else {
        summary.audio_refs += 1;
        const found = hasNonEmptyFile(mediaDir, "lesson-audio", line.audio_asset_id);
        if (found === false) {
          lessonBlockers.push(`Không tìm thấy tệp âm thanh ${line.audio_asset_id} cho ${line.id}.`);
        }
      }
      if (line.terms.length === 0) {
        lessonWarnings.push(`Câu ${line.id} chưa gắn từ vựng tương tác.`);
      }
    }

    // 3. Grammar completeness (mirrors hanami_private.blockers)
    for (const item of lesson.grammar) {
      const missingKeys = REQUIRED_GRAMMAR_KEYS.filter(
        (key) => typeof item[key] !== "string" || !item[key].trim(),
      );
      if (missingKeys.length > 0) {
        lessonBlockers.push(
          `Bổ sung cấu trúc, ngữ cảnh, lưu ý và ví dụ song ngữ cho ${item.id}.`,
        );
      }
    }

    // 4. Quiz media & metadata enrichment checks
    if (!lesson.topic) {
      lessonWarnings.push("Chưa gắn chủ đề (topic) cho bài học.");
    }
    for (const q of lesson.quiz.questions) {
      if (q.audio_asset_id) {
        summary.audio_refs += 1;
        const found = hasNonEmptyFile(mediaDir, "lesson-audio", q.audio_asset_id);
        if (found === false) {
          lessonBlockers.push(`Không tìm thấy tệp âm thanh ${q.audio_asset_id} cho câu ${q.id}.`);
        }
      }
      if (q.image_asset_id) {
        summary.image_refs += 1;
        const found = hasNonEmptyFile(mediaDir, "lesson-media", q.image_asset_id);
        if (found === false) {
          lessonBlockers.push(`Không tìm thấy tệp hình ảnh ${q.image_asset_id} cho câu ${q.id}.`);
        }
      }
      if (!q.topic) lessonWarnings.push(`Câu ${q.id} chưa có topic.`);
      if (!q.jlpt_group) lessonWarnings.push(`Câu ${q.id} chưa có jlpt_group.`);
    }

    for (const b of lessonBlockers) blockers.push(`${lesson.id}: ${b}`);
    for (const w of lessonWarnings) warnings.push(`${lesson.id}: ${w}`);
    lessonReports.push({
      id: lesson.id,
      revision: lesson.revision,
      title_vi: lesson.title_vi,
      level: lesson.level,
      status: lesson.status,
      rights_status: lesson.rights_status,
      counts: {
        dialogue: lesson.dialogue.length,
        vocabulary: lesson.vocabulary.length,
        grammar: lesson.grammar.length,
        questions: lesson.quiz.questions.length,
        pass_min_correct: lesson.quiz.pass_min_correct,
      },
      publish_ready: lessonBlockers.length === 0,
      blockers: lessonBlockers,
      warnings: lessonWarnings,
    });
  }

  return {
    ok: true,
    publish_ready: blockers.length === 0,
    file,
    lessons: lessonReports,
    errors,
    blockers,
    warnings,
    summary,
  };
}

function formatTextReport(report) {
  const lines = [
    `Tệp: ${report.file}`,
    `Cấu trúc JSON & Schema: ${report.ok ? "HỢP LỆ" : "LỖI"}`,
    `Sẵn sàng xuất bản: ${report.publish_ready ? "CÓ" : "CHƯA (còn điều kiện chặn)"}`,
    `Thống kê: ${report.summary.lessons} bài · ${report.summary.dialogue_lines} câu thoại · ${report.summary.vocabulary} từ vựng · ${report.summary.grammar} ngữ pháp · ${report.summary.questions} câu hỏi`,
  ];
  if (report.errors.length) {
    lines.push("", "Lỗi dữ liệu:");
    for (const e of report.errors) lines.push(`  - ${e}`);
  }
  if (report.blockers.length) {
    lines.push("", "Điều kiện chặn xuất bản:");
    for (const b of report.blockers) lines.push(`  - ${b}`);
  }
  if (report.warnings.length) {
    lines.push("", "Lưu ý hoàn thiện:");
    for (const w of report.warnings) lines.push(`  - ${w}`);
  }
  return lines.join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const mode = args[0] === "report" ? "report" : "validate";
  const strict = args.includes("--strict");
  const asJson = args.includes("--json");
  const mediaArg = args.find((a) => a.startsWith("--media-dir="))?.slice(12) ?? null;
  const positional = args.filter((a) => !a.startsWith("--") && a !== "validate" && a !== "report");
  const target = positional[0] ? resolve(positional[0]) : resolve("seed/LES-N5-001.json");

  try {
    const raw = readFileSync(target, "utf8");
    const report = analyzeContentFile(raw, {
      file: basename(target),
      mediaDir: mediaArg ? resolve(mediaArg) : null,
    });
    if (asJson) {
      console.log(JSON.stringify(report, null, 2));
    } else if (mode === "report") {
      console.log(formatTextReport(report));
    } else {
      console.log(formatTextReport(report));
    }
    const failed = !report.ok || (strict && !report.publish_ready);
    process.exitCode = failed ? 1 : 0;
  } catch {
    console.error(JSON.stringify({ ok: false, message: "Không đọc được tệp học liệu đầu vào." }));
    process.exitCode = 1;
  }
}
