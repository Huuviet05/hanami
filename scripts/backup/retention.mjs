import { readdir, rm, stat } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { destination, validateArchive } from "./archive.mjs";

const ARCHIVE_RE =
  /^hanami-(database|deletions)-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(\.partial)?$/i;
const DAY_MS = 86400000;

/**
 * Safe 30-day retention planner (dry-run by default).
 * - Refuses to inspect any path inside the repository or relative path.
 * - Touches only Hanami archive folders (`hanami-database-<uuid>`, `hanami-deletions-<uuid>`).
 * - ALWAYS preserves the newest valid archive of each kind, even if older than retentionDays.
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
      valid[kind].push({
        kind,
        name: entry.name,
        path: fullPath,
        created_at: manifest.created_at,
        created_ms: Date.parse(manifest.created_at),
        age_days: Math.max(0, Math.floor((nowMs - Date.parse(manifest.created_at)) / DAY_MS)),
      });
    } catch {
      warnings.push(`Không tự xóa ${entry.name}: manifest hoặc checksum không hợp lệ, cần kiểm tra thủ công.`);
    }
  }

  const keep = [];
  const remove = [];
  for (const kind of ["database", "deletions"]) {
    const sorted = valid[kind].sort((a, b) => b.created_ms - a.created_ms);
    for (let i = 0; i < sorted.length; i += 1) {
      const item = sorted[i];
      if (i === 0) {
        keep.push({
          kind: item.kind,
          name: item.name,
          created_at: item.created_at,
          age_days: item.age_days,
          reason_vi: "Luôn giữ bản hợp lệ mới nhất.",
        });
        if (item.created_ms < cutoffMs) {
          warnings.push(
            `Bản ${kind} hợp lệ mới nhất (${item.name}) đã ${item.age_days} ngày tuổi (> ${retentionDays} ngày), vẫn được giữ để tránh mất bản sao cuối cùng.`,
          );
        }
      } else if (item.created_ms < cutoffMs) {
        remove.push({
          kind: item.kind,
          name: item.name,
          created_at: item.created_at,
          age_days: item.age_days,
          reason_vi: `Quá hạn lưu giữ ${retentionDays} ngày.`,
        });
      } else {
        keep.push({
          kind: item.kind,
          name: item.name,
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
    keep,
    remove,
    partial_stale: partialStale,
    ignored_count: ignoredCount,
    warnings,
    deleted_count: deletedCount,
  };
}
