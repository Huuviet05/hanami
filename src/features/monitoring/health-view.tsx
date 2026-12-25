"use client";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, Database, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/features/quiz/model";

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

export function HealthDashboardView({ initial }: { initial: HealthPayload }) {
  const [data, setData] = useState(initial);
  const [hours, setHours] = useState(initial.health.window_hours);
  const [lookup, setLookup] = useState("");
  const [loading, setLoading] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);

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
        <div className="filter-tabs" role="group" aria-label="Cửa sổ thời gian">
          {[24, 72, 168].map((h) => (
            <button
              key={h}
              type="button"
              className="filter-tab"
              disabled={loading}
              aria-pressed={hours === h}
              onClick={() => void refresh(h)}
            >
              {h === 24 ? "24 giờ" : h === 72 ? "3 ngày" : "7 ngày"}
            </button>
          ))}
        </div>
        <Button type="button" variant="outline" disabled={loading} onClick={() => void refresh()}>
          <RefreshCw size={16} />
          {loading ? "Đang tải…" : "Làm mới"}
        </Button>
      </div>

      {refreshFailed && (
        <p role="alert" className="text-sm text-accent">
          Chưa làm mới được dữ liệu giám sát. Số liệu bên dưới thuộc lần tải trước.
        </p>
      )}
      {data.health.alerts.length > 0 ? (
        <section className="danger-zone grid gap-3" role="alert">
          <h2 className="flex items-center gap-2 text-accent">
            <AlertTriangle size={20} />
            Cảnh báo vượt ngưỡng lỗi ({data.health.alerts.length})
          </h2>
          <div className="grid gap-2 text-sm">
            {data.health.alerts.map((al) => (
              <p key={al.category}>
                <strong>{categoryLabels[al.category] ?? al.category}</strong>: {al.errors}/{al.total} thao tác
                lỗi ({al.error_rate}%) · Mức {al.level === "critical" ? "nghiêm trọng" : "cần theo dõi"}.
              </p>
            ))}
          </div>
        </section>
      ) : !refreshFailed ? (
        <section className="surface flex items-center gap-3 p-4 text-sm">
          <CheckCircle2 className="text-success" size={20} />
          <span>Không có cảnh báo vượt ngưỡng lỗi trong {data.health.window_hours} giờ qua.</span>
        </section>
      ) : null}

      <section className="surface grid gap-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2">
            <Database size={19} className="text-ink-blue" />
            Tình trạng sao lưu (OPS-06)
          </h2>
          <span
            className="status-badge"
            data-tone={!refreshFailed && !data.backup.stale ? "correct" : "wrong"}
          >
            {refreshFailed
              ? "Chưa xác minh trạng thái mới nhất"
              : !data.backup.last_success_at
                ? "Chưa ghi nhận bản sao lưu tự động"
                : data.backup.stale
                  ? "Bản đầy đủ đã quá 24 giờ"
                  : "Có bản đầy đủ trong 24 giờ"}
          </span>
        </div>
        <p className="text-sm text-muted">
          {data.backup.last_success_at
            ? `Mốc dữ liệu PostgreSQL và Storage gần nhất là ${formatDateTime(data.backup.last_success_at, "Asia/Ho_Chi_Minh")}.${data.backup.last_verified_at ? ` Diễn tập phục hồi gần nhất vào ${formatDateTime(data.backup.last_verified_at, "Asia/Ho_Chi_Minh")}.` : ""}`
            : "Chưa có bản sao thành công gồm cả PostgreSQL và Storage. Kiểm tra lịch sao lưu và kho mã hóa ngoài GitHub."}
          {data.backup.pending_deletions > 0
            ? ` · Đang chờ hoàn tất ${data.backup.pending_deletions} yêu cầu xóa tài khoản.`
            : ""}
        </p>
      </section>

      <section className="grid gap-3">
        <h2>Tỷ lệ lỗi theo nhóm thao tác</h2>
        {data.health.rates.length === 0 ? (
          <p className="surface p-6 text-sm text-muted">Chưa có sự kiện vận hành trong cửa sổ thời gian này.</p>
        ) : (
          <div className="health-grid">
            {data.health.rates.map((r) => (
              <div key={r.category} className="surface grid gap-1 p-4">
                <span className="text-xs font-semibold text-muted">
                  {categoryLabels[r.category] ?? r.category}
                </span>
                <strong className="text-xl tabular">
                  {r.error_rate}%
                  <span className="ml-2 text-xs font-normal text-muted">
                    ({r.errors}/{r.total} lỗi)
                  </span>
                </strong>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="surface grid gap-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2>Tra cứu sự cố ({incidents.length})</h2>
          <label className="relative min-w-56">
            <span className="sr-only">Tìm mã sự cố</span>
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
            <input
              className="ops-input !mt-0 !pl-9"
              placeholder="Tìm mã INC-…"
              value={lookup}
              onChange={(e) => setLookup(e.target.value)}
            />
          </label>
        </div>
        <p className="flex items-start gap-2 rounded-xl bg-sky p-3 text-xs text-ink-blue">
          <ShieldCheck size={16} className="mt-0.5" />
          Nhật ký giám sát tự động lọc bỏ email, mật khẩu, token, cookie, đáp án, ghi chú riêng và bản ghi âm.
        </p>
        {incidents.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">Không có sự cố phù hợp.</p>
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
                      {categoryLabels[it.category] ?? it.category}
                    </span>
                    <span className="text-xs text-muted">{it.operation}</span>
                  </div>
                  <span className="text-xs text-muted">
                    {formatDateTime(it.occurred_at, "Asia/Ho_Chi_Minh")}
                  </span>
                </div>
                <p className="text-xs text-muted">
                  {it.error_code ? `Mã: ${it.error_code}` : "Không rõ mã"}
                  {it.http_status ? ` · HTTP ${it.http_status}` : ""}
                  {it.severity ? ` · Mức ${it.severity}` : ""}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
