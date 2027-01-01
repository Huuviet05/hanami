#!/usr/bin/env node
/**
 * Hanami OPS-06 · Backup manifest verification utility.
 * Reads a backup JSON manifest (never committed to git, never prints PII)
 * and verifies SHA-256 checksum, required table groups, and freshness (<= 24h).
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const REQUIRED_TABLES = [
  "profiles",
  "lesson_revisions",
  "question_revisions",
  "attempts",
  "attempt_items",
  "cards",
  "notes",
  "decks",
  "review_log",
  "mistakes",
  "mistake_events",
  "active_days",
  "deletion_requests",
  "content_reports",
  "content_audit_log",
  "content_items",
  "content_item_revisions",
  "lesson_content_links",
  "import_batches",
  "import_batch_items",
  "import_mapping_presets",
];

/**
 * Pure verification helper (reused by unit tests).
 */
export function verifyBackupManifest(manifest, payloadBuffer = null, nowMs = Date.now()) {
  const errors = [];
  if (!manifest || typeof manifest !== "object") {
    return { ok: false, errors: ["Manifest không hợp lệ."] };
  }
  if (typeof manifest.created_at !== "string" || Number.isNaN(Date.parse(manifest.created_at))) {
    errors.push("Thiếu hoặc sai định dạng created_at.");
  } else {
    const ageHours = (nowMs - Date.parse(manifest.created_at)) / 3600000;
    if (ageHours < -1 / 60) errors.push("Thời điểm sao lưu nằm trong tương lai.");
    if (ageHours > 24) errors.push(`Bản sao lưu đã quá hạn (${ageHours.toFixed(1)} giờ > 24 giờ).`);
  }
  if (!manifest.checksum_sha256 || !/^[a-f0-9]{64}$/i.test(manifest.checksum_sha256)) {
    errors.push("Thiếu checksum SHA-256 hợp lệ.");
  }
  if (payloadBuffer !== null) {
    const actual = createHash("sha256").update(payloadBuffer).digest("hex");
    if (actual.toLowerCase() !== String(manifest.checksum_sha256).toLowerCase()) {
      errors.push("Checksum SHA-256 không khớp với tệp sao lưu.");
    }
  }
  const counts = manifest.row_counts && typeof manifest.row_counts === "object" ? manifest.row_counts : null;
  if (!counts) {
    errors.push("Thiếu row_counts.");
  } else {
    for (const table of REQUIRED_TABLES) {
      if (!Object.hasOwn(counts, table) || !Number.isSafeInteger(counts[table]) || counts[table] < 0) {
        errors.push(`Thiếu số dòng cho bảng bắt buộc: ${table}`);
      }
    }
  }
  // P0 archives remain readable. New archives require both the table count and all SRS hashes.
  if (manifest.srs !== undefined || (counts && Object.hasOwn(counts, "review_presets"))) {
    if (!Number.isSafeInteger(counts?.review_presets) || counts.review_presets < 0 ||
        !["presets", "assignments", "cards", "events"].every((k) => /^[a-f0-9]{64}$/.test(manifest.srs?.[k])))
      errors.push("Thiếu đối soát cấu hình hoặc lịch sử FSRS.");
  }
  if (counts && (Object.hasOwn(counts, "word_set_placements") || Object.hasOwn(counts, "word_set_progress"))) {
    if (
      !Number.isSafeInteger(counts.word_set_placements) || counts.word_set_placements < 0 ||
      !Number.isSafeInteger(counts.word_set_progress) || counts.word_set_progress < 0
    ) {
      errors.push("Thiếu hoặc sai số dòng bảng bộ từ vựng dùng chung.");
    }
  }
  if ((manifest.n3_pace_digest !== undefined || counts?.n3_pace !== undefined) &&
      (!Number.isSafeInteger(counts?.n3_pace) || counts.n3_pace < 0 ||
       typeof manifest.n3_pace_digest!=="string" || !/^[a-f0-9]{64}$/.test(manifest.n3_pace_digest)))
    errors.push("Thiếu đối soát thời gian N3.");
  if ((manifest.n3_plan_digest !== undefined || counts?.n3_plans !== undefined) &&
      (!Number.isSafeInteger(counts?.n3_plans) || counts.n3_plans < 0 ||
       typeof manifest.n3_plan_digest!=="string" || !/^[a-f0-9]{64}$/.test(manifest.n3_plan_digest)))
    errors.push("Thiếu đối soát lịch ôn N3.");
  if ((manifest.n3_drill_digest !== undefined || counts?.n3_drills !== undefined) &&
      (!Number.isSafeInteger(counts?.n3_drills) || counts.n3_drills < 0 ||
       typeof manifest.n3_drill_digest!=="string" || !/^[a-f0-9]{64}$/.test(manifest.n3_drill_digest)))
    errors.push("Thiếu đối soát buổi luyện N3.");
  if ((manifest.n3_retry_digest !== undefined || counts?.n3_retries !== undefined) &&
      (!Number.isSafeInteger(counts?.n3_retries) || counts.n3_retries < 0 ||
       typeof manifest.n3_retry_digest!=="string" || !/^[a-f0-9]{64}$/.test(manifest.n3_retry_digest)))
    errors.push("Thiếu đối soát sổ lỗi N3.");
  if ((manifest.exam_digest !== undefined || counts?.n3_exams !== undefined) &&
      (!Number.isSafeInteger(counts?.n3_exams) || counts.n3_exams < 0 ||
       typeof manifest.exam_digest!=="string" || !/^[a-f0-9]{64}$/.test(manifest.exam_digest)))
    errors.push("Thiếu đối soát thi thử N3.");
  if ((manifest.n3_digest !== undefined || counts?.n3_drafts !== undefined) &&
      (!Number.isSafeInteger(counts?.n3_drafts) || counts.n3_drafts < 0 ||
       typeof manifest.n3_digest!=="string" || !/^[a-f0-9]{64}$/.test(manifest.n3_digest)))
    errors.push("Thiếu đối soát bài N3 theo kỳ.");
  if ((manifest.rewards_digest !== undefined || counts?.quiz_xp !== undefined) &&
      (!Number.isSafeInteger(counts?.quiz_xp) || counts.quiz_xp < 0 ||
       typeof manifest.rewards_digest!=="string" || !/^[a-f0-9]{64}$/.test(manifest.rewards_digest)))
    errors.push("Thiếu đối soát XP phòng quiz.");
  if (manifest.wardrobe_digest !== undefined &&
      (typeof manifest.wardrobe_digest!=="string" || !/^[a-f0-9]{64}$/.test(manifest.wardrobe_digest)))
    errors.push("Sai đối soát trang phục tài khoản.");
  if (manifest.journal !== undefined || counts?.quiz_runs !== undefined || counts?.quiz_run_answers !== undefined) {
    if (!["quiz_runs","quiz_run_answers"].every(k=>Number.isSafeInteger(counts?.[k]) && counts[k]>=0) ||
        !Array.isArray(manifest.journal) || manifest.journal.length!==3 ||
        !manifest.journal.every(hash=>typeof hash==="string" && /^[a-f0-9]{64}$/.test(hash)))
      errors.push("Thiếu đối soát lượt luyện quiz.");
  }
  if (manifest.assignment_digest !== undefined || counts?.quiz_assignments !== undefined) {
    if (!Number.isSafeInteger(counts?.quiz_assignments) || counts.quiz_assignments < 0 ||
        typeof manifest.assignment_digest !== "string" || !/^[a-f0-9]{64}$/.test(manifest.assignment_digest))
      errors.push("Thiếu đối soát bài giao.");
  }
  if (manifest.studio !== undefined || counts?.quiz_sets !== undefined || counts?.quiz_reports !== undefined) {
    if (!["quiz_sets","quiz_reports"].every(k=>Number.isSafeInteger(counts?.[k]) && counts[k]>=0) ||
        !Array.isArray(manifest.studio) || manifest.studio.length !== 2 ||
        !manifest.studio.every(hash => typeof hash === "string" && /^[a-f0-9]{64}$/.test(hash)))
      errors.push("Thiếu đối soát quiz hoặc báo cáo trận.");
  }
  if (manifest.deck_tree !== undefined && (!Array.isArray(manifest.deck_tree) || manifest.deck_tree.length !== 3 ||
      !manifest.deck_tree.every(hash => typeof hash === "string" && /^[a-f0-9]{64}$/.test(hash))))
    errors.push("Thiếu đối soát cây bộ thẻ, thùng rác hoặc lô nhập.");
  if (manifest.course_digest !== undefined || (counts && Object.hasOwn(counts, "course_progress"))) {
    if (!Number.isSafeInteger(counts?.course_progress) || counts.course_progress < 0 ||
        !/^[a-f0-9]{64}$/.test(manifest.course_digest))
      errors.push("Thiếu đối soát tiến độ từ vựng theo tài khoản.");
  }
  if (manifest.grammar_digest !== undefined || (counts && Object.hasOwn(counts, "grammar_progress"))) {
    if (!Number.isSafeInteger(counts?.grammar_progress) || counts.grammar_progress < 0 ||
        !/^[a-f0-9]{64}$/.test(manifest.grammar_digest))
      errors.push("Thiếu đối soát tiến độ ngữ pháp theo tài khoản.");
  }
  if (manifest.library !== undefined || (counts && Object.hasOwn(counts, "personal_media"))) {
    if (!["personal_media","media_exports","resource_rights"].every(k => Number.isSafeInteger(counts?.[k]) && counts[k] >= 0)
        || !Array.isArray(manifest.library) || manifest.library.length !== 3 ||
        !manifest.library.every(h => /^[a-f0-9]{64}$/.test(h))) errors.push("Thiếu đối soát thư viện cá nhân.");
  }
  const objects = manifest.storage_manifest?.object_count;
  if (!Number.isSafeInteger(objects) || objects < 0) {
    errors.push("Thiếu đối soát Supabase Storage (storage_manifest.object_count).");
  }
  if (manifest.format === 2) {
    const storage = manifest.storage_manifest;
    if (
      storage?.scope !== "encrypted-files" ||
      !Number.isSafeInteger(storage.object_bytes) ||
      storage.object_bytes < objects ||
      (objects === 0 && storage.object_bytes !== 0) ||
      !Number.isSafeInteger(storage.size_bytes) ||
      storage.size_bytes <= 0 ||
      !/^[a-f0-9]{64}$/.test(storage.checksum_sha256)
    )
      errors.push("Thiếu thông tin tệp Storage đã mã hóa.");
  }
  if (typeof manifest.firebase_export_note !== "string" || !manifest.firebase_export_note.trim()) {
    errors.push("Thiếu ghi chú phạm vi xuất định danh Firebase Auth.");
  }
  return { ok: errors.length === 0, errors };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const manifestPath = process.argv[2];
  const dumpPath = process.argv[3];
  if (!manifestPath) {
    console.error("Cách dùng: node scripts/backup-verify.mjs <manifest.json> [dump-file]");
    process.exit(1);
  }
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const dumpBuf = dumpPath ? readFileSync(dumpPath) : null;
  const result = verifyBackupManifest(manifest, dumpBuf);
  console.log(JSON.stringify(result, null, 2));
  process.exit(result.ok ? 0 : 1);
}
