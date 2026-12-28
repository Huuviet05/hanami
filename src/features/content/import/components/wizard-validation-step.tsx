"use client";
import { useI18n } from "@/i18n/client";
import { diagnosticError } from "@/features/content/diagnostics";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  GitCompare,
  Pencil,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { ValidatedImportRow, ValidationIssue } from "../../shared/types";
import type { ValidationSummaryDto, WizardDuplicateDiff } from "./wizard-types";

type FilterKey = "all" | "valid" | "error" | "warning" | "duplicate" | "skipped";

const FILTER_LABELS: Record<FilterKey, string> = {
  all: "Tất cả",
  valid: "Hợp lệ",
  error: "Có lỗi",
  warning: "Cảnh báo",
  duplicate: "Trùng lặp",
  skipped: "Sẽ bỏ qua",
};

const PAGE_SIZE = 50;

export function WizardValidationStep({
  isLesson,
  rows,
  lessonIssues,
  lessonOk,
  summary,
  headers,
  mapping,
  busy,
  onEditRow,
  onRevalidate,
  onBack,
  onNext,
}: {
  isLesson: boolean;
  rows: ValidatedImportRow[];
  lessonIssues: ValidationIssue[];
  lessonOk: boolean;
  summary: ValidationSummaryDto;
  headers: string[];
  mapping: Record<string, string>;
  busy: boolean;
  onEditRow: (rowNumber: number, updates: Record<string, string>) => void;
  onRevalidate: () => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const tr = useI18n();
  const [filter, setFilter] = useState<FilterKey>("all");
  const [page, setPage] = useState(1);
  const [editingRow, setEditingRow] = useState<ValidatedImportRow | null>(null);
  const [editValues, setEditValues] = useState<Record<string, string>>({});
  const [diff, setDiff] = useState<WizardDuplicateDiff | null>(null);
  const [reportFailed, setReportFailed] = useState(false);
  const [reportBusy, setReportBusy] = useState(false);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (filter === "all") return true;
      if (filter === "valid") return r.status === "valid";
      if (filter === "error") return r.status === "error";
      if (filter === "warning") return r.issues.some((i) => i.severity === "warning") && r.status !== "error";
      if (filter === "duplicate") return Boolean(r.duplicate);
      if (filter === "skipped") return r.status === "skipped";
      return true;
    });
  }, [rows, filter]);

  const allIssues = useMemo(
    () => (isLesson ? lessonIssues : rows.flatMap((r) => r.issues)),
    [isLesson, lessonIssues, rows],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const slice = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  async function downloadErrorReport(format: "xlsx" | "csv") {
    setReportBusy(true);
    setReportFailed(false);
    try {
      const res = await fetch("/api/v1/admin/content/import/error-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ format, issues: allIssues }),
      });
      if (!res.ok) return setReportFailed(true);
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `hanami-error-report.${format}`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch {
      setReportFailed(true);
    } finally {
      setReportBusy(false);
    }
  }

  function openQuickEdit(row: ValidatedImportRow) {
    setEditingRow(row);
    setEditValues({ ...row.raw });
  }

  function applyQuickEdit() {
    if (!editingRow) return;
    const updates: Record<string, string> = {};
    for (const [h, val] of Object.entries(editValues)) {
      if (val !== editingRow.raw[h]) updates[h] = val;
    }
    setEditingRow(null);
    onEditRow(editingRow.row_number, updates);
  }

  const canProceed = isLesson
    ? lessonOk
    : rows.some((r) => r.normalized && r.status !== "error" && r.status !== "skipped");

  return (
    <div className="grid gap-5">
      {reportFailed && <p role="alert" className="text-sm text-accent">{tr("Không tải được báo cáo lỗi. Vui lòng thử lại.")}</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="surface p-3.5">
          <span className="text-xs text-muted">{tr("Tổng số dòng")}</span>
          <strong className="mt-0.5 block text-xl tabular">{summary.total}</strong>
        </div>
        <div className="surface p-3.5">
          <span className="text-xs text-muted">{tr("Hợp lệ")}</span>
          <strong className="mt-0.5 block text-xl text-success tabular">{summary.valid}</strong>
        </div>
        <div className="surface p-3.5">
          <span className="text-xs text-muted">{tr("Có lỗi")}</span>
          <strong className={`mt-0.5 block text-xl tabular ${summary.error > 0 ? "text-accent" : ""}`}>
            {summary.error}
          </strong>
        </div>
        <div className="surface p-3.5">
          <span className="text-xs text-muted">{tr("Cảnh báo")}</span>
          <strong className="mt-0.5 block text-xl text-ink-blue tabular">{summary.warning}</strong>
        </div>
        <div className="surface p-3.5">
          <span className="text-xs text-muted">{tr("Trùng trong tệp")}</span>
          <strong className="mt-0.5 block text-xl tabular">{summary.duplicate_in_file}</strong>
        </div>
        <div className="surface p-3.5">
          <span className="text-xs text-muted">{tr("Trùng với kho")}</span>
          <strong className="mt-0.5 block text-xl tabular">{summary.duplicate_in_db}</strong>
        </div>
        <div className="surface p-3.5">
          <span className="text-xs text-muted">{tr("Dự kiến tạo mới")}</span>
          <strong className="mt-0.5 block text-xl text-success tabular">{summary.will_create}</strong>
        </div>
        <div className="surface p-3.5">
          <span className="text-xs text-muted">{tr("Bỏ qua / cập nhật")}</span>
          <strong className="mt-0.5 block text-xl tabular">
            {summary.skipped} / {summary.will_update}
          </strong>
        </div>
      </div>

      {isLesson ? (
        <section className="surface grid gap-3 p-5">
          <div className="flex items-center gap-2 font-semibold">
            {lessonOk ? (
              <>
                <CheckCircle2 className="text-success" size={18} />
                {tr("Gói bài học hợp lệ về cấu trúc (sẽ lưu ở trạng thái draft).")}
              </>
            ) : (
              <>
                <AlertTriangle className="text-accent" size={18} />
                {tr("Gói bài học còn lỗi cần khắc phục trước khi nhập.")}
              </>
            )}
          </div>
          {lessonIssues.length > 0 && (
            <ul className="divide-y text-sm">
              {lessonIssues.map((i, idx) => (
                <li key={idx} className="grid gap-0.5 py-2.5">
                  <span className={i.severity === "error" ? "font-semibold text-accent" : "font-semibold text-ink-blue"}>
                    {i.sheet ? `${i.sheet} · ` : ""}{tr("Dòng")} {i.row}: {diagnosticError(tr, i.reason_vi)}
                  </span>
                  <span className="text-xs text-muted">{diagnosticError(tr, i.guidance_vi)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <section className="surface grid min-w-0 gap-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div role="tablist" aria-label={tr("Lọc kết quả kiểm tra")} className="lib-tabs">
              {(Object.keys(FILTER_LABELS) as FilterKey[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={filter === k}
                  onClick={() => { setFilter(k); setPage(1); }}
                >
                  {tr(FILTER_LABELS[k])}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {allIssues.length > 0 && (
                <>
                  <Button type="button" variant="outline" size="small" disabled={reportBusy} onClick={() => void downloadErrorReport("xlsx")}>
                    <Download size={14} /> {tr("Báo cáo lỗi (.xlsx)")}
                  </Button>
                  <Button type="button" variant="outline" size="small" disabled={reportBusy} onClick={() => void downloadErrorReport("csv")}>
                    <Download size={14} /> {tr("Báo cáo lỗi (.csv)")}
                  </Button>
                </>
              )}
              <Button type="button" variant="soft" size="small" disabled={busy} onClick={onRevalidate}>
                <RefreshCw size={14} /> {busy ? tr("Đang kiểm tra…") : tr("Kiểm tra lại")}
              </Button>
            </div>
          </div>

          <div className="lib-table-wrap">
            <table className="lib-table">
              <thead>
                <tr>
                  <th>{tr("Dòng")}</th>
                  <th>{tr("Trạng thái")}</th>
                  <th>{tr("Mã")}</th>
                  <th>{tr("Nội dung chính")}</th>
                  <th>{tr("Chi tiết lỗi / cảnh báo")}</th>
                  <th>{tr("Thao tác")}</th>
                </tr>
              </thead>
              <tbody>
                {slice.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-muted">
                      {tr("Không có dòng nào thuộc nhóm lọc này.")}
                    </td>
                  </tr>
                ) : (
                  slice.map((row) => {
                    const tone =
                      row.status === "error"
                        ? "wrong"
                        : row.status === "valid"
                          ? "correct"
                          : "consolidating";
                    const label =
                      row.status === "error"
                        ? tr("Có lỗi")
                        : row.status === "valid"
                          ? tr("Hợp lệ")
                          : row.status === "duplicate"
                            ? tr("Trùng lặp")
                            : row.status === "skipped"
                              ? tr("Bỏ qua")
                              : tr("Cảnh báo");
                    return (
                      <tr key={`${row.sheet_name ?? ""}-${row.row_number}`} data-status={row.status}>
                        <td className="tabular font-semibold whitespace-nowrap">{row.row_number}</td>
                        <td>
                          <span className="status-badge" data-tone={tone}>
                            {tr(label)}
                          </span>
                        </td>
                        <td className="tabular whitespace-nowrap">
                          {row.normalized?.code || row.raw.sense_id || row.raw.code || "—"}
                        </td>
                        <td lang="ja" className="max-w-xs">
                          <strong>{row.normalized?.primary_text || "—"}</strong>
                          {row.normalized?.reading_text && (
                            <span className="block text-xs text-muted">{row.normalized.reading_text}</span>
                          )}
                          {row.normalized?.meaning_vi && (
                            <span className="block text-xs">{row.normalized.meaning_vi}</span>
                          )}
                        </td>
                        <td className="max-w-md text-xs">
                          {row.issues.length === 0 ? (
                            <span className="text-success">{tr("Không phát hiện lỗi.")}</span>
                          ) : (
                            <ul className="grid gap-1">
                              {row.issues.slice(0, 3).map((iss, i) => (
                                <li key={i}>
                                  <strong className={iss.severity === "error" ? "text-accent" : "text-ink-blue"}>
                                    {diagnosticError(tr, iss.reason_vi)}
                                  </strong>
                                  {iss.severity === "error" && iss.value && (
                                    <span className="block wrap-anywhere">
                                      {tr("Giá trị")} · <bdi>{iss.value}</bdi>
                                    </span>
                                  )}
                                  <span className="block text-muted">{diagnosticError(tr, iss.guidance_vi)}</span>
                                </li>
                              ))}
                              {row.issues.length > 3 && (
                                <li className="text-muted">+{row.issues.length - 3} {tr("lưu ý khác")}</li>
                              )}
                            </ul>
                          )}
                        </td>
                        <td className="whitespace-nowrap">
                          <div className="flex gap-1">
                            {row.status !== "skipped" && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="small"
                                aria-label={tr("Sửa nhanh dòng {0}", row.row_number)}
                                onClick={() => openQuickEdit(row)}
                              >
                                <Pencil size={15} />
                              </Button>
                            )}
                            {row.duplicate && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="small"
                                aria-label={tr("So sánh trùng dòng {0}", row.row_number)}
                                onClick={() => setDiff({ row, match: row.duplicate! })}
                              >
                                <GitCompare size={15} />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted tabular">
            <span>
              {tr("Hiển thị")} {slice.length}/{filtered.length} {tr("dòng · Trang")} {page}/{totalPages}
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="small"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft size={15} /> {tr("Trước")}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="small"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                {tr("Sau")} <ChevronRight size={15} />
              </Button>
            </div>
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="outline" onClick={onBack}>
          <ArrowLeft size={16} /> {tr("Quay lại ánh xạ")}
        </Button>
        <Button type="button" disabled={!canProceed || busy} onClick={onNext}>
          {tr("Tiếp tục xác nhận")} <ArrowRight size={16} />
        </Button>
      </div>

      <Dialog
        open={Boolean(editingRow)}
        size="wide"
        title={editingRow ? tr("Sửa nhanh dòng {0}", editingRow.row_number) : ""}
        description={tr("Sau khi lưu sửa nhanh, hệ thống tự chạy kiểm tra lại dữ liệu với máy chủ.")}
        onClose={() => setEditingRow(null)}
      >
        {editingRow && (
          <div className="grid gap-3">
            {headers.map((h) => (
              <label key={h} className="text-sm font-medium">
                {h}
                {mapping[h] && <span className="ml-2 text-xs text-muted">→ {mapping[h]}</span>}
                <input
                  className="ops-input"
                  value={editValues[h] ?? ""}
                  onChange={(e) => setEditValues((prev) => ({ ...prev, [h]: e.target.value }))}
                />
              </label>
            ))}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setEditingRow(null)}>
                {tr("Hủy")}
              </Button>
              <Button type="button" onClick={applyQuickEdit}>
                {tr("Lưu & kiểm tra lại")}
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      <Dialog
        open={Boolean(diff)}
        size="wide"
        title={diff ? tr("So sánh trùng lặp · Dòng {0}", diff.row.row_number) : ""}
        onClose={() => setDiff(null)}
      >
        {diff && (
          <div className="grid gap-4">
            <p className="text-sm font-semibold text-ink-blue">{diagnosticError(tr, diff.match.message_vi)}</p>
            <div className="diff-grid">
              <div className="diff-col grid gap-1.5">
                <strong className="text-xs text-muted">{tr("Dữ liệu trong tệp")}</strong>
                <p><strong>{tr("Mã:")}</strong> {diff.row.normalized?.code}</p>
                <p lang="ja"><strong>{tr("Chính:")}</strong> {diff.row.normalized?.primary_text}</p>
                <p lang="ja"><strong>{tr("Đọc:")}</strong> {diff.row.normalized?.reading_text || "—"}</p>
                <p><strong>{tr("Nghĩa:")}</strong> {diff.row.normalized?.meaning_vi || "—"}</p>
                <p><strong>{tr("Cấp độ:")}</strong> {diff.row.normalized?.level}</p>
              </div>
              <div className="diff-col grid gap-1.5">
                <strong className="text-xs text-muted">
                  {diff.match.scope === "database"
                    ? tr("Bản ghi trong Kho học liệu")
                    : tr("Dòng {0} trong cùng tệp", diff.match.matched_row)}
                </strong>
                {diff.match.existing ? (
                  <>
                    <p><strong>{tr("Mã:")}</strong> {diff.match.existing.code} (v{diff.match.existing.version})</p>
                    <p lang="ja"><strong>{tr("Chính:")}</strong> {diff.match.existing.primary_text}</p>
                    <p lang="ja"><strong>{tr("Đọc:")}</strong> {diff.match.existing.reading_text || "—"}</p>
                    <p><strong>{tr("Nghĩa:")}</strong> {diff.match.existing.meaning_vi || "—"}</p>
                    <p><strong>{tr("Trạng thái:")}</strong> {diff.match.existing.status}</p>
                  </>
                ) : (
                  <p className="text-muted">{tr("Đối chiếu theo dòng")} {diff.match.matched_row} {tr("trong tệp tải lên.")}</p>
                )}
              </div>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
