import { readdir, rm, stat } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { destination, validateArchive } from "./archive.mjs";

const ARCHIVE_RE =
  /^hanami-(database|deletions)-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(\.partial)?$/i;
const DAY_MS = 86400000;

function pickBestRecoverablePair(databases, ledgers) {
  const fullDbs = databases.filter((db) => db.has_storage);
  for (const db of fullDbs) {
    const ledger = ledgers.find((l) => l.created_ms >= db.created_ms);
    if (ledger) {
      return { status: "full", database: db, deletions: ledger, format: db.format };
    }
  }
  const legacyDbs = databases.filter((db) => !db.has_storage);
  for (const db of legacyDbs) {
    const ledger = ledgers.find((l) => l.created_ms >= db.created_ms);
    if (ledger) {
      return { status: "legacy_only", database: db, deletions: ledger, format: db.format };
    }
  }
  return { status: "none", database: null, deletions: null, format: null };
}

/**
 * Safe 30-day retention planner (dry-run by default).
 * - Refuses to inspect any path inside the repository or relative path.
 * - Touches only Hanami archive folders (`hanami-database-<uuid>`, `hanami-deletions-<uuid>`).
 * - ALWAYS protects:
 *   1. Newest valid database archive and newest valid deletions ledger.
 *   2. Newest recoverable (database, deletions) pair where ledger.created_at >= db.created_at
 *      (prefers format-2 encrypted Storage pair; falls back to format-1 legacy pair if no full pair exists).
 * - Leaves corrupt/unparseable archives untouched and emits warnings for manual review.
 */
export async function planRetention(root, { retentionDays = 30, nowMs = Date.now(), apply = false } = {}) {
  if (!Number.isSafeInteger(retentionDays) || retentionDays < 1 || retentionDays > 3650) {
    throw Error("Sai số ngày lưu giữ (chọn số nguyên từ 1 đến 3650).");
  }
  const target = await destination(root);
  const cutoffMs = nowMs - retentionDays * DAY_MS;
  const partialCutoffMs = nowMs - DAY_MS;
  const entries = await readdir(target, { withFileTypes: true });

  const valid = { database: [], deletions: [] };
  const partialStale = [];
  const warnings = [];
  let ignoredCount = 0;

  for (const entry of entries) {
    if (!entry.isDirectory()) {
      ignoredCount += 1;
      continue;
    }
    const match = ARCHIVE_RE.exec(entry.name);
    if (!match) {
      ignoredCount += 1;
      continue;
    }
    const kind = match[1].toLowerCase();
    const isPartial = Boolean(match[2]);
    const fullPath = join(target, entry.name);
    if (isPartial) {
      const info = await stat(fullPath);
      if (info.mtimeMs < partialCutoffMs) {
        partialStale.push({
          kind,
          name: entry.name,
          age_days: Math.floor((nowMs - info.mtimeMs) / DAY_MS),
          reason_vi: "Bản tạm .partial cũ hơn 24 giờ.",
        });
      }
      continue;
    }
    try {
      const { manifest } = await validateArchive(fullPath, kind);
      const createdMs = Date.parse(manifest.created_at);
      valid[kind].push({
        kind,
        name: entry.name,
        path: fullPath,
        format: manifest.format,
        has_storage:
          kind === "database" &&
          manifest.format === 2 &&
          manifest.storage_manifest?.scope === "encrypted-files",
        created_at: manifest.created_at,
        created_ms: createdMs,
        age_days: Math.max(0, Math.floor((nowMs - createdMs) / DAY_MS)),
      });
    } catch {
      warnings.push(`Không tự xóa ${entry.name}: manifest hoặc checksum không hợp lệ, cần kiểm tra thủ công.`);
    }
  }

  valid.database.sort((a, b) => b.created_ms - a.created_ms);
  valid.deletions.sort((a, b) => b.created_ms - a.created_ms);

  const pair = pickBestRecoverablePair(valid.database, valid.deletions);
  const protectedReasons = new Map();
  const protect = (item, reason) => {
    if (!item) return;
    const prev = protectedReasons.get(item.name);
    if (!prev) protectedReasons.set(item.name, reason);
    else if (!prev.includes(reason)) protectedReasons.set(item.name, `${prev}; ${reason}`);
  };

  protect(valid.database[0], "Luôn giữ bản database hợp lệ mới nhất.");
  protect(valid.deletions[0], "Luôn giữ danh sách xóa hợp lệ mới nhất.");

  if (pair.status === "full") {
    protect(pair.database, "Thuộc cặp phục hồi đầy đủ (PostgreSQL + Storage) mới nhất.");
    protect(pair.deletions, "Danh sách xóa tương thích với cặp phục hồi đầy đủ mới nhất.");
  } else if (pair.status === "legacy_only") {
    protect(pair.database, "Thuộc cặp phục hồi định dạng cũ (thiếu Storage) duy nhất hiện có.");
    protect(pair.deletions, "Danh sách xóa tương thích với cặp phục hồi định dạng cũ duy nhất hiện có.");
    warnings.push(
      `Chỉ còn cặp phục hồi định dạng cũ thiếu tệp Storage (${pair.database.name} + ${pair.deletions.name}). Cần tạo bản sao định dạng 2 mới.`,
    );
  } else {
    warnings.push(
      "Không còn cặp bản sao (database + deletion ledger tương thích) nào có thể phục hồi đầy đủ. Cần kiểm tra và chạy sao lưu ngay.",
    );
  }

  const newestDb = valid.database[0];
  const newestLedger = valid.deletions[0];
  if (newestDb && (!newestLedger || newestLedger.created_ms < newestDb.created_ms)) {
    warnings.push(
      `Bản database mới nhất (${newestDb.name}) chưa có danh sách xóa tương thích mới hơn hoặc bằng thời điểm snapshot.`,
    );
  }
  if (newestDb && !newestDb.has_storage && pair.status === "full" && pair.database.name !== newestDb.name) {
    warnings.push(
      `Bản database mới nhất (${newestDb.name}) là định dạng cũ thiếu Storage; vẫn giữ bản đầy đủ cũ hơn (${pair.database.name}).`,
    );
  }

  const keep = [];
  const remove = [];
  for (const kind of ["database", "deletions"]) {
    for (const item of valid[kind]) {
      const reason = protectedReasons.get(item.name);
      if (reason) {
        keep.push({
          kind: item.kind,
          name: item.name,
          format: item.format,
          has_storage: item.has_storage,
          created_at: item.created_at,
          age_days: item.age_days,
          reason_vi: reason,
        });
        if (item.created_ms < cutoffMs) {
          warnings.push(
            `Bản ${kind} được bảo vệ (${item.name}) đã ${item.age_days} ngày tuổi (> ${retentionDays} ngày), vẫn được giữ để bảo toàn khả năng phục hồi.`,
          );
        }
      } else if (item.created_ms < cutoffMs) {
        remove.push({
          kind: item.kind,
          name: item.name,
          format: item.format,
          has_storage: item.has_storage,
          created_at: item.created_at,
          age_days: item.age_days,
          reason_vi: `Quá hạn lưu giữ ${retentionDays} ngày và không thuộc cặp phục hồi được bảo vệ.`,
        });
      } else {
        keep.push({
          kind: item.kind,
          name: item.name,
          format: item.format,
          has_storage: item.has_storage,
          created_at: item.created_at,
          age_days: item.age_days,
          reason_vi: `Còn trong hạn lưu giữ ${retentionDays} ngày.`,
        });
      }
    }
  }

  let deletedCount = 0;
  if (apply) {
    for (const item of [...remove, ...partialStale]) {
      const candidate = resolve(target, item.name);
      if (dirname(candidate) !== target || !ARCHIVE_RE.test(item.name)) {
        throw Error("Không được phép xóa đường dẫn ngoài kho sao lưu.");
      }
      await rm(candidate, { recursive: true, force: false });
      deletedCount += 1;
    }
  }

  return {
    ok: true,
    mode: apply ? "apply" : "dry-run",
    retention_days: retentionDays,
    recoverable_pair: {
      status: pair.status,
      database: pair.database?.name ?? null,
      deletions: pair.deletions?.name ?? null,
      format: pair.format,
    },
    keep,
    remove,
    partial_stale: partialStale,
    ignored_count: ignoredCount,
    warnings,
    deleted_count: deletedCount,
  };
}
