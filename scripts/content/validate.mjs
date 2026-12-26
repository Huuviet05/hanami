#!/usr/bin/env node
/**
 * Hanami · Content validation and publish-readiness reporter.
 * Reuses src/features/content/{parse-json,schema}.ts and mirrors
 * `hanami_private.blockers(doc)` 1-to-1 so editors catch errors before import.
 *
 * Guarantees:
 * - Never returns publish_ready=true while referenced media files are unverified.
 * - Verifies regular file, size limits, and magic bytes matching file extension when --media-dir is supplied.
 */
import { closeSync, existsSync, openSync, readdirSync, readFileSync, readSync, statSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { checkLessonAudio } from "./lesson-audio.mjs";
import { parseJson } from "../../src/features/content/parse-json.ts";
import { parsePackage } from "../../src/features/content/schema.ts";

const REQUIRED_GRAMMAR_KEYS = ["formula", "context_vi", "note_vi", "example_ja", "example_vi"];
const AUDIO_MAX_BYTES = 8 * 1024 * 1024;
const MEDIA_MAX_BYTES = 4 * 1024 * 1024;
const MIN_MEDIA_BYTES = 12;

function readHeadBytes(filePath, count = 12) {
  const fd = openSync(filePath, "r");
  try {
    const buf = Buffer.alloc(count);
    const read = readSync(fd, buf, 0, count, 0);
    return buf.subarray(0, read);
  } finally {
    closeSync(fd);
  }
}

function matchesMagicBytes(ext, head) {
  if (head.length < 12) return false;
  const ascii = head.toString("ascii");
  if (ext === "wav") return ascii.startsWith("RIFF") && ascii.slice(8, 12) === "WAVE";
  if (ext === "mp3") return ascii.startsWith("ID3") || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0);
  if (ext === "png") {
    return (
      head[0] === 0x89 &&
      head[1] === 0x50 &&
      head[2] === 0x4e &&
      head[3] === 0x47 &&
      head[4] === 0x0d &&
      head[5] === 0x0a &&
      head[6] === 0x1a &&
      head[7] === 0x0a
    );
  }
  if (ext === "jpg" || ext === "jpeg") return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  if (ext === "webp") return ascii.startsWith("RIFF") && ascii.slice(8, 12) === "WEBP";
  return false;
}

function inspectAssetFile(mediaDir, bucket, assetId) {
  if (!mediaDir) return { state: "unverified" };
  const ext = assetId.split(".").pop()?.toLowerCase() ?? "";
  const maxBytes = bucket === "lesson-audio" ? AUDIO_MAX_BYTES : MEDIA_MAX_BYTES;
  const candidates = [join(mediaDir, bucket, assetId), join(mediaDir, assetId)];
  const found = candidates.find((p) => existsSync(p));
  if (!found) {
    return { state: "missing", reason: `Không tìm thấy tệp ${assetId} trong ${bucket}.` };
  }
  let info;
  try {
    info = statSync(found);
  } catch {
    return { state: "invalid", reason: `Không đọc được thông tin tệp ${assetId}.` };
  }
  if (!info.isFile()) {
    return { state: "invalid", reason: `Đường dẫn ${assetId} không phải tệp thường.` };
  }
  if (info.size === 0) {
    return { state: "invalid", reason: `Tệp ${assetId} đang rỗng (0 byte).` };
  }
  if (info.size < MIN_MEDIA_BYTES) {
    return { state: "invalid", reason: `Tệp ${assetId} quá nhỏ (${info.size} byte < ${MIN_MEDIA_BYTES} byte).` };
  }
  if (info.size > maxBytes) {
    const limitMb = Math.round(maxBytes / (1024 * 1024));
    return {
      state: "invalid",
      reason: `Tệp ${assetId} vượt giới hạn ${limitMb} MB (${(info.size / (1024 * 1024)).toFixed(2)} MB).`,
    };
  }
  let head;
  try {
    head = readHeadBytes(found, 12);
  } catch {
    return { state: "invalid", reason: `Không đọc được header nhị phân của tệp ${assetId}.` };
  }
  if (!matchesMagicBytes(ext, head)) {
    return { state: "invalid", reason: `Nội dung tệp ${assetId} không khớp định dạng .${ext}.` };
  }
  return { state: "verified", size: info.size };
}

function classifyLessonStatus({
  structureValid,
  linksValid,
  mediaStatus,
  grammarComplete,
  rightsApproved,
  hasBlockers,
}) {
  if (!structureValid || !linksValid) {
    return { code: "invalid_structure", label: "Lỗi cấu trúc hoặc liên kết" };
  }
  if (mediaStatus === "missing_or_invalid") {
    return { code: "missing_media", label: "Thiếu hoặc sai tệp tài nguyên" };
  }
  if (mediaStatus === "unverified") {
    return { code: "unverified_media", label: "Chưa xác minh tệp tài nguyên" };
  }
  if (!grammarComplete) {
    return { code: "missing_grammar_fields", label: "Thiếu trường ngữ pháp bắt buộc" };
  }
  if (!rightsApproved) {
    return { code: "pending_rights", label: "Chờ xác nhận quyền sử dụng" };
  }
  if (hasBlockers) {
    return { code: "missing_media", label: "Còn điều kiện chặn xuất bản" };
  }
  return { code: "ready_to_publish", label: "Đủ điều kiện kỹ thuật để xuất bản" };
}

function emptySummary() {
  return {
    lessons: 0,
    dialogue_lines: 0,
    vocabulary: 0,
    grammar: 0,
    questions: 0,
    audio_refs: 0,
    image_refs: 0,
    missing_audio: 0,
    unverified_assets: 0,
    publish_ready_count: 0,
  };
}

/**
 * Pure analyzer for one JSON text string.
 * Returns structured readiness flags and never sets publish_ready=true while assets are unverified.
 */
export function analyzeContentFile(rawText, { file = "package.json", mediaDir = null } = {}) {
  const errors = [];
  const blockers = [];
  const warnings = [];
  const unverifiedAssets = [];

  const parsed = parseJson(rawText);
  if ("error" in parsed) {
    errors.push(parsed.error);
    return {
      ok: false,
      structure_valid: false,
      links_valid: false,
      rights_approved: false,
      media_status: "missing_or_invalid",
      unverified_assets: [],
      status_code: "invalid_structure",
      status_label_vi: "Lỗi cấu trúc JSON",
      publish_ready: false,
      file,
      lessons: [],
      errors,
      blockers,
      warnings,
      summary: emptySummary(),
    };
  }

  const pkg = parsePackage(parsed.data);
  if ("error" in pkg) {
    errors.push(pkg.error);
    const isLinkErr = /không khớp|không tồn tại|thiếu lý do/.test(pkg.error);
    return {
      ok: false,
      structure_valid: isLinkErr,
      links_valid: !isLinkErr,
      rights_approved: false,
      media_status: "missing_or_invalid",
      unverified_assets: [],
      status_code: "invalid_structure",
      status_label_vi: isLinkErr ? "Sai liên kết thực thể" : "Lỗi schema học liệu",
      publish_ready: false,
      file,
      lessons: [],
      errors,
      blockers,
      warnings,
      summary: emptySummary(),
    };
  }

  const lessonReports = [];
  const summary = emptySummary();
  summary.lessons = pkg.lessons.length;

  for (const lesson of pkg.lessons) {
    const lessonBlockers = [];
    const lessonWarnings = [];
    const lessonUnverified = [];
    let hasMissingOrInvalidMedia = false;
    let missingAudio = 0;
    let grammarComplete = true;

    summary.dialogue_lines += lesson.dialogue.length;
    summary.vocabulary += lesson.vocabulary.length;
    summary.grammar += lesson.grammar.length;
    summary.questions += lesson.quiz.questions.length;

    const rightsApproved = lesson.rights_status === "approved";
    if (!rightsApproved) {
      lessonBlockers.push("Chưa xác nhận quyền sử dụng.");
    }

    for (const line of lesson.dialogue) {
      if (!line.audio_asset_id) {
        hasMissingOrInvalidMedia = true;
        missingAudio++;
        lessonBlockers.push(`Thiếu âm thanh ở ${line.id}.`);
      } else {
        summary.audio_refs += 1;
        const assetCheck = inspectAssetFile(mediaDir, "lesson-audio", line.audio_asset_id);
        if (assetCheck.state === "unverified") {
          lessonUnverified.push(`lesson-audio/${line.audio_asset_id}`);
        } else if (assetCheck.state !== "verified") {
          hasMissingOrInvalidMedia = true;
          missingAudio++;
          lessonBlockers.push(`${assetCheck.reason} (câu ${line.id}).`);
        }
      }
      if (line.terms.length === 0) {
        lessonWarnings.push(`Câu ${line.id} chưa gắn từ vựng tương tác.`);
      }
    }

    summary.missing_audio += missingAudio;
    for (const item of lesson.grammar) {
      const missingKeys = REQUIRED_GRAMMAR_KEYS.filter(
        (key) => typeof item[key] !== "string" || !item[key].trim(),
      );
      if (missingKeys.length > 0) {
        grammarComplete = false;
        lessonBlockers.push(
          `Bổ sung cấu trúc, ngữ cảnh, lưu ý và ví dụ song ngữ cho ${item.id}.`,
        );
      }
    }

    if (!lesson.topic) {
      lessonWarnings.push("Chưa gắn chủ đề (topic) cho bài học.");
    }

    for (const q of lesson.quiz.questions) {
      if (q.audio_asset_id) {
        summary.audio_refs += 1;
        const assetCheck = inspectAssetFile(mediaDir, "lesson-audio", q.audio_asset_id);
        if (assetCheck.state === "unverified") {
          lessonUnverified.push(`lesson-audio/${q.audio_asset_id}`);
        } else if (assetCheck.state !== "verified") {
          hasMissingOrInvalidMedia = true;
          lessonBlockers.push(`${assetCheck.reason} (câu hỏi ${q.id}).`);
        }
      }
      if (q.image_asset_id) {
        summary.image_refs += 1;
        const assetCheck = inspectAssetFile(mediaDir, "lesson-media", q.image_asset_id);
        if (assetCheck.state === "unverified") {
          lessonUnverified.push(`lesson-media/${q.image_asset_id}`);
        } else if (assetCheck.state !== "verified") {
          hasMissingOrInvalidMedia = true;
          lessonBlockers.push(`${assetCheck.reason} (câu hỏi ${q.id}).`);
        }
      }
      if (!q.topic) lessonWarnings.push(`Câu ${q.id} chưa có topic.`);
      if (!q.jlpt_group) lessonWarnings.push(`Câu ${q.id} chưa có jlpt_group.`);
    }

    const uniqueUnverified = [...new Set(lessonUnverified)];
    if (uniqueUnverified.length > 0) {
      lessonBlockers.push(
        `Chưa xác minh tệp tài nguyên thực tế (truyền --media-dir=<thư mục> để kiểm tra định dạng và dung lượng): ${uniqueUnverified.join(", ")}.`,
      );
      unverifiedAssets.push(...uniqueUnverified);
      summary.unverified_assets += uniqueUnverified.length;
    }

    const mediaStatus = hasMissingOrInvalidMedia
      ? "missing_or_invalid"
      : uniqueUnverified.length > 0
        ? "unverified"
        : "verified";
    const publishReady =
      rightsApproved && mediaStatus === "verified" && grammarComplete && lessonBlockers.length === 0;
    if (publishReady) summary.publish_ready_count += 1;

    const status = classifyLessonStatus({
      structureValid: true,
      linksValid: true,
      mediaStatus,
      grammarComplete,
      rightsApproved,
      hasBlockers: lessonBlockers.length > 0,
    });

    for (const b of lessonBlockers) blockers.push(`${lesson.id}: ${b}`);
    for (const w of lessonWarnings) warnings.push(`${lesson.id}: ${w}`);
    lessonReports.push({
      id: lesson.id,
      revision: lesson.revision,
      title_vi: lesson.title_vi,
      topic: lesson.topic ?? "Giao tiếp",
      level: lesson.level,
      status: lesson.status,
      rights_status: lesson.rights_status,
      structure_valid: true,
      links_valid: true,
      rights_approved: rightsApproved,
      grammar_complete: grammarComplete,
      media_status: mediaStatus,
      unverified_assets: uniqueUnverified,
      status_code: status.code,
      status_label_vi: status.label,
      counts: {
        dialogue: lesson.dialogue.length,
        vocabulary: lesson.vocabulary.length,
        grammar: lesson.grammar.length,
        questions: lesson.quiz.questions.length,
        pass_min_correct: lesson.quiz.pass_min_correct,
        missing_audio: missingAudio,
      },
      publish_ready: publishReady,
      blockers: lessonBlockers,
      warnings: lessonWarnings,
    });
  }

  const allVerified = lessonReports.every((r) => r.media_status === "verified");
  const anyMissing = lessonReports.some((r) => r.media_status === "missing_or_invalid");
  const overallMediaStatus = anyMissing
    ? "missing_or_invalid"
    : allVerified
      ? "verified"
      : "unverified";
  const overallStatus = classifyLessonStatus({
    structureValid: true,
    linksValid: true,
    mediaStatus: overallMediaStatus,
    grammarComplete: lessonReports.every((r) => r.grammar_complete),
    rightsApproved: lessonReports.every((r) => r.rights_approved),
    hasBlockers: blockers.length > 0,
  });

  return {
    ok: true,
    structure_valid: true,
    links_valid: true,
    rights_approved: lessonReports.every((r) => r.rights_approved),
    media_status: overallMediaStatus,
    unverified_assets: [...new Set(unverifiedAssets)],
    status_code: overallStatus.code,
    status_label_vi: overallStatus.label,
    publish_ready: blockers.length === 0 && overallMediaStatus === "verified",
    file,
    lessons: lessonReports,
    errors,
    blockers,
    warnings,
    summary,
  };
}

/**
 * Validates every *.json file in a directory (e.g. `seed/`).
 * Detects cross-file duplicate (lesson.id, revision) as errors and shared sense_id as warnings.
 */
export function analyzeContentDirectory(dirPath, { mediaDir = null, audioLevel = null } = {}) {
  const lessons = [];
  const files = readdirSync(dirPath)
    .filter((f) => f.endsWith(".json"))
    .sort((a, b) => a.localeCompare(b));

  const reports = [];
  const errors = [];
  const blockers = [];
  const warnings = [];
  const summary = emptySummary();
  const seenLessonRev = new Map();
  const seenSenseIds = new Map();

  for (const file of files) {
    const raw = readFileSync(join(dirPath, file), "utf8");
    const report = analyzeContentFile(raw, { file, mediaDir });
    reports.push(report);
    summary.lessons += report.summary.lessons;
    summary.dialogue_lines += report.summary.dialogue_lines;
    summary.vocabulary += report.summary.vocabulary;
    summary.grammar += report.summary.grammar;
    summary.questions += report.summary.questions;
    summary.audio_refs += report.summary.audio_refs;
    summary.image_refs += report.summary.image_refs;
    summary.missing_audio += report.summary.missing_audio;
    summary.unverified_assets += report.summary.unverified_assets;
    summary.publish_ready_count += report.summary.publish_ready_count;

    for (const e of report.errors) errors.push(`${file}: ${e}`);
    for (const b of report.blockers) blockers.push(b);
    for (const w of report.warnings) warnings.push(w);

    if (report.ok) {
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of list) {
        lessons.push(item);
        const key = `${item.id}@${item.revision}`;
        if (seenLessonRev.has(key)) {
          errors.push(`Trùng mã bài và phiên bản ${key} giữa ${seenLessonRev.get(key)} và ${file}.`);
        } else {
          seenLessonRev.set(key, file);
        }
        for (const v of item.vocabulary ?? []) {
          if (seenSenseIds.has(v.sense_id)) {
            warnings.push(
              `Mã từ ${v.sense_id} xuất hiện lặp lại giữa ${seenSenseIds.get(v.sense_id)} và ${file}.`,
            );
          } else {
            seenSenseIds.set(v.sense_id, file);
          }
        }
      }
    }
  }

  if (audioLevel && mediaDir) errors.push(...checkLessonAudio(mediaDir, lessons, audioLevel));
  return {
    ok: errors.length === 0,
    publish_ready: errors.length === 0 && blockers.length === 0 && reports.length > 0 && reports.every((r) => r.publish_ready),
    directory: dirPath,
    file_count: files.length,
    lessons: reports.flatMap((r) => r.lessons),
    files: reports,
    errors,
    blockers,
    warnings,
    summary,
  };
}

function formatSingleReport(report) {
  const lines = [
    `Tệp: ${report.file}`,
    `Cấu trúc JSON & Schema: ${report.structure_valid ? "HỢP LỆ" : "LỖI"}`,
    `Liên kết thực thể: ${report.links_valid ? "HỢP LỆ" : "LỖI"}`,
    `Tài nguyên media: ${
      report.media_status === "verified"
        ? "ĐÃ XÁC MINH"
        : report.media_status === "unverified"
          ? "CHƯA XÁC MINH"
          : "THIẾU HOẶC SAI ĐỊNH DẠNG"
    }`,
    `Quyền sử dụng: ${report.rights_approved ? "ĐÃ XÁC NHẬN" : "CHỜ XÁC NHẬN"}`,
    `Trạng thái: ${report.status_label_vi}`,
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

function formatDirectoryReport(report) {
  const lines = [
    `Thư mục: ${report.directory} (${report.file_count} tệp JSON)`,
    `Cấu trúc toàn bộ: ${report.ok ? "HỢP LỆ" : "CÓ LỖI"}`,
    `Sẵn sàng xuất bản: ${report.publish_ready ? "CÓ" : `CHƯA (${report.summary.publish_ready_count}/${report.summary.lessons} bài đủ điều kiện)`}`,
    `Tổng hợp: ${report.summary.lessons} bài · ${report.summary.dialogue_lines} câu thoại · ${report.summary.vocabulary} từ vựng · ${report.summary.grammar} ngữ pháp · ${report.summary.questions} câu hỏi · Thiếu âm thanh: ${report.summary.missing_audio}`,
    "",
    "Chi tiết từng bài:",
    ...report.lessons.map(
      (l) =>
        `  - ${l.id} (${l.title_vi}) · ${l.counts.dialogue} thoại / ${l.counts.vocabulary} từ / ${l.counts.grammar} ngữ pháp / ${l.counts.questions} câu · ${l.status_label_vi}`,
    ),
  ];
  if (report.errors.length) {
    lines.push("", "Lỗi dữ liệu:");
    for (const e of report.errors) lines.push(`  - ${e}`);
  }
  if (report.warnings.length) {
    lines.push("", "Lưu ý hoàn thiện:");
    for (const w of report.warnings) lines.push(`  - ${w}`);
  }
  return lines.join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const mode = args[0] ?? "validate";
  const strict = args.includes("--strict");
  const asJson = args.includes("--json");
  const mediaArg = args.find((a) => a.startsWith("--media-dir="))?.slice(12) ?? null;
  const positional = args.filter(
    (a) => !a.startsWith("--") && !["validate", "report", "validate-all", "report-all"].includes(a),
  );
  const mediaDir = mediaArg ? resolve(mediaArg) : null;

  try {
    if (mode === "validate-all" || mode === "report-all") {
      const targetDir = positional[0] ? resolve(positional[0]) : resolve("seed");
      const audioLevel = targetDir === resolve("seed") ? "N5" : targetDir === resolve("seed/n3") ? "N3" : null;
      const report = analyzeContentDirectory(targetDir, { mediaDir: mediaDir ?? (audioLevel ? join(targetDir, "media") : null), audioLevel });
      console.log(asJson ? JSON.stringify(report, null, 2) : formatDirectoryReport(report));
      process.exitCode = !report.ok || (strict && !report.publish_ready) ? 1 : 0;
    } else {
      const target = positional[0] ? resolve(positional[0]) : resolve("seed/LES-N5-001.json");
      const raw = readFileSync(target, "utf8");
      const report = analyzeContentFile(raw, { file: basename(target), mediaDir });
      console.log(asJson ? JSON.stringify(report, null, 2) : formatSingleReport(report));
      process.exitCode = !report.ok || (strict && !report.publish_ready) ? 1 : 0;
    }
  } catch {
    console.error(JSON.stringify({ ok: false, message: "Không đọc được tệp hoặc thư mục học liệu đầu vào." }));
    process.exitCode = 1;
  }
}
