"use client";
import { serviceErrorKey } from "@/i18n/service-errors";
import { useI18n } from "@/i18n/client";
import { diagnostic } from "@/features/content/diagnostics";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, Database, RefreshCw, Search, ShieldCheck, Terminal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/features/quiz/model";
import { analyzeBackupHealth, formatBytes, formatDurationMs } from "./backup-analysis";

export type HealthPayload = {
  health: {
    window_hours: number;
    rates: { category: string; total: number; errors: number; error_rate: number }[];
    alerts: { category: string; error_rate: number; errors: number; total: number; level: string }[];
    recent_incidents: {
      incident_code: string;
      category: string;
      operation: string;
      severity: string;
      http_status: number | null;
      error_code: string | null;
      safe_meta: Record<string, unknown>;
      occurred_at: string;
    }[];
  };
  backup: {
    last_success_at: string | null;
    last_success_checksum: string | null;
    last_verified_at: string | null;
    last_failure_at: string | null;
    stale: boolean;
    pending_deletions: number;
    recent_runs: {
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
    }[];
  };
};

const categoryLabels: Record<string, string> = {
  auth: "Đăng nhập",
  session: "Xác thực phiên",
  audio: "Âm thanh",
  content: "Tải học liệu",
  review: "Chấm Flashcard",
  progress: "Lưu tiến độ",
  quiz: "Nộp quiz",
  deletion: "Xóa tài khoản",
  backup: "Sao lưu",
  sync: "Đồng bộ",
};

const backupStatusLabels: Record<string, { label: string; tone: string }> = {
  succeeded: { label: "Thành công", tone: "correct" },
  verified: { label: "Đã xác minh", tone: "correct" },
  running: { label: "Đang chạy", tone: "consolidating" },
  failed: { label: "Thất bại", tone: "wrong" },
};

// Keep incident identifiers for support, never print free-form service responses.
function opsFailure(tr: ReturnType<typeof useI18n>, raw: string, status?: number | null) {
  const code = /^[A-Z][A-Z0-9_]{1,79}$|^\d{5}$/.test(raw) ? raw : "";
  const reason = code === "FULL_ARCHIVE_FAILED" ? "Không tạo được bản sao lưu đầy đủ. Hãy kiểm tra tác vụ sao lưu."
    : serviceErrorKey({ code, message: raw }, "", status ?? undefined);
  const id = code ? tr("Mã: {0}", code) : tr("Không rõ mã");
  return reason ? tr(reason) + " · " + id : id;
}

export function HealthDashboardView({ initial }: { initial: HealthPayload }) {
  const tr = useI18n();
  const [data, setData] = useState(initial);
  const [hours, setHours] = useState(initial.health.window_hours);
  const [lookup, setLookup] = useState("");
  const [loading, setLoading] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const diagnostics = analyzeBackupHealth(data.backup);

  async function refresh(nextHours = hours) {
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/admin/health?hours=${nextHours}`, { cache: "no-store" });
      if (!res.ok) throw Error();
      setData((await res.json()) as HealthPayload);
      setHours(nextHours);
      setRefreshFailed(false);
    } catch {
      setRefreshFailed(true);
    } finally {
      setLoading(false);
    }
  }

  const normalized = lookup.trim().toUpperCase();
  const incidents = normalized
    ? data.health.recent_incidents.filter((it) => it.incident_code.toUpperCase().includes(normalized))
    : data.health.recent_incidents;

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="filter-tabs" role="group" aria-label={tr("Cửa sổ thời gian")}>
          {[24, 72, 168].map((h) => (
            <button
              key={h}
              type="button"
              className="filter-tab"
              disabled={loading}
              aria-pressed={hours === h}
              onClick={() => void refresh(h)}
            >
              {h === 24 ? tr("24 giờ") : h === 72 ? tr("3 ngày") : tr("7 ngày")}
            </button>
          ))}
        </div>
        <Button type="button" variant="outline" disabled={loading} onClick={() => void refresh()}>
          <RefreshCw size={16} />
          {loading ? tr("Đang tải…") : tr("Làm mới")}
        </Button>
      </div>

      {refreshFailed && (
        <p role="alert" className="text-sm text-accent">
          {tr("Chưa làm mới được dữ liệu giám sát. Số liệu bên dưới thuộc lần tải trước.")}
        </p>
      )}
      {data.health.alerts.length > 0 ? (
        <section className="danger-zone grid gap-3" role="alert">
          <h2 className="flex items-center gap-2 text-accent">
            <AlertTriangle size={20} />
            {tr("Cảnh báo vượt ngưỡng lỗi (")}{data.health.alerts.length})
          </h2>
          <div className="grid gap-2 text-sm">
            {data.health.alerts.map((al) => (
              <p key={al.category}>
                <strong>{tr(categoryLabels[al.category] ?? al.category)}</strong>: {al.errors}/{al.total} {tr("thao tác lỗi (")}{al.error_rate}{tr("%) · Mức")} {al.level === "critical" ? tr("nghiêm trọng") : tr("cần theo dõi")}.
              </p>
            ))}
          </div>
        </section>
      ) : !refreshFailed ? (
        <section className="surface flex items-center gap-3 p-4 text-sm">
          <CheckCircle2 className="text-success" size={20} />
          <span>{tr("Không có cảnh báo vượt ngưỡng lỗi trong")} {data.health.window_hours} {tr("giờ qua.")}</span>
        </section>
      ) : null}

      <section className="surface grid gap-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2">
            <Database size={19} className="text-ink-blue" />
            {tr("Tình trạng sao lưu (OPS-06)")}
          </h2>
          <span
            className="status-badge"
            data-tone={!refreshFailed && !data.backup.stale ? "correct" : "wrong"}
          >
            {refreshFailed
              ? tr("Chưa xác minh trạng thái mới nhất")
              : !data.backup.last_success_at
                ? tr("Chưa ghi nhận bản sao lưu tự động")
                : data.backup.stale
                  ? tr("Bản đầy đủ đã quá 24 giờ")
                  : tr("Có bản đầy đủ trong 24 giờ")}
          </span>
        </div>
        <p className="text-sm text-muted">
          {data.backup.last_success_at
            ? tr("Mốc dữ liệu PostgreSQL và Storage gần nhất là {0}.{1}", formatDateTime(data.backup.last_success_at, "Asia/Ho_Chi_Minh", tr.locale), data.backup.last_verified_at ? " " + tr("Diễn tập phục hồi gần nhất vào {0}.", formatDateTime(data.backup.last_verified_at, "Asia/Ho_Chi_Minh", tr.locale)) : "")
            : tr("Chưa có bản sao thành công gồm cả PostgreSQL và Storage. Kiểm tra lịch sao lưu và kho mã hóa ngoài GitHub.")}
          {data.backup.pending_deletions > 0
            ? (" " + tr("· Đang chờ hoàn tất {0} yêu cầu xóa tài khoản.", data.backup.pending_deletions))
            : ""}
        </p>

        {!refreshFailed && diagnostics.warnings.length > 0 && (
          <div className="danger-zone grid gap-2 p-4 text-sm" role="alert">
            <p className="flex items-center gap-2 font-semibold text-accent">
              <AlertTriangle size={16} />
              {tr("Cảnh báo vận hành sao lưu (")}{diagnostics.warnings.length})
            </p>
            <ul className="grid list-disc gap-1 pl-5 text-xs leading-5 text-ink">
              {diagnostics.warnings.map((warning) => (
                <li key={diagnostic(tr, warning)}>{diagnostic(tr, warning)}</li>
              ))}
            </ul>
          </div>
        )}

        {data.backup.recent_runs.length > 0 && (
          <div className="grid gap-2.5 border-t pt-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Clock size={15} className="text-muted" />
              {tr("Lịch sử chạy gần đây (")}{data.backup.recent_runs.length})
            </h3>
            <div className="grid gap-2">
              {data.backup.recent_runs.map((run) => {
                const statusInfo = backupStatusLabels[run.status] ?? {
                  label: run.status,
                  tone: "consolidating",
                };
                return (
                  <article key={run.id} className="incident-card grid gap-1.5 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="status-badge" data-tone={statusInfo.tone}>
                          {tr(statusInfo.label)}
                        </span>
                        <span className="font-medium">
                          {run.kind === "full" ? tr("Sao lưu đầy đủ") : run.kind === "deletions" ? tr("Danh sách xóa") : run.kind}
                        </span>
                      </div>
                      <span className="text-xs text-muted tabular">
                        {formatDateTime(run.started_at, "Asia/Ho_Chi_Minh", tr.locale)}
                      </span>
                    </div>
                    <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted tabular">
                      <span>{tr("Thời lượng:")} {tr.duration(tr(formatDurationMs(run.started_at, run.finished_at)))}</span>
                      <span>{tr("Kích thước:")} {formatBytes(run.size_bytes)}</span>
                      {run.restore_verified_at ? (
                        <span>
                          {tr("Xác minh:")} {formatDateTime(run.restore_verified_at, "Asia/Ho_Chi_Minh", tr.locale)}
                        </span>
                      ) : (
                        <span>{tr("Chưa xác minh phục hồi")}</span>
                      )}
                      {run.error_summary && <span className="text-accent">{opsFailure(tr, run.error_summary)}</span>}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-start gap-2 rounded-xl bg-sky p-3 text-xs leading-5 text-ink-blue">
          <Terminal size={16} className="mt-0.5 shrink-0" />
          <div className="grid gap-1">
            <span>{tr("Lệnh kiểm tra thủ công an toàn (chỉ đọc, không sửa dữ liệu thật):")}</span>
            <p className="flex flex-wrap gap-x-3 gap-y-1">
              <code>pnpm backup:preflight -- --mode=drill</code>
              <code>pnpm backup:retention -- --days=30</code>
            </p>
          </div>
        </div>
      </section>

      <section className="grid gap-3">
        <h2>{tr("Tỷ lệ lỗi theo nhóm thao tác")}</h2>
        {data.health.rates.length === 0 ? (
          <p className="surface p-6 text-sm text-muted">{tr("Chưa có sự kiện vận hành trong cửa sổ thời gian này.")}</p>
        ) : (
          <div className="health-grid">
            {data.health.rates.map((r) => (
              <div key={r.category} className="surface grid gap-1 p-4">
                <span className="text-xs font-semibold text-muted">
                  {tr(categoryLabels[r.category] ?? r.category)}
                </span>
                <strong className="text-xl tabular">
                  {r.error_rate}%
                  <span className="ml-2 text-xs font-normal text-muted">
                    ({r.errors}/{r.total} {tr("lỗi)")}
                  </span>
                </strong>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="surface grid gap-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2>{tr("Tra cứu sự cố (")}{incidents.length})</h2>
          <label className="relative min-w-56">
            <span className="sr-only">{tr("Tìm mã sự cố")}</span>
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
            <input
              className="ops-input !mt-0 !pl-9"
              placeholder={tr("Tìm mã INC-…")}
              value={lookup}
              onChange={(e) => setLookup(e.target.value)}
            />
          </label>
        </div>
        <p className="flex items-start gap-2 rounded-xl bg-sky p-3 text-xs text-ink-blue">
          <ShieldCheck size={16} className="mt-0.5" />
          {tr("Nhật ký giám sát tự động lọc bỏ email, mật khẩu, token, cookie, đáp án, ghi chú riêng và bản ghi âm.")}
        </p>
        {incidents.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">{tr("Không có sự cố phù hợp.")}</p>
        ) : (
          <div className="grid gap-3">
            {incidents.map((it) => (
              <article
                key={it.incident_code}
                className="incident-card grid gap-1.5 text-sm"
                data-severity={it.severity}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="tabular">{it.incident_code}</strong>
                    <span
                      className="status-badge"
                      data-tone={it.severity === "critical" || it.severity === "error" ? "wrong" : "consolidating"}
                    >
                      {tr(categoryLabels[it.category] ?? it.category)}
                    </span>
                    <span className="text-xs text-muted">{it.operation}</span>
                  </div>
                  <span className="text-xs text-muted">
                    {formatDateTime(it.occurred_at, "Asia/Ho_Chi_Minh", tr.locale)}
                  </span>
                </div>
                <p className="text-xs text-muted">
                  {opsFailure(tr, it.error_code ?? "", it.http_status)}
                  {it.http_status ? ` · HTTP ${it.http_status}` : ""}
                  {it.severity ? (" " + tr("· Mức {0}", it.severity)) : ""}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
