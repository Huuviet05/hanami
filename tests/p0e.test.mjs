import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { pickNextAction, formatGoalSummary } from "../src/features/dashboard/today-model.ts";
import { computeWeightedAccuracy, formatAccuracy } from "../src/features/analytics/model.ts";
import { scrubText, sanitizeMeta } from "../src/features/monitoring/sanitize.ts";
import { sealReauth, unsealReauth, reauthTTL } from "../src/features/account/reauth.ts";
import { writeDraft, readDraft, clearAllHanamiDrafts } from "../src/features/sync/draft-storage.ts";
import { REQUIRED_TABLES, verifyBackupManifest } from "../scripts/backup-verify.mjs";
import { reconcileRestoredSnapshot } from "../scripts/rehearse-restore.mjs";

test("PLN-01 · ưu tiên đúng thứ tự việc tiếp theo: thẻ đến hạn → lỗi → bài dở → bài mới → thẻ mới → luyện chữ", () => {
  const base = {
    dueReview: 8,
    needsReviewMistakes: 2,
    openLesson: { lesson_id: "LES-N5-001", attempt_id: "a1", title: "Gọi món" },
    nextLesson: { lesson_id: "LES-N5-002", title: "Chào hỏi" },
    targetJlpt: "N5",
    newAvailable: 5,
  };
  assert.equal(pickNextAction(base).label, "Ôn 8 thẻ");
  assert.equal(pickNextAction({ ...base, dueReview: 0 }).label, "Sửa 2 lỗi");
  assert.equal(pickNextAction({ ...base, dueReview: 0, needsReviewMistakes: 0 }).label, "Học tiếp Gọi món");
  assert.equal(
    pickNextAction({ ...base, dueReview: 0, needsReviewMistakes: 0, openLesson: null }).label,
    "Bắt đầu Chào hỏi",
  );
  assert.equal(
    pickNextAction({
      ...base,
      dueReview: 0,
      needsReviewMistakes: 0,
      openLesson: null,
      nextLesson: null,
    }).label,
    "Học 5 thẻ mới",
  );
  assert.equal(
    pickNextAction({
      dueReview: 0,
      needsReviewMistakes: 0,
      openLesson: null,
      nextLesson: null,
      targetJlpt: "N5",
      newAvailable: 0,
    }).kind,
    "practice_kana",
  );
});

test("PLN-05 · hiển thị đúng 18/15 phút khi vượt mục tiêu, chỉ giới hạn thanh tiến độ ở 100%", () => {
  const over = formatGoalSummary(18 * 60, 15);
  assert.equal(over.wholeMinutes, 18);
  assert.equal(over.goalMinutes, 15);
  assert.equal(over.ratioText, "18/15 phút");
  assert.equal(over.rawPercent, 120);
  assert.equal(over.barFraction, 1);
  assert.equal(over.reached, true);
  assert.equal(over.overMinutes, 3);
  assert.match(over.statusText, /Vượt mục tiêu \+3 phút/);

  const zero = formatGoalSummary(0, 15);
  assert.equal(zero.rawPercent, 0);
  assert.equal(zero.barFraction, 0);
  assert.equal(zero.reached, false);
});

test("ERR-05 · tỷ lệ đúng tính có trọng số 1/2 + 8/8 = 9/10 (90%) và rỗng trả Chưa có dữ liệu", () => {
  const weighted = computeWeightedAccuracy([
    { correct: 1, total: 2 },
    { correct: 8, total: 8 },
  ]);
  assert.equal(weighted.correct, 9);
  assert.equal(weighted.total, 10);
  assert.equal(weighted.percent, 90);
  assert.equal(formatAccuracy(weighted.percent, weighted.total), "90%");

  const empty = computeWeightedAccuracy([]);
  assert.equal(empty.percent, null);
  assert.equal(formatAccuracy(empty.percent, empty.total), "Chưa có dữ liệu");
  assert.equal(formatAccuracy(0, 0), "Chưa có dữ liệu");
});

test("OPS-08 · lọc bỏ khóa nhạy cảm, email, JWT, hex token và Bearer token khỏi nhật ký giám sát", () => {
  const hex = "a".repeat(64);
  const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.signature";
  assert.equal(scrubText("user@example.com"), "[redacted-email]");
  assert.equal(scrubText(jwt), "[redacted-jwt]");
  assert.equal(scrubText(hex), "[redacted-hex]");
  assert.equal(scrubText("Bearer secret-value"), "Bearer [redacted]");

  const cleaned = sanitizeMeta({
    email: "learner@example.com",
    password: "123",
    token: "abc",
    access_token: jwt,
    cookie: "sid=1",
    secret: "shh",
    answer: "A",
    note: "private note",
    audio: "base64",
    stack: "Error at...",
    url: "https://example.com?oobCode=1",
    firebase_uid: "uid123",
    leaked_str: "contact learner@example.com",
    asset_ext: "wav",
    http_status: 503,
    retryable: true,
    empty: null,
  });
  assert.deepEqual(cleaned, {
    asset_ext: "wav",
    http_status: 503,
    retryable: true,
    empty: null,
  });
});

test("ACC-08 · mã hóa AES-256-GCM cookie xác thực lại, từ chối sai khóa, giả mạo và hết hạn", () => {
  const secret = "s".repeat(64);
  const now = 1_760_000_000_000;
  const sealed = sealReauth(secret, { email: "a@example.com", uid: "u1", idToken: "tok-1" }, now);
  const opened = unsealReauth(secret, sealed, now + 30_000);
  assert.equal(opened?.email, "a@example.com");
  assert.equal(opened?.uid, "u1");
  assert.equal(opened?.idToken, "tok-1");

  assert.equal(unsealReauth("x".repeat(64), sealed, now + 1000), null);
  assert.equal(unsealReauth(secret, sealed.slice(0, -2) + "AA", now + 1000), null);
  assert.equal(unsealReauth(secret, sealed, now + (reauthTTL + 1) * 1000), null);
});

test("OPS-03 · cô lập bản nháp sessionStorage theo tài khoản và dọn sạch khi đăng xuất", () => {
  const store = new Map();
  const prev = globalThis.sessionStorage;
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    value: {
      get length() {
        return store.size;
      },
      key: (i) => [...store.keys()][i] ?? null,
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, v),
      removeItem: (k) => store.delete(k),
    },
  });
  try {
    store.set("unrelated:pref", "keep");
    writeDraft("acc-a", "quiz-1", { q1: "B" });
    assert.deepEqual(readDraft("acc-a", "quiz-1"), { q1: "B" });
    assert.equal(readDraft("acc-b", "quiz-1"), null);

    clearAllHanamiDrafts();
    assert.equal(readDraft("acc-a", "quiz-1"), null);
    assert.equal(store.get("unrelated:pref"), "keep");
  } finally {
    Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: prev });
  }
});

test("OPS-06 · kiểm tra manifest sao lưu SHA-256 và đối soát áp dụng lại yêu cầu xóa", () => {
  const now = Date.parse("2026-12-26T00:00:00.000Z");
  const dump = Buffer.from("hanami-backup-fixture-payload");
  const checksum = createHash("sha256").update(dump).digest("hex");
  const rowCounts = Object.fromEntries(REQUIRED_TABLES.map((t) => [t, 2]));
  const manifest = {
    created_at: "2026-12-25T20:00:00.000Z",
    checksum_sha256: checksum,
    row_counts: rowCounts,
    storage_manifest: { object_count: 1 },
    firebase_export_note: "Export UID mapping separately",
  };
  assert.deepEqual(verifyBackupManifest(manifest, dump, now), { ok: true, errors: [] });
  assert.equal(verifyBackupManifest(manifest, Buffer.from("tampered"), now).ok, false);
  assert.equal(
    verifyBackupManifest({ ...manifest, created_at: "2026-12-24T12:00:00.000Z" }, dump, now).ok,
    false,
  );
  const missingTable = { ...rowCounts };
  delete missingTable.deletion_requests;
  assert.equal(verifyBackupManifest({ ...manifest, row_counts: missingTable }, dump, now).ok, false);

  const report = reconcileRestoredSnapshot(
    {
      accounts: [
        { account_id: "u1", firebase_uid_hash: "hash-keep" },
        { account_id: "u2", firebase_uid_hash: "hash-deleted" },
      ],
      review_log: [{ owner_id: "u1" }, { owner_id: "u2" }],
      attempts: [
        { owner_id: "u1", score: 4, expected_score: 4 },
        { owner_id: "u2", score: 3, expected_score: 3 },
      ],
      cards: [{ owner_id: "u1" }, { owner_id: "u2" }],
      lesson_revisions: [{ id: "shared-lesson-1" }],
    },
    ["hash-deleted"],
  );
  assert.equal(report.ok, true);
  assert.equal(report.leaked_accounts_purged, 1);
  assert.equal(report.active_counts.accounts, 1);
  assert.equal(report.active_counts.review_log, 1);
  assert.equal(report.active_counts.attempts, 1);
  assert.equal(report.active_counts.shared_lessons, 1);
});
