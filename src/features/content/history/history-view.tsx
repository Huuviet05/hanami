"use client";
import { useI18n } from "@/i18n/client";
import { diagnosticError } from "@/features/content/diagnostics";
import { useCallback, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileUp,
  History,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { formatDateTime } from "@/features/quiz/model";
import { ENTITY_LABELS_VI, ENTITY_TYPES, type ImportBatch } from "../shared/types";

type BatchItem = {
  row_number: number;
  sheet_name: string | null;
  item_code: string | null;
  action: string;
  previous_version: number | null;
  resulting_version: number | null;
  column_name: string | null;
  error_message_vi: string | null;
  guidance_vi: string | null;
};

type UndoPreview = {
  can_undo: boolean;
  will_archive: number;
  will_restore: number;
  blockers: { code: string; reason_vi: string }[];
};

const STATUS_LABELS: Record<string, { label: string; tone: "correct" | "consolidating" | "wrong" }> = {
  completed: { label: "Hoàn tất", tone: "correct" },
  partial: { label: "Một phần", tone: "consolidating" },
  processing: { label: "Đang xử lý", tone: "consolidating" },
  failed: { label: "Thất bại", tone: "wrong" },
  undone: { label: "Đã hoàn tác", tone: "wrong" },
};

export function HistoryView({
  initialItems,
  initialTotal,
  isAdmin,
}: {
  initialItems: ImportBatch[];
  initialTotal: number;
  isAdmin: boolean;
}) {
  const tr = useI18n();
  const [items, setItems] = useState<ImportBatch[]>(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(1);
  const [entityType, setEntityType] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [detail, setDetail] = useState<{ open: boolean; batch: ImportBatch | null; items: BatchItem[]; loading: boolean }>({
    open: false,
    batch: null,
    items: [],
    loading: false,
  });

  const [undoState, setUndoState] = useState<{
    open: boolean;
    batch: ImportBatch | null;
    preview: UndoPreview | null;
    reason: string;
    loading: boolean;
    busy: boolean;
    error: string;
  }>({
    open: false,
    batch: null,
    preview: null,
    reason: "",
    loading: false,
    busy: false,
    error: "",
  });

  const loadList = useCallback(async (nextPage = page, nextType = entityType, nextStatus = status) => {
    setLoading(true);
    setError("");
    try {
      const sp = new URLSearchParams({ page: String(nextPage), page_size: "20" });
      if (nextType) sp.set("entity_type", nextType);
      if (nextStatus) sp.set("status", nextStatus);
      const res = await fetch(`/api/v1/admin/content/imports?${sp.toString()}`, { cache: "no-store" });
      if (!res.ok) throw new Error();
      const json = (await res.json()) as { items: ImportBatch[]; total: number };
      setItems(json.items ?? []);
      setTotal(json.total ?? 0);
    } catch {
      setError("Chưa tải được lịch sử nhập hàng loạt.");
    } finally {
      setLoading(false);
    }
  }, [page, entityType, status]);

  async function stopBatch(batch: ImportBatch) {
    if (!window.confirm(tr("Dừng đợt {0}? Các dòng đã ghi sẽ được giữ. Sau khi dừng, bạn có thể xem trước và hoàn tác.", batch.batch_code))) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/v1/admin/content/imports/${batch.id}/stop`, { method: "POST" });
      if (!res.ok) throw new Error();
      setNotice(tr("Đã dừng đợt nhập. Các dòng đã lưu vẫn được giữ."));
      await loadList();
    } catch {
      setError("Chưa dừng được đợt nhập. Hãy tải lại lịch sử để kiểm tra trạng thái.");
    } finally {
      setLoading(false);
    }
  }

  async function openDetail(batch: ImportBatch) {
    setDetail({ open: true, batch, items: [], loading: true });
    try {
      const res = await fetch(`/api/v1/admin/content/imports/${batch.id}`, { cache: "no-store" });
      if (!res.ok) throw new Error();
      const json = (await res.json()) as { batch: ImportBatch; items: BatchItem[] };
      setDetail({ open: true, batch: json.batch, items: json.items ?? [], loading: false });
    } catch {
      setDetail({ open: false, batch: null, items: [], loading: false });
      setError("Không tải được chi tiết lần nhập.");
    }
  }

  async function downloadBatchErrors(batch: ImportBatch, batchItems: BatchItem[]) {
    const issues = batchItems
      .filter((i) => i.action === "error" || i.error_message_vi)
      .map((i) => ({
        sheet: i.sheet_name ?? "",
        row: i.row_number,
        column: i.column_name ?? "row",
        code: i.item_code ?? "",
        severity: i.action === "error" ? ("error" as const) : ("warning" as const),
        reason_vi: i.error_message_vi ?? "",
        guidance_vi: i.guidance_vi ?? "",
      }));
    setError("");
    const res = await fetch("/api/v1/admin/content/import/error-report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ format: "xlsx", batch_code: batch.batch_code, issues }),
    }).catch(() => null);
    if (!res?.ok) return setError("Không tải được báo cáo lỗi. Vui lòng thử lại.");
    const blob = await res.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `hanami-error-report-${batch.batch_code}.xlsx`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function openUndo(batch: ImportBatch) {
    setUndoState({ open: true, batch, preview: null, reason: "", loading: true, busy: false, error: "" });
    try {
      const res = await fetch(`/api/v1/admin/content/imports/${batch.id}/undo`, { cache: "no-store" });
      const json = (await res.json().catch(() => null)) as UndoPreview | null;
      if (!res.ok || !json) {
        setUndoState((s) => ({ ...s, loading: false, error: "Không tải được xem trước hoàn tác." }));
        return;
      }
      setUndoState((s) => ({ ...s, loading: false, preview: json }));
    } catch {
      setUndoState((s) => ({ ...s, loading: false, error: "Lỗi mạng khi kiểm tra điều kiện hoàn tác." }));
    }
  }

  async function confirmUndo() {
    if (!undoState.batch || undoState.busy) return;
    if (undoState.reason.trim().length < 3) {
      setUndoState((s) => ({ ...s, error: "Nhập lý do hoàn tác (tối thiểu 3 ký tự)." }));
      return;
    }
    setUndoState((s) => ({ ...s, busy: true, error: "" }));
    const res = await fetch(`/api/v1/admin/content/imports/${undoState.batch.id}/undo`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: undoState.reason.trim() }),
    }).catch(() => null);
    if (!res) {
      setUndoState((s) => ({ ...s, busy: false, error: "Lỗi kết nối mạng." }));
      return;
    }
    const json = (await res.json().catch(() => ({}))) as {
      batch_code?: string;
      archived_count?: number;
      restored_count?: number;
      message_vi?: string;
    };
    if (!res.ok) {
      setUndoState((s) => ({ ...s, busy: false, error: json.message_vi || "Không thể hoàn tác lần nhập này." }));
      return;
    }
    setUndoState({ open: false, batch: null, preview: null, reason: "", loading: false, busy: false, error: "" });
    setNotice(
      tr("Đã hoàn tác {0}: lưu trữ {1} mục mới, khôi phục {2} mục về phiên bản trước.", json.batch_code, json.archived_count ?? 0, json.restored_count ?? 0),
    );
    await loadList();
  }

  const totalPages = Math.max(1, Math.ceil(total / 20));

  return (
    <div className="grid gap-5">
      {notice && (
        <p role="status" className="rounded-xl bg-sky p-3.5 text-sm font-semibold text-ink-blue">
          {tr(notice)}
        </p>
      )}
      {error && (
        <div role="alert" className="danger-zone flex items-center gap-2 p-3.5 text-sm text-accent">
          <AlertTriangle size={16} />
          {diagnosticError(tr, error)}
        </div>
      )}

      <section className="surface grid min-w-0 gap-4 p-4 sm:p-5">
        <div className="cms-filter-bar">
          <label className="setup-field">
            <span>{tr("Loại học liệu")}</span>
            <select
              value={entityType}
              onChange={(e) => {
                setEntityType(e.target.value);
                setPage(1);
                void loadList(1, e.target.value, status);
              }}
            >
              <option value="">{tr("Tất cả loại")}</option>
              {ENTITY_TYPES.map((t) => (
                <option key={t} value={t}>{tr(ENTITY_LABELS_VI[t])}</option>
              ))}
            </select>
          </label>
          <label className="setup-field">
            <span>{tr("Trạng thái")}</span>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
                void loadList(1, entityType, e.target.value);
              }}
            >
              <option value="">{tr("Mọi trạng thái")}</option>
              <option value="completed">{tr("Hoàn tất")}</option>
              <option value="partial">{tr("Một phần")}</option>
              <option value="failed">{tr("Thất bại")}</option>
              <option value="undone">{tr("Đã hoàn tác")}</option>
            </select>
          </label>
          <Button type="button" variant="ghost" size="small" disabled={loading} onClick={() => void loadList()}>
            <RefreshCw size={15} /> {loading ? tr("Đang tải…") : tr("Làm mới")}
          </Button>
          <Link href="/quan-tri/hoc-lieu/nhap" className={buttonVariants({ size: "small", className: "ml-auto" })}>
            <FileUp size={15} /> {tr("Nhập mới")}
          </Link>
        </div>

        {items.length === 0 ? (
          <div className="grid justify-items-center gap-3 rounded-xl border border-dashed px-5 py-12 text-center">
            <History size={28} className="text-muted" />
            <h2 className="text-lg font-semibold">{tr("Chưa có lần nhập nào")}</h2>
            <p className="max-w-md text-sm text-muted">
              {tr("Mọi lần nhập từ tệp Excel, CSV hoặc JSON sẽ được lưu mã đợt (IMP-...), người thực hiện, kết quả từng dòng và khả năng hoàn tác an toàn.")}
            </p>
            <Link href="/quan-tri/hoc-lieu/nhap" className={buttonVariants({ size: "small" })}>
              {tr("Mở Nhập hàng loạt")}
            </Link>
          </div>
        ) : (
          <div className="lib-table-wrap">
            <table className="lib-table">
              <thead>
                <tr>
                  <th>{tr("Mã đợt")}</th>
                  <th>{tr("Loại")}</th>
                  <th>{tr("Tệp nguồn")}</th>
                  <th>{tr("Người nhập")}</th>
                  <th>{tr("Kết quả")}</th>
                  <th>{tr("Thời gian")}</th>
                  <th>{tr("Trạng thái")}</th>
                  <th>{tr("Thao tác")}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((b) => {
                  const meta = STATUS_LABELS[b.status] ?? { label: b.status, tone: "consolidating" as const };
                  return (
                    <tr key={b.id}>
                      <td className="font-semibold tabular whitespace-nowrap">
                        {b.batch_code}
                        <span className="block text-xs font-normal text-muted uppercase">{b.source_format}</span>
                      </td>
                      <td className="whitespace-nowrap">{tr(ENTITY_LABELS_VI[b.entity_type])}</td>
                      <td className="max-w-xs truncate">{b.file_name}</td>
                      <td className="whitespace-nowrap text-muted">{b.actor_label || "—"}</td>
                      <td className="text-xs tabular whitespace-nowrap">
                        <span className="text-success font-semibold">+{b.created_count}</span> {tr("mới ·")}{" "}
                        {b.updated_count} {tr("sửa ·")} {b.skipped_count} {tr("bỏ qua ·")}{" "}
                        <span className={b.error_count > 0 ? "text-accent font-semibold" : ""}>{b.error_count} {tr("lỗi")}</span>
                        <span className="block text-muted">{b.duration_ms} ms</span>
                      </td>
                      <td className="text-xs text-muted tabular whitespace-nowrap">
                        {formatDateTime(b.created_at, "Asia/Ho_Chi_Minh")}
                      </td>
                      <td>
                        <span className="status-badge" data-tone={meta.tone}>
                          {tr(meta.label)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap">
                        <div className="flex gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="small"
                            aria-label={tr("Xem chi tiết {0}", b.batch_code)}
                            onClick={() => void openDetail(b)}
                          >
                            <Eye size={15} />
                          </Button>
                          {isAdmin && b.status === "processing" && (
                            <Button type="button" variant="outline" size="small" disabled={loading}
                              onClick={() => void stopBatch(b)} aria-label={tr("Dừng nhập {0}", b.batch_code)}>
                              {tr("Dừng nhập")}
                            </Button>
                          )}
                          {isAdmin && ["completed", "partial"].includes(b.status) && b.entity_type !== "lesson" && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="small"
                              aria-label={tr("Hoàn tác {0}", b.batch_code)}
                              onClick={() => void openUndo(b)}
                            >
                              <RotateCcw size={15} />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted tabular">
          <span>
            {tr("Tổng")} {total} {tr("đợt nhập · Trang")} {page}/{totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="small"
              disabled={page <= 1}
              onClick={() => { setPage(page - 1); void loadList(page - 1); }}
            >
              <ChevronLeft size={15} /> {tr("Trước")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="small"
              disabled={page >= totalPages}
              onClick={() => { setPage(page + 1); void loadList(page + 1); }}
            >
              {tr("Sau")} <ChevronRight size={15} />
            </Button>
          </div>
        </div>
      </section>

      {!isAdmin && (
        <p className="text-xs text-muted">
          {tr("Biên tập viên có thể xem chi tiết và tải báo cáo lỗi. Thao tác hoàn tác lần nhập chỉ dành cho quản trị viên (admin).")}
        </p>
      )}

      <Dialog
        open={detail.open}
        size="wide"
        title={detail.batch ? tr("Chi tiết lần nhập {0}", detail.batch.batch_code) : tr("Đang tải…")}
        onClose={() => setDetail({ open: false, batch: null, items: [], loading: false })}
      >
        {detail.loading && <p className="text-sm text-muted">{tr("Đang tải danh sách dòng…")}</p>}
        {detail.batch && !detail.loading && (
          <div className="grid gap-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-soft p-3.5 tabular">
              <span>
                <strong>{detail.batch.file_name}</strong> · {detail.batch.total_rows} {tr("dòng ·")}{" "}
                {detail.batch.duration_ms} ms
              </span>
              {detail.items.some((i) => i.action === "error" || i.error_message_vi) && (
                <Button
                  type="button"
                  size="small"
                  variant="outline"
                  onClick={() => void downloadBatchErrors(detail.batch!, detail.items)}
                >
                  <Download size={14} /> {tr("Tải báo cáo lỗi")}
                </Button>
              )}
            </div>
            {detail.batch.undo_reason && (
              <p className="text-xs text-accent">
                {tr("Đã hoàn tác:")} {detail.batch.undo_reason}
              </p>
            )}
            <div className="lib-table-wrap">
              <table className="lib-table">
                <thead>
                  <tr>
                    <th>{tr("Dòng")}</th>
                    <th>{tr("Mã")}</th>
                    <th>{tr("Kết quả")}</th>
                    <th>{tr("Phiên bản")}</th>
                    <th>{tr("Ghi chú")}</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="tabular">{it.row_number}</td>
                      <td className="tabular font-semibold">{it.item_code || "—"}</td>
                      <td>{it.action}</td>
                      <td className="tabular">
                        {it.previous_version ?? "—"} → {it.resulting_version ?? "—"}
                      </td>
                      <td className="text-xs text-muted">{it.error_message_vi ? diagnosticError(tr, it.error_message_vi) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Dialog>

      <Dialog
        open={undoState.open}
        title={undoState.batch ? tr("Hoàn tác {0}", undoState.batch.batch_code) : tr("Hoàn tác lần nhập")}
        description={tr("Hệ thống chỉ lưu trữ mục mới chưa bị sửa và khôi phục bản nháp về snapshot trước đó. Không bao giờ xóa dữ liệu đã xuất bản hoặc đang liên kết trong bài học.")}
        onClose={() => setUndoState((s) => ({ ...s, open: false }))}
      >
        <div className="grid gap-4 text-sm">
          {undoState.loading && <p className="text-muted">{tr("Đang kiểm tra điều kiện an toàn…")}</p>}
          {undoState.error && (
            <p role="alert" className="danger-zone p-3 text-accent">{diagnosticError(tr, undoState.error)}</p>
          )}
          {undoState.preview && (
            <>
              <div className="rounded-xl border border-line bg-soft p-3.5 tabular grid gap-1">
                <p>{tr("Sẽ lưu trữ (mục tạo mới):")} <strong>{undoState.preview.will_archive}</strong></p>
                <p>{tr("Sẽ khôi phục bản trước (mục cập nhật):")} <strong>{undoState.preview.will_restore}</strong></p>
              </div>
              {undoState.preview.blockers.length > 0 && (
                <div className="danger-zone grid gap-1 p-3 text-xs text-accent">
                  <strong>{tr("Không thể hoàn tác vì có điều kiện chặn:")}</strong>
                  <ul className="list-disc pl-4">
                    {undoState.preview.blockers.slice(0, 6).map((bl, idx) => (
                      <li key={idx}><strong>{bl.code}:</strong> {diagnosticError(tr, bl.reason_vi)}</li>
                    ))}
                  </ul>
                </div>
              )}
              {undoState.preview.can_undo && (
                <label className="text-sm font-medium">
                  {tr("Lý do hoàn tác *")}
                  <textarea
                    className="ops-input min-h-20"
                    placeholder={tr("Ví dụ: Tệp Excel nhập sai cấp độ JLPT, cần nhập lại bản đã sửa.")}
                    value={undoState.reason}
                    onChange={(e) => setUndoState((s) => ({ ...s, reason: e.target.value, error: "" }))}
                  />
                </label>
              )}
            </>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setUndoState((s) => ({ ...s, open: false }))}>
              {tr("Đóng")}
            </Button>
            {undoState.preview?.can_undo && (
              <Button type="button" disabled={undoState.busy} onClick={() => void confirmUndo()}>
                <RotateCcw size={15} /> {undoState.busy ? tr("Đang hoàn tác…") : tr("Xác nhận hoàn tác")}
              </Button>
            )}
          </div>
        </div>
      </Dialog>
    </div>
  );
}
