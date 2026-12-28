"use client";
import { useI18n } from "@/i18n/client";
import { diagnosticError } from "@/features/content/diagnostics";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FilePlus2,
  FolderOpen,
  History,
  Pencil,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  VolumeX,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { formatDateTime } from "@/features/quiz/model";
import { formatPlacementLabel, formatShortPlacement } from "../shared/placements";
import {
  CONTENT_STATUS_LABELS_VI,
  ENTITY_LABELS_VI,
  JLPT_LEVELS,
  LIBRARY_ENTITY_TYPES,
  type ContentItem,
  type LibraryEntityType,
} from "../shared/types";
import { ItemEditorDialog } from "./item-editor-dialog";

type ItemDetail = {
  item: ContentItem;
  revisions: {
    version: number;
    action: string;
    reason: string | null;
    created_at: string;
  }[];
  linked_lessons: {
    lesson_revision_id: string;
    lesson_id: string;
    revision: number;
    title_vi: string;
    published_at: string | null;
    linked_version: number;
  }[];
};

const PAGE_SIZE = 25;

function statusTone(status: ContentItem["status"]): "correct" | "consolidating" | "wrong" {
  if (status === "published" || status === "reviewed") return "correct";
  if (status === "archived") return "wrong";
  return "consolidating";
}

export function LibraryTable({
  role = "editor",
  initialType = "vocabulary",
  initialLevel = "",
  initialItems,
  initialTotal = 0,
  initialTopics = [],
}: {
  role?: string;
  initialType?: LibraryEntityType;
  initialLevel?: string;
  initialItems?: ContentItem[];
  initialTotal?: number;
  initialTopics?: string[];
}) {
  const tr = useI18n();
  const [type, setType] = useState<LibraryEntityType>(initialType);
  const [items, setItems] = useState<ContentItem[]>(initialItems ?? []);
  const hasInitialPage = useRef(initialItems !== undefined);
  const [total, setTotal] = useState(initialTotal);
  const [topics, setTopics] = useState<string[]>(initialTopics);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [level, setLevel] = useState(initialLevel);
  const [status, setStatus] = useState("");
  const [topic, setTopic] = useState("");
  const [missingMedia, setMissingMedia] = useState(false);
  const [sort, setSort] = useState<"updated_desc" | "updated_asc" | "created_desc" | "created_asc" | "code_asc">("updated_desc");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | { count: number; code: string; reason: string }>("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState<{ open: boolean; item: ContentItem | null }>({ open: false, item: null });
  const [detail, setDetail] = useState<{ open: boolean; loading: boolean; data: ItemDetail | null }>({
    open: false,
    loading: false,
    data: null,
  });
  const [exportOpen, setExportOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [workflowBusy, setWorkflowBusy] = useState(false);
  const [rightsDialog, setRightsDialog] = useState<{ open: boolean; ids: string[]; reason: string }>({
    open: false,
    ids: [],
    reason: "",
  });

  useEffect(() => {
    const id = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
      setPage(1);
    }, 220);
    return () => window.clearTimeout(id);
  }, [query]);

  const fetchItems = useCallback(async (blocked?: { code: string; reason_vi: string }[]) => {
    setLoading(true);
    const first = blocked?.[0];
    setError(first ? { count: blocked?.length ?? 0, code: first.code, reason: first.reason_vi } : "");
    try {
      const sp = new URLSearchParams();
      sp.set("item_type", type);
      sp.set("page", String(page));
      sp.set("page_size", String(PAGE_SIZE));
      sp.set("sort", sort);
      if (debouncedQuery) sp.set("query", debouncedQuery);
      if (level) sp.set("level", level);
      if (status) sp.set("status", status);
      if (topic) sp.set("topic", topic);
      if (missingMedia) sp.set("missing_media", "1");
      const res = await fetch(`/api/v1/admin/content?${sp.toString()}`, { cache: "no-store" });
      if (!res.ok) throw new Error();
      const json = (await res.json()) as {
        items: ContentItem[];
        total: number;
        topics: string[];
      };
      setItems(json.items ?? []);
      setTotal(json.total ?? 0);
      setTopics(json.topics ?? []);
      setSelected(new Set());
    } catch {
      setError("Chưa tải được dữ liệu Thư viện học liệu. Thử tải lại.");
    } finally {
      setLoading(false);
    }
  }, [type, page, sort, debouncedQuery, level, status, topic, missingMedia]);

  useEffect(() => {
    // The server already fetched this page. A second response could clear
    // selections made during hydration or immediately before a locale switch.
    if (hasInitialPage.current && type === initialType && level === initialLevel && page === 1 &&
        !debouncedQuery && !status && !topic && !missingMedia && sort === "updated_desc") return;
    hasInitialPage.current = false;
    let cancelled = false;
    const sp = new URLSearchParams();
    sp.set("item_type", type);
    sp.set("page", String(page));
    sp.set("page_size", String(PAGE_SIZE));
    sp.set("sort", sort);
    if (debouncedQuery) sp.set("query", debouncedQuery);
    if (level) sp.set("level", level);
    if (status) sp.set("status", status);
    if (topic) sp.set("topic", topic);
    if (missingMedia) sp.set("missing_media", "1");
    fetch(`/api/v1/admin/content?${sp.toString()}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("fetch"))))
      .then((json: { items: ContentItem[]; total: number; topics: string[] }) => {
        if (cancelled) return;
        setItems(json.items ?? []);
        setTotal(json.total ?? 0);
        setTopics(json.topics ?? []);
        setSelected(new Set());
        setError("");
      })
      .catch(() => {
        if (!cancelled) setError("Chưa tải được dữ liệu Thư viện học liệu. Thử tải lại.");
      });
    return () => {
      cancelled = true;
    };
  }, [type, page, sort, debouncedQuery, level, status, topic, missingMedia, initialType, initialLevel]);

  async function openDetail(id: string) {
    setDetail({ open: true, loading: true, data: null });
    try {
      const res = await fetch(`/api/v1/admin/content/${id}`, { cache: "no-store" });
      if (!res.ok) throw new Error();
      const data = (await res.json()) as ItemDetail;
      setDetail({ open: true, loading: false, data });
    } catch {
      setDetail({ open: false, loading: false, data: null });
      setError("Không tải được chi tiết mục học liệu.");
    }
  }

  async function bulkArchive(action: "archive" | "restore") {
    const ids = [...selected];
    if (ids.length === 0) return;
    setNotice("");
    setError("");
    const res = await fetch("/api/v1/admin/content/archive", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids, action }),
    }).catch(() => null);
    if (!res) return setError("Không thể kết nối máy chủ để cập nhật trạng thái.");
    const json = (await res.json().catch(() => ({}))) as {
      changed?: number;
      blocked?: { code: string; reason_vi: string }[];
      message_vi?: string;
    };
    if (!res.ok) {
      setError(json.message_vi || "Không thể thay đổi trạng thái mục đã chọn.");
      return;
    }
    if (json.changed) {
      setNotice(tr("{0} {1} mục.{2}", action === "archive" ? tr("Đã lưu trữ") : tr("Đã khôi phục"), json.changed, ""));
    }
    await fetchItems(json.blocked);
  }

  async function runWorkflow(
    action: "mark_reviewed" | "approve_rights" | "publish" | "unpublish",
    ids: string[],
    reason?: string,
  ) {
    if (ids.length === 0 || workflowBusy) return;
    setWorkflowBusy(true);
    setNotice("");
    setError("");
    try {
      const res = await fetch("/api/v1/admin/content/workflow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ids, ...(reason ? { reason } : {}) }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        changed?: number;
        published_count?: number;
        published_placements?: number;
        blocked?: { code: string; reason_vi: string }[];
        message_vi?: string;
      };
      if (!res.ok) {
        setError(json.message_vi || "Không thể cập nhật trạng thái duyệt hoặc xuất bản.");
        return;
      }
      if (action === "publish") {
        if ((json.published_count ?? 0) > 0 || (json.published_placements ?? 0) > 0) {
          setNotice(
            tr("Đã xuất bản {0} mục ({1} vị trí bộ từ vựng).", json.published_count ?? 0, json.published_placements ?? 0),
          );
        }
      } else if ((json.changed ?? 0) > 0 || !json.blocked?.length) {
        const label =
          action === "mark_reviewed"
            ? tr("Đã đánh dấu đã duyệt nội dung")
            : action === "approve_rights"
              ? tr("Đã xác nhận quyền sử dụng")
              : tr("Đã ẩn khỏi kho chung");
        setNotice(tr("{0} cho {1} mục.", label, json.changed ?? 0));
      }
      setRightsDialog({ open: false, ids: [], reason: "" });
      setDetail({ open: false, loading: false, data: null });
      await fetchItems(json.blocked);
    } catch {
      setError("Không thể kết nối máy chủ để cập nhật trạng thái.");
    } finally {
      setWorkflowBusy(false);
    }
  }

  async function handleExport(format: "xlsx" | "csv" | "json", scope: "selected" | "filtered" | "type") {
    setExportBusy(true);
    setError("");
    try {
      const res = await fetch("/api/v1/admin/content/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          format,
          scope,
          item_type: type,
          ids: scope === "selected" ? [...selected] : undefined,
          filters:
            scope === "filtered"
              ? {
                  item_type: type,
                  level: level || undefined,
                  status: status || undefined,
                  topic: topic || undefined,
                  missing_media: missingMedia || undefined,
                  query: debouncedQuery || undefined,
                }
              : undefined,
        }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { message_vi?: string };
        setError(j.message_vi || "Chức năng xuất tệp chưa sẵn sàng hoặc có lỗi.");
        return;
      }
      const blob = await res.blob();
      const cd = res.headers.get("Content-Disposition") ?? "";
      const match = cd.match(/filename="?([^"]+)"?/);
      const name = match?.[1] ?? `hanami-${type}.${format}`;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      URL.revokeObjectURL(a.href);
      setExportOpen(false);
      setNotice(tr("Đã xuất {0}.", name));
    } catch {
      setError("Không thể xuất tệp lúc này.");
    } finally {
      setExportBusy(false);
    }
  }

  const allChecked = items.length > 0 && items.every((i) => selected.has(i.id));
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  function toggleAll() {
    if (allChecked) {
      setSelected(new Set());
    } else {
      setSelected(new Set(items.map((i) => i.id)));
    }
  }

  function toggleOne(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="grid min-w-0 gap-5">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label={tr("Loại học liệu")} className="lib-tabs">
          {LIBRARY_ENTITY_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={type === t}
              onClick={() => {
                setType(t);
                setTopic("");
                setPage(1);
              }}
            >
              {tr(ENTITY_LABELS_VI[t])}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => setEditing({ open: true, item: null })}>
            <FilePlus2 size={16} />
            {tr("Tạo")} {tr(ENTITY_LABELS_VI[type]).toLowerCase()}
          </Button>
          <Button type="button" variant="outline" onClick={() => setExportOpen(true)}>
            <Download size={16} />
            {tr("Xuất dữ liệu")}
          </Button>
          <Link href={`/quan-tri/hoc-lieu/nhap?type=${type}`} className={buttonVariants({ variant: "soft" })}>
            {tr("Nhập hàng loạt")}
          </Link>
        </div>
      </div>

      {notice && (
        <p role="status" className="rounded-xl bg-sky p-3 text-sm font-semibold text-ink-blue">
          {tr(notice)}
        </p>
      )}
      {error && (
        <div role="alert" className="danger-zone flex flex-wrap items-center justify-between gap-3 p-3.5 text-sm text-accent">
          <span className="flex items-center gap-2">
            <AlertTriangle size={16} />
            {typeof error === "string" ? diagnosticError(tr, error)
              : tr("Chưa thể hoàn tất ({0} mục bị chặn): {1} — {2}", error.count, error.code, diagnosticError(tr, error.reason))}
          </span>
          <Button type="button" variant="outline" size="small" onClick={() => void fetchItems()}>
            {tr("Thử lại")}
          </Button>
        </div>
      )}

      <section className="surface grid min-w-0 gap-4 p-4 sm:p-5" aria-label={tr("Danh sách thư viện học liệu")}>
        <div className="cms-filter-bar">
          <label className="relative min-w-56 flex-1">
            <span className="sr-only">{tr("Tìm Kanji, kana hoặc nghĩa tiếng Việt")}</span>
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
            <input
              className="ops-input !mt-0 !pl-9"
              placeholder={tr("Tìm Kanji, hiragana, katakana, nghĩa (vd: nuoc → nước)…")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <label className="setup-field">
            <span>{tr("Cấp độ")}</span>
            <select value={level} onChange={(e) => { setLevel(e.target.value); setPage(1); }}>
              <option value="">{tr("Tất cả")}</option>
              {JLPT_LEVELS.map((lv) => (
                <option key={lv} value={lv}>{lv}</option>
              ))}
            </select>
          </label>
          <label className="setup-field">
            <span>{tr("Trạng thái")}</span>
            <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
              <option value="">{tr("Đang dùng")}</option>
              <option value="draft">{tr("Bản nháp")}</option>
              <option value="reviewed">{tr("Đã kiểm duyệt")}</option>
              <option value="published">{tr("Đã xuất bản")}</option>
              <option value="archived">{tr("Đã lưu trữ")}</option>
              <option value="all">{tr("Tất cả")}</option>
            </select>
          </label>
          {topics.length > 0 && (
            <label className="setup-field">
              <span>{tr("Chủ đề")}</span>
              <select value={topic} onChange={(e) => { setTopic(e.target.value); setPage(1); }}>
                <option value="">{tr("Tất cả chủ đề")}</option>
                {topics.map((tp) => <option key={tp} value={tp}>{tp}</option>)}
              </select>
            </label>
          )}
          <label className="setup-field">
            <span>{tr("Sắp xếp")}</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
            >
              <option value="updated_desc">{tr("Mới cập nhật")}</option>
              <option value="updated_asc">{tr("Cũ cập nhật")}</option>
              <option value="created_desc">{tr("Mới tạo")}</option>
              <option value="created_asc">{tr("Cũ tạo")}</option>
              <option value="code_asc">{tr("Mã A → Z")}</option>
            </select>
          </label>
          <label className="ops-check min-h-11 whitespace-nowrap">
            <input
              type="checkbox"
              checked={missingMedia}
              onChange={(e) => { setMissingMedia(e.target.checked); setPage(1); }}
            />
            <span>{tr("Thiếu media")}</span>
          </label>
          <Button type="button" variant="ghost" size="small" disabled={loading} onClick={() => void fetchItems()}>
            <RefreshCw size={15} />
            {loading ? tr("Đang tải…") : tr("Làm mới")}
          </Button>
        </div>

        {selected.size > 0 && (
          <div className="lib-bulk-bar" role="region" aria-label={tr("Thao tác hàng loạt")}>
            <span className="font-semibold tabular">{tr("Đã chọn")} {selected.size} {tr("mục")}</span>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="small"
                variant="outline"
                disabled={workflowBusy}
                onClick={() => void runWorkflow("mark_reviewed", [...selected])}
              >
                <CheckCircle2 size={14} /> {tr("Duyệt nội dung")}
              </Button>
              <Button
                type="button"
                size="small"
                variant="outline"
                disabled={workflowBusy}
                onClick={() => setRightsDialog({ open: true, ids: [...selected], reason: "" })}
              >
                <ShieldCheck size={14} /> {tr("Xác nhận quyền")}
              </Button>
              {role === "admin" && (
                <Button
                  type="button"
                  size="small"
                  disabled={workflowBusy}
                  onClick={() => void runWorkflow("publish", [...selected])}
                >
                  <Send size={14} /> {tr("Xuất bản")}
                </Button>
              )}
              <Button type="button" size="small" variant="outline" onClick={() => void handleExport("xlsx", "selected")}>
                <Download size={14} /> {tr("Xuất đã chọn")}
              </Button>
              <Button type="button" size="small" variant="outline" onClick={() => void bulkArchive("archive")}>
                <Archive size={14} /> {tr("Lưu trữ")}
              </Button>
              {status === "archived" || status === "all" ? (
                <Button type="button" size="small" variant="outline" onClick={() => void bulkArchive("restore")}>
                  <ArchiveRestore size={14} /> {tr("Khôi phục")}
                </Button>
              ) : null}
            </div>
          </div>
        )}

        {items.length === 0 && !loading ? (
          <div className="grid justify-items-center gap-3 rounded-xl border border-dashed px-5 py-12 text-center">
            <FolderOpen size={28} className="text-muted" />
            <h2 className="text-lg font-semibold">
              {tr("Chưa có")} {tr(ENTITY_LABELS_VI[type]).toLowerCase()} {tr("khớp bộ lọc")}
            </h2>
            <p className="max-w-md text-sm text-muted">
              {tr("Tạo mới trực tiếp từng mục hoặc dùng Nhập hàng loạt từ tệp Excel, CSV, JSON mẫu của Hanami.")}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button type="button" size="small" onClick={() => setEditing({ open: true, item: null })}>
                <FilePlus2 size={15} /> {tr("Tạo mục đầu tiên")}
              </Button>
              <Link href={`/quan-tri/hoc-lieu/nhap?type=${type}`} className={buttonVariants({ variant: "outline", size: "small" })}>
                {tr("Mở Nhập hàng loạt")}
              </Link>
            </div>
          </div>
        ) : (
          <div className="lib-table-wrap">
            <table className="lib-table">
              <thead>
                <tr>
                  <th style={{ width: 40 }}>
                    <input
                      type="checkbox"
                      aria-label={tr("Chọn tất cả dòng trên trang")}
                      disabled={loading || workflowBusy}
                      checked={allChecked}
                      onChange={toggleAll}
                    />
                  </th>
                  <th>{tr("Mã")}</th>
                  <th>{type === "question" ? tr("Đề bài") : tr("Nội dung tiếng Nhật")}</th>
                  <th>{type === "question" ? tr("Ngữ liệu") : tr("Cách đọc")}</th>
                  <th>{tr("Nghĩa / lời giải")}</th>
                  <th>JLPT</th>
                  <th>{tr("Trạng thái")}</th>
                  <th>Media</th>
                  <th>{tr("Thao tác")}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr key={row.id} data-selected={selected.has(row.id) ? "true" : "false"}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={tr("Chọn {0}", row.code)}
                        disabled={loading || workflowBusy}
                        checked={selected.has(row.id)}
                        onChange={() => toggleOne(row.id)}
                      />
                    </td>
                    <td className="font-semibold tabular whitespace-nowrap">
                      {row.code}
                      <span className="block text-xs font-normal text-muted">v{row.version}</span>
                    </td>
                    <td lang={type === "question" ? "vi" : "ja"} className="max-w-xs font-medium">
                      {row.primary_text}
                    </td>
                    <td lang={type === "kanji" ? "vi" : "ja"} className="text-muted">
                      {row.reading_text || "—"}
                    </td>
                    <td className="max-w-xs">{row.meaning_vi || "—"}</td>
                    <td className="whitespace-nowrap">
                      {row.level}
                      <span className="block text-xs text-muted">{row.topic}</span>
                      {row.placements && row.placements.length > 0 && (
                        <span className="mt-0.5 block text-xs text-muted tabular">
                          {formatShortPlacement(row.placements[0])}
                          {row.placements.length > 1 ? ` (+${row.placements.length - 1})` : ""}
                        </span>
                      )}
                    </td>
                    <td>
                      <span className="status-badge" data-tone={statusTone(row.status)}>
                        {tr(CONTENT_STATUS_LABELS_VI[row.status])}
                      </span>
                      {(row.linked_lessons_count ?? 0) > 0 && (
                        <span className="mt-1 block text-xs text-muted tabular">
                          {row.linked_lessons_count} {tr("bài dùng")}
                        </span>
                      )}
                    </td>
                    <td className="text-xs whitespace-nowrap">
                      {row.audio_asset_id ? (
                        <span className={row.audio_exists ? "text-success" : "text-accent inline-flex items-center gap-1"}>
                          {!row.audio_exists && <VolumeX size={13} />}
                          {row.audio_exists ? tr("Có âm") : tr("Thiếu tệp")}
                        </span>
                      ) : type === "vocabulary" || type === "dialogue" ? (
                        <span className="text-muted">{tr("Chưa gắn")}</span>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap">
                      <div className="flex gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="small"
                          aria-label={tr("Xem chi tiết {0}", row.code)}
                          onClick={() => void openDetail(row.id)}
                        >
                          <Eye size={15} />
                        </Button>
                        {row.status !== "published" && row.status !== "archived" && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="small"
                            aria-label={tr("Chỉnh sửa {0}", row.code)}
                            onClick={() => setEditing({ open: true, item: row })}
                          >
                            <Pencil size={15} />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted tabular">
          <span>
            {tr("Tổng")} {total} {tr("mục · Trang")} {page}/{totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="small"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft size={15} /> {tr("Trước")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="small"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              {tr("Sau")} <ChevronRight size={15} />
            </Button>
          </div>
        </div>
      </section>

      {editing.open && (
        <ItemEditorDialog
          key={editing.item?.id ?? `new-${type}`}
          open={editing.open}
          type={type}
          item={editing.item}
          onClose={() => setEditing({ open: false, item: null })}
          onSaved={(msg) => {
            setEditing({ open: false, item: null });
            setNotice(msg);
            void fetchItems();
          }}
        />
      )}

      <Dialog
        open={detail.open}
        size="wide"
        title={detail.data ? `${tr(ENTITY_LABELS_VI[detail.data.item.item_type])} · ${detail.data.item.code}` : tr("Đang tải chi tiết…")}
        onClose={() => setDetail({ open: false, loading: false, data: null })}
      >
        {detail.loading && <p className="text-sm text-muted">{tr("Đang tải thông tin và lịch sử phiên bản…")}</p>}
        {detail.data && (
          <div className="grid gap-5 text-sm">
            <div className="grid gap-2 rounded-xl border border-line bg-soft p-4">
              <div className="flex flex-wrap items-center gap-2">
                <strong lang="ja" className="text-xl">{detail.data.item.primary_text}</strong>
                {detail.data.item.reading_text && (
                  <span lang="ja" className="text-muted">({detail.data.item.reading_text})</span>
                )}
                <span className="status-badge" data-tone={statusTone(detail.data.item.status)}>
                  {tr(CONTENT_STATUS_LABELS_VI[detail.data.item.status])}
                </span>
              </div>
              <p>{detail.data.item.meaning_vi || "—"}</p>
              <p className="text-xs text-muted tabular">
                {detail.data.item.level} · {detail.data.item.topic} {tr("· Bản v")}{detail.data.item.version} {tr("· Nguồn:")} {detail.data.item.source} {tr("· Quyền:")} {detail.data.item.rights_status === "approved" ? tr("Đã xác nhận") : tr("Chờ duyệt")}
              </p>
              {detail.data.item.status !== "archived" && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {detail.data.item.status === "draft" && (
                    <Button
                      type="button"
                      size="small"
                      variant="outline"
                      disabled={workflowBusy}
                      onClick={() => void runWorkflow("mark_reviewed", [detail.data!.item.id])}
                    >
                      <CheckCircle2 size={14} /> {tr("Đánh dấu đã duyệt nội dung")}
                    </Button>
                  )}
                  {detail.data.item.rights_status !== "approved" && detail.data.item.status !== "published" && (
                    <Button
                      type="button"
                      size="small"
                      variant="outline"
                      disabled={workflowBusy}
                      onClick={() =>
                        setRightsDialog({ open: true, ids: [detail.data!.item.id], reason: "" })
                      }
                    >
                      <ShieldCheck size={14} /> {tr("Xác nhận quyền sử dụng")}
                    </Button>
                  )}
                  {role === "admin" && detail.data.item.status === "reviewed" && (
                    <Button
                      type="button"
                      size="small"
                      disabled={workflowBusy}
                      onClick={() => void runWorkflow("publish", [detail.data!.item.id])}
                    >
                      <Send size={14} /> {tr("Xuất bản lên kho chung")}
                    </Button>
                  )}
                </div>
              )}
            </div>

            {detail.data.item.placements && detail.data.item.placements.length > 0 && (
              <div className="grid gap-2">
                <h3 className="font-semibold">{tr("Vị trí trong bộ từ vựng (")}{detail.data.item.placements.length})</h3>
                <ul className="divide-y rounded-xl border border-line">
                  {detail.data.item.placements.map((pl, idx) => (
                    <li key={pl.id ?? idx} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                      <span className="tabular">{formatPlacementLabel(pl)}</span>
                      <span className="text-muted">
                        {pl.status === "published" ? tr("Đã xuất bản") : tr("Bản nháp")}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {detail.data.linked_lessons.length > 0 && (
              <div className="grid gap-2">
                <h3 className="font-semibold">{tr("Bài học đang tham chiếu")}</h3>
                <ul className="divide-y rounded-xl border border-line">
                  {detail.data.linked_lessons.map((l) => (
                    <li key={l.lesson_revision_id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                      <Link href={`/quan-tri/hoc-lieu/${l.lesson_revision_id}`} className="font-medium text-accent hover:underline">
                        {l.title_vi} ({l.lesson_id} {tr("· bản")} {l.revision})
                      </Link>
                      <span className="text-xs text-muted">
                        {tr("Liên kết từ v")}{l.linked_version} · {l.published_at ? tr("Đã xuất bản") : tr("Bản nháp")}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid gap-2">
              <h3 className="flex items-center gap-1.5 font-semibold">
                <History size={15} /> {tr("Lịch sử phiên bản (")}{detail.data.revisions.length})
              </h3>
              <ul className="divide-y rounded-xl border border-line">
                {detail.data.revisions.map((rv) => (
                  <li key={rv.version} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                    <span>
                      <strong className="tabular">v{rv.version}</strong> · {rv.action}
                      {rv.reason ? ` — ${rv.reason}` : ""}
                    </span>
                    <span className="text-muted tabular">{formatDateTime(rv.created_at, "Asia/Ho_Chi_Minh")}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </Dialog>

      <Dialog
        open={rightsDialog.open}
        title={tr("Xác nhận quyền sử dụng")}
        description={tr("Ghi rõ căn cứ bản quyền hoặc biên soạn cho {0} mục học liệu đã chọn.", rightsDialog.ids.length)}
        onClose={() => {
          if (!workflowBusy) setRightsDialog({ open: false, ids: [], reason: "" });
        }}
      >
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void runWorkflow("approve_rights", rightsDialog.ids, rightsDialog.reason);
          }}
        >
          <label className="grid gap-1 text-sm font-medium">
            {tr("Căn cứ quyền sử dụng")}
            <textarea
              className="ops-input min-h-24"
              required
              minLength={5}
              maxLength={1000}
              placeholder={tr("Ví dụ: Nội dung và ví dụ tự biên soạn cho Hanami, đã đối chiếu JMdict.")}
              value={rightsDialog.reason}
              onChange={(e) => setRightsDialog((prev) => ({ ...prev, reason: e.target.value }))}
            />
          </label>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={workflowBusy}
              onClick={() => setRightsDialog({ open: false, ids: [], reason: "" })}
            >
              {tr("Hủy")}
            </Button>
            <Button type="submit" disabled={workflowBusy || rightsDialog.reason.trim().length < 5}>
              {workflowBusy ? tr("Đang lưu…") : tr("Xác nhận quyền")}
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={exportOpen}
        title={tr("Xuất dữ liệu học liệu")}
        description={tr("Tệp Excel và CSV tự động vô hiệu hóa ký tự công thức (=, +, -, @) để an toàn khi mở trên Excel.")}
        onClose={() => setExportOpen(false)}
      >
        <div className="grid gap-3">
          {(["xlsx", "csv", "json"] as const).map((fmt) => (
            <div key={fmt} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3">
              <div>
                <strong className="uppercase">{fmt}</strong>
                <p className="text-xs text-muted">
                  {fmt === "xlsx"
                    ? tr("Bảng tính Excel chuẩn định dạng văn bản cho mã ổn định")
                    : fmt === "csv"
                      ? tr("UTF-8 BOM hiển thị chuẩn tiếng Việt và tiếng Nhật")
                      : tr("Cấu trúc dữ liệu gốc dễ kiểm tra và nhập lại")}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="small"
                  variant="outline"
                  disabled={exportBusy}
                  onClick={() => void handleExport(fmt, "filtered")}
                >
                  {tr("Bộ lọc hiện tại")}
                </Button>
                <Button
                  type="button"
                  size="small"
                  disabled={exportBusy}
                  onClick={() => void handleExport(fmt, "type")}
                >
                  {tr("Toàn bộ")} {tr(ENTITY_LABELS_VI[type]).toLowerCase()}
                </Button>
              </div>
            </div>
          ))}
        </div>
      </Dialog>
    </div>
  );
}
