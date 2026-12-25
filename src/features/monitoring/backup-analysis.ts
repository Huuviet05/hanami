export interface BackupRunEntry {
  id: string;
  kind: string;
  status: string;
  started_at: string;
  finished_at: string | null;
  size_bytes: number | null;
  checksum_sha256: string | null;
  restore_verified_at: string | null;
  error_summary: string | null;
  created_by: string | null;
}

export interface BackupHealthSummaryInput {
  last_success_at: string | null;
  last_success_checksum: string | null;
  last_verified_at: string | null;
  last_failure_at: string | null;
  stale: boolean;
  pending_deletions: number;
  recent_runs: BackupRunEntry[];
}

export interface BackupDiagnostics {
  stalledRuns: BackupRunEntry[];
  interruptedRuns: BackupRunEntry[];
  incompleteRuns: BackupRunEntry[];
  latestFailure: BackupRunEntry | null;
  failureNewerThanSuccess: boolean;
  restoreUnverified: boolean;
  warnings: string[];
}

const STALLED_AFTER_MS = 90 * 60 * 1000;

export function formatBytes(bytes: number | null | undefined): string {
  if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatDurationMs(startedAt: string, finishedAt: string | null): string {
  if (!finishedAt) return "Đang chạy";
  const ms = Date.parse(finishedAt) - Date.parse(startedAt);
  if (!Number.isFinite(ms) || ms < 0) return "—";
  const totalSec = Math.round(ms / 1000);
  if (totalSec < 60) return `${totalSec} giây`;
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return sec > 0 ? `${min} phút ${sec} giây` : `${min} phút`;
}

/**
 * Pure diagnostic helper for OPS-06 backup health monitoring.
 * Detects stalled runs (> 90 min running), interrupted runs (failed without finish/summary),
 * incomplete succeeded runs (missing checksum or size), failures newer than latest success,
 * and unverified restores.
 */
export function analyzeBackupHealth(
  backup: BackupHealthSummaryInput,
  nowMs: number = Date.now(),
): BackupDiagnostics {
  const runs = Array.isArray(backup.recent_runs) ? backup.recent_runs : [];
  const stalledRuns: BackupRunEntry[] = [];
  const interruptedRuns: BackupRunEntry[] = [];
  const incompleteRuns: BackupRunEntry[] = [];

  for (const run of runs) {
    const startMs = Date.parse(run.started_at);
    if (run.status === "running" && Number.isFinite(startMs) && nowMs - startMs > STALLED_AFTER_MS) {
      stalledRuns.push(run);
    }
    if (run.status === "failed" && (!run.finished_at || !run.error_summary)) {
      interruptedRuns.push(run);
    }
    if (
      (run.status === "succeeded" || run.status === "verified") &&
      (!run.checksum_sha256 || !run.size_bytes || run.size_bytes <= 0 || !run.finished_at)
    ) {
      incompleteRuns.push(run);
    }
  }

  const latestFailure =
    runs
      .filter((r) => r.status === "failed")
      .sort((a, b) => (Date.parse(b.started_at) || 0) - (Date.parse(a.started_at) || 0))[0] ?? null;

  const successMs = backup.last_success_at ? Date.parse(backup.last_success_at) : NaN;
  const failMs = backup.last_failure_at ? Date.parse(backup.last_failure_at) : NaN;
  const failureNewerThanSuccess =
    Number.isFinite(failMs) && (!Number.isFinite(successMs) || failMs > successMs);

  const verifiedMs = backup.last_verified_at ? Date.parse(backup.last_verified_at) : NaN;
  const restoreUnverified =
    Boolean(backup.last_success_at) && (!Number.isFinite(verifiedMs) || (Number.isFinite(successMs) && verifiedMs < successMs));

  const warnings: string[] = [];
  if (stalledRuns.length > 0) {
    warnings.push(`Có ${stalledRuns.length} tác vụ sao lưu đang chạy quá 90 phút, cần kiểm tra treo tiến trình.`);
  }
  if (interruptedRuns.length > 0) {
    warnings.push(`Có ${interruptedRuns.length} lượt sao lưu dừng giữa chừng (thiếu thời điểm kết thúc hoặc mã lỗi).`);
  }
  if (incompleteRuns.length > 0) {
    warnings.push(`Có ${incompleteRuns.length} lượt báo thành công nhưng thiếu checksum hoặc dung lượng tệp.`);
  }
  if (failureNewerThanSuccess) {
    warnings.push("Lần sao lưu thất bại gần nhất xảy ra sau bản sao lưu thành công cuối cùng.");
  }
  if (restoreUnverified) {
    warnings.push("Bản sao lưu đầy đủ mới nhất chưa được xác minh diễn tập phục hồi.");
  }

  return {
    stalledRuns,
    interruptedRuns,
    incompleteRuns,
    latestFailure,
    failureNewerThanSuccess,
    restoreUnverified,
    warnings,
  };
}
