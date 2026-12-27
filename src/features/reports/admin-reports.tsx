"use client";
import { useI18n } from "@/i18n/client";
import { useState } from "react";
import Link from "next/link";
import { ExternalLink, Flag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/features/quiz/model";
import { SaveStatusBadge } from "@/features/sync/save-status";
import {
  contentTypeLabels,
  reasonLabels,
  reportReasons,
  reportStatuses,
  statusLabels,
  type ContentReportList,
  type ReportStatus,
} from "./model";

export function AdminReportsView({ initial }: { initial: ContentReportList }) {
  const tr = useI18n();
  const [data, setData] = useState(initial);
  const [filterStatus, setFilterStatus] = useState("");
  const [filterReason, setFilterReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Record<string, { status: ReportStatus; category: string; note: string }>>(
    () =>
      Object.fromEntries(
        initial.items.map((it) => [
          it.id,
          { status: it.status, category: it.category ?? "", note: it.resolution_note ?? "" },
        ]),
      ),
  );
  const [notice, setNotice] = useState<{ id: string; tone: "saved" | "error"; text?: string } | null>(null);

  async function applyFilter(nextStatus: string, nextReason: string) {
    setFilterStatus(nextStatus);
    setFilterReason(nextReason);
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (nextStatus) qs.set("status", nextStatus);
      if (nextReason) qs.set("reason", nextReason);
      const res = await fetch("/api/v1/reports?" + qs.toString(), { cache: "no-store" });
      if (!res.ok) throw Error();
      const fresh = (await res.json()) as ContentReportList;
      setData(fresh);
      setFeedback(
        Object.fromEntries(
          fresh.items.map((it) => [
            it.id,
            { status: it.status, category: it.category ?? "", note: it.resolution_note ?? "" },
          ]),
        ),
      );
    } finally {
      setLoading(false);
    }
  }

  async function save(id: string) {
    const draft = feedback[id];
    if (!draft) return;
    setSavingId(id);
    setNotice(null);
    try {
      const res = await fetch("/api/v1/reports/" + id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: draft.status,
          category: draft.category,
          resolution_note: draft.note,
        }),
      });
      if (!res.ok) throw Error();
      setNotice({ id, tone: "saved" });
      await applyFilter(filterStatus, filterReason);
    } catch {
      setNotice({ id, tone: "error", text: tr("Chưa lưu được phản hồi.") });
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="grid gap-6">
      <div className="result-metrics">
        <div className="result-metric" data-tone="accent">
          <strong>{data.counts.open}</strong>
          <span>{tr("Chờ xử lý")}</span>
        </div>
        <div className="result-metric" data-tone="blue">
          <strong>{data.counts.triaged}</strong>
          <span>{tr("Đang phân loại")}</span>
        </div>
        <div className="result-metric" data-tone="success">
          <strong>{data.counts.resolved}</strong>
          <span>{tr("Đã xử lý")}</span>
        </div>
        <div className="result-metric">
          <strong>{data.counts.dismissed}</strong>
          <span>{tr("Bỏ qua")}</span>
        </div>
      </div>

      <section className="surface grid gap-4 p-4 sm:p-6">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="setup-field">
            {tr("Trạng thái")}
            <select value={filterStatus} onChange={(e) => void applyFilter(e.target.value, filterReason)}>
              <option value="">{tr("Tất cả trạng thái")}</option>
              {reportStatuses.map((s) => (
                <option key={s} value={s}>
                  {tr(statusLabels[s])}
                </option>
              ))}
            </select>
          </label>
          <label className="setup-field">
            {tr("Lý do")}
            <select value={filterReason} onChange={(e) => void applyFilter(filterStatus, e.target.value)}>
              <option value="">{tr("Tất cả lý do")}</option>
              {reportReasons.map((r) => (
                <option key={r} value={r}>
                  {tr(reasonLabels[r])}
                </option>
              ))}
            </select>
          </label>
        </div>

        {loading ? (
          <p role="status" className="py-8 text-center text-sm text-muted">
            {tr("Đang tải báo lỗi…")}
          </p>
        ) : data.items.length === 0 ? (
          <div className="grid justify-items-center gap-2 py-10 text-center">
            <Flag className="text-accent" size={28} />
            <p className="font-semibold">{tr("Chưa có báo lỗi học liệu khớp bộ lọc")}</p>
            <p className="text-sm text-muted">
              {tr("Báo lỗi từ người học chỉ chứa mã nội dung, phiên bản, lý do và mô tả tự nhập — không có email hay ghi chú riêng.")}
            </p>
          </div>
        ) : (
          <div className="divide-y">
            {data.items.map((item) => {
              const draft = feedback[item.id] ?? {
                status: item.status,
                category: item.category ?? "",
                note: item.resolution_note ?? "",
              };
              return (
                <article key={item.id} className="grid gap-3 py-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="status-badge"
                        data-tone={
                          item.status === "resolved"
                            ? "correct"
                            : item.status === "triaged"
                              ? "consolidating"
                              : item.status === "dismissed"
                                ? "blank"
                                : "wrong"
                        }
                      >
                        {tr(statusLabels[item.status])}
                      </span>
                      <strong className="tabular text-sm">{item.report_code}</strong>
                      <span className="text-xs text-muted">
                        {tr(contentTypeLabels[item.content_type])} · {item.content_id} {tr("· Bản")} {item.content_version}
                      </span>
                    </div>
                    <span className="text-xs text-muted">
                      {formatDateTime(item.created_at, "Asia/Ho_Chi_Minh", tr.locale)}
                    </span>
                  </div>
                  <p className="text-sm">
                    <strong>{tr(reasonLabels[item.reason])}</strong>
                    {item.description ? ` — ${item.description}` : ""}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                    {item.lesson_id && <span>{tr("Bài:")} {item.lesson_title ?? item.lesson_id}</span>}
                    {item.lesson_revision_id && (
                      <Link
                        href={"/quan-tri/hoc-lieu/" + item.lesson_revision_id}
                        className="inline-flex min-h-11 items-center gap-1 font-semibold text-accent underline"
                      >
                        {tr("Mở đúng phiên bản")} <ExternalLink size={13} />
                      </Link>
                    )}
                  </div>
                  <div className="grid gap-3 rounded-xl bg-soft p-4 sm:grid-cols-3">
                    <label className="setup-field">
                      {tr("Cập nhật trạng thái")}
                      <select
                        value={draft.status}
                        onChange={(e) =>
                          setFeedback((prev) => ({
                            ...prev,
                            [item.id]: { ...draft, status: e.target.value as ReportStatus },
                          }))
                        }
                      >
                        {reportStatuses.map((s) => (
                          <option key={s} value={s}>
                            {tr(statusLabels[s])}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="setup-field">
                      {tr("Phân loại nội bộ")}
                      <input
                        className="ops-input"
                        maxLength={80}
                        placeholder={tr("ví dụ: audio_reading")}
                        value={draft.category}
                        onChange={(e) =>
                          setFeedback((prev) => ({
                            ...prev,
                            [item.id]: { ...draft, category: e.target.value },
                          }))
                        }
                      />
                    </label>
                    <label className="setup-field">
                      {tr("Phản hồi xử lý")}
                      <input
                        className="ops-input"
                        maxLength={1000}
                        placeholder={tr("Ghi chú cách xử lý…")}
                        value={draft.note}
                        onChange={(e) =>
                          setFeedback((prev) => ({
                            ...prev,
                            [item.id]: { ...draft, note: e.target.value },
                          }))
                        }
                      />
                    </label>
                    <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
                      <Button
                        type="button"
                        size="small"
                        disabled={savingId === item.id}
                        onClick={() => void save(item.id)}
                      >
                        {savingId === item.id ? tr("Đang lưu…") : tr("Lưu xử lý")}
                      </Button>
                      {notice?.id === item.id && (
                        <SaveStatusBadge status={notice.tone} detail={notice.text} />
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
