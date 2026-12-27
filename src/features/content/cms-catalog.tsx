"use client";
import { useI18n } from "@/i18n/client";
import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ChevronRight,
  Download,
  Eye,
  FilePlus2,
  FileSpreadsheet,
  FileUp,
  FolderOpen,
  History,
  Pencil,
  RefreshCw,
  Search,
  VolumeX,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ActionForm, Submit } from "@/components/ui/action-form";
import { formatDateTime } from "@/features/quiz/model";
import { importDraft } from "./manage";
import { AssetManager } from "./asset-manager";
import { revisionStatusMeta, type CmsAsset, type CmsRevisionSummary } from "./cms-types";
import {
  ENTITY_LABELS_VI,
  JLPT_LEVELS,
  type ContentLibraryOverview,
  type ImportEntityType,
} from "./shared/types";

export function CmsCatalog({
  initialItems,
  initialAssets,
  initialOverview = null,
  loadFailed = false,
  audioReportCounts,
}: {
  initialItems: CmsRevisionSummary[];
  initialAssets: CmsAsset[];
  initialOverview?: ContentLibraryOverview | null;
  loadFailed?: boolean;
  audioReportCounts: { revision: string; line: string; total: number }[];
}) {
  const tr = useI18n();
  const [items, setItems] = useState(initialItems);
  const [assets, setAssets] = useState(initialAssets);
  const [overview, setOverview] = useState<ContentLibraryOverview | null>(initialOverview);
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState("all");
  const [topic, setTopic] = useState("all");
  const [status, setStatus] = useState("all");
  const [panel, setPanel] = useState<"none" | "import" | "assets">("none");
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(loadFailed);

  const topics = useMemo(
    () => [...new Set(items.map((it) => it.topic).filter(Boolean))].sort((a, b) => a.localeCompare(b, "vi")),
    [items],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((it) => {
      if (q && !it.title_vi.toLowerCase().includes(q) && !it.lesson_id.toLowerCase().includes(q)) {
        return false;
      }
      if (level !== "all" && it.level !== level) return false;
      if (topic !== "all" && it.topic !== topic) return false;
      const meta = revisionStatusMeta(it);
      if (status !== "all" && meta.key !== status) return false;
      return true;
    });
  }, [items, query, level, topic, status]);

  async function refresh() {
    setRefreshing(true);
    setError(false);
    try {
      const [res, ovRes] = await Promise.all([
        fetch("/api/v1/admin/lessons", { cache: "no-store" }),
        fetch("/api/v1/admin/content/overview", { cache: "no-store" }),
      ]);
      if (!res.ok) throw Error();
      const json = (await res.json()) as { items?: CmsRevisionSummary[] };
      setItems(json.items ?? []);
      if (ovRes.ok) {
        const ov = (await ovRes.json()) as ContentLibraryOverview;
        setOverview(ov);
      }
    } catch {
      setError(true);
    } finally {
      setRefreshing(false);
    }
  }

  async function exportLesson(draft: CmsRevisionSummary, format: "xlsx" | "json") {
    const res = await fetch("/api/v1/admin/content/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ format, scope: "lesson", lesson_revision_id: draft.id }),
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `hanami-${draft.lesson_id}-r${draft.revision}.${format}`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function clearFilters() {
    setQuery("");
    setLevel("all");
    setTopic("all");
    setStatus("all");
  }

  const totalMissingAudio = items.reduce(
    (sum, it) => sum + (!it.withdrawn_at ? it.missing_audio_count : 0),
    0,
  );
  const readyCount = items.filter((it) => revisionStatusMeta(it).key === "ready").length;
  const publishedCount = items.filter((it) => revisionStatusMeta(it).key === "published").length;

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <Link href="/quan-tri/hoc-lieu/tao-moi" className={buttonVariants()}>
          <FilePlus2 size={17} />
          {tr("Tạo bài nháp mới")}
        </Link>
        <Link href="/quan-tri/hoc-lieu/nhap" className={buttonVariants({ variant: "soft" })}>
          <FileSpreadsheet size={16} />
          {tr("Nhập hàng loạt")}
        </Link>
        <Button
          type="button"
          variant={panel === "import" ? "soft" : "outline"}
          aria-expanded={panel === "import"}
          onClick={() => setPanel((p) => (p === "import" ? "none" : "import"))}
        >
          <FileUp size={16} />
          {tr("Nhập tệp JSON")}
        </Button>
        <Button
          type="button"
          variant={panel === "assets" ? "soft" : "outline"}
          aria-expanded={panel === "assets"}
          onClick={() => setPanel((p) => (p === "assets" ? "none" : "assets"))}
        >
          <FolderOpen size={16} />
          {tr("Quản lý tài nguyên (")}{assets.length})
        </Button>
        <Button type="button" variant="ghost" disabled={refreshing} onClick={() => void refresh()}>
          <RefreshCw size={16} />
          {refreshing ? tr("Đang tải…") : tr("Làm mới")}
        </Button>
      </div>

      {overview && (
        <section className="surface lib-overview" aria-label={tr("Tổng quan Kho học liệu")}>
          <div className="lib-overview-counts">
            <div>
              <span className="text-xs text-muted">{tr("Bài học")}</span>
              <strong className="tabular">{overview.lessons_total}</strong>
              <span className="text-xs text-muted">
                {overview.lessons_published} {tr("xuất bản ·")} {overview.lessons_draft} {tr("nháp")}
              </span>
            </div>
            <div>
              <span className="text-xs text-muted">{tr("Từ vựng")}</span>
              <strong className="tabular">{overview.by_type.vocabulary ?? 0}</strong>
              <Link href="/quan-tri/hoc-lieu/thu-vien?type=vocabulary" className="text-xs text-accent hover:underline">
                {tr("Mở danh sách")}
              </Link>
            </div>
            <div>
              <span className="text-xs text-muted">{tr("Kanji")}</span>
              <strong className="tabular">{overview.by_type.kanji ?? 0}</strong>
              <Link href="/quan-tri/hoc-lieu/thu-vien?type=kanji" className="text-xs text-accent hover:underline">
                {tr("Mở danh sách")}
              </Link>
            </div>
            <div>
              <span className="text-xs text-muted">{tr("Ngữ pháp")}</span>
              <strong className="tabular">{overview.by_type.grammar ?? 0}</strong>
              <Link href="/quan-tri/hoc-lieu/thu-vien?type=grammar" className="text-xs text-accent hover:underline">
                {tr("Mở danh sách")}
              </Link>
            </div>
            <div>
              <span className="text-xs text-muted">{tr("Câu hỏi")}</span>
              <strong className="tabular">{overview.by_type.question ?? 0}</strong>
              <Link href="/quan-tri/hoc-lieu/thu-vien?type=question" className="text-xs text-accent hover:underline">
                {tr("Mở danh sách")}
              </Link>
            </div>
            <div>
              <span className="text-xs text-muted">{tr("Hội thoại")}</span>
              <strong className="tabular">{overview.by_type.dialogue ?? 0}</strong>
              <Link href="/quan-tri/hoc-lieu/thu-vien?type=dialogue" className="text-xs text-accent hover:underline">
                {tr("Mở danh sách")}
              </Link>
            </div>
          </div>

          <div className="lib-overview-meta">
            <div className="grid gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                <span>{tr("Phân bổ học liệu độc lập theo JLPT")}</span>
                <span className="tabular">
                  {overview.draft_count} {tr("nháp ·")} {overview.published_count} {tr("xuất bản ·")} {overview.pending_review_count} {tr("chờ duyệt quyền ·")}{" "}
                  <span className={overview.missing_audio_count > 0 ? "text-accent font-semibold" : "text-success"}>
                    {overview.missing_audio_count} {tr("thiếu âm thanh")}
                  </span>
                </span>
              </div>
              <div className="lib-level-strip">
                {JLPT_LEVELS.map((lv) => {
                  const count = overview.by_level[lv] ?? 0;
                  const max = Math.max(1, ...JLPT_LEVELS.map((k) => overview.by_level[k] ?? 0));
                  const pct = count === 0 ? 0 : Math.max(6, Math.round((count / max) * 100));
                  return (
                    <Link
                      key={lv}
                      href={`/quan-tri/hoc-lieu/thu-vien?level=${lv}`}
                      className="lib-level-item"
                    >
                      <span className="text-xs font-semibold">{lv}</span>
                      <span className="lib-level-bar" aria-hidden="true">
                        <span style={{ width: `${pct}%` }} />
                      </span>
                      <span className="text-xs text-muted tabular">{count}</span>
                    </Link>
                  );
                })}
              </div>
            </div>

            {overview.recent_imports.length > 0 && (
              <div className="grid gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-muted">
                    <History size={14} /> {tr("Lần nhập gần đây")}
                  </span>
                  <Link href="/quan-tri/hoc-lieu/lich-su-nhap" className="text-xs text-accent hover:underline">
                    {tr("Xem tất cả")}
                  </Link>
                </div>
                <ul className="lib-recent-imports">
                  {overview.recent_imports.map((b) => (
                    <li key={b.id}>
                      <span className="font-semibold tabular">{b.batch_code}</span>
                      <span className="text-muted">
                        {tr(ENTITY_LABELS_VI[b.entity_type as ImportEntityType] ?? b.entity_type)} · {b.file_name}
                      </span>
                      <span className="tabular text-xs text-muted">
                        +{b.created_count} {tr("mới ·")} {b.updated_count} {tr("cập nhật ·")} {b.error_count} {tr("lỗi")}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      <section className="cms-metrics" aria-label={tr("Chỉ số phiên bản bài học")}>
        <div className="surface p-4">
          <span className="text-xs text-muted">{tr("Tổng phiên bản")}</span>
          <strong className="mt-1 block text-2xl tabular">{items.length}</strong>
        </div>
        <div className="surface p-4">
          <span className="text-xs text-muted">{tr("Đã xuất bản")}</span>
          <strong className="mt-1 block text-2xl text-success tabular">{publishedCount}</strong>
        </div>
        <div className="surface p-4">
          <span className="text-xs text-muted">{tr("Sẵn sàng duyệt")}</span>
          <strong className="mt-1 block text-2xl text-ink-blue tabular">{readyCount}</strong>
        </div>
        <div className="surface p-4">
          <span className="text-xs text-muted">{tr("Câu thoại thiếu âm thanh")}</span>
          <strong className={`mt-1 block text-2xl tabular ${totalMissingAudio > 0 ? "text-accent" : "text-success"}`}>
            {totalMissingAudio}
          </strong>
        </div>
      </section>

      {panel === "import" && (
        <section className="surface grid gap-5 p-5 sm:p-6" aria-label={tr("Nhập bản nháp JSON")}>
          <h2 className="flex items-center gap-2">
            <FileUp className="text-accent" size={20} />
            {tr("Nhập gói bản nháp JSON")}
          </h2>
          <div className="grid gap-5 md:grid-cols-2">
            <ActionForm action={importDraft} className="grid gap-3">
              <label>
                {tr("Tệp JSON · tối đa 25 bài, 512 KB")}
                <input type="file" name="package" accept=".json" required className="ops-input" />
              </label>
              <Submit>{tr("Kiểm tra và nhập")}</Submit>
            </ActionForm>
            <div className="grid content-start gap-3">
              <p className="text-sm text-muted">
                {tr("Hoặc nạp nhanh bản nháp mẫu")} <strong>LES-N5-001 (Gọi món)</strong> {tr("để thử quy trình duyệt (vẫn ở trạng thái chờ xác nhận quyền và thiếu bản thu).")}
              </p>
              <ActionForm action={importDraft}>
                <input type="hidden" name="seed" value="1" />
                <Submit skip>{tr("Nhập mẫu Gọi món")}</Submit>
              </ActionForm>
            </div>
          </div>
        </section>
      )}

      {panel === "assets" && (
        <section className="surface grid gap-4 p-5 sm:p-6" aria-label={tr("Trình quản lý âm thanh và hình ảnh")}>
          <h2 className="flex items-center gap-2">
            <FolderOpen className="text-accent" size={20} />
            {tr("Âm thanh và hình ảnh (Supabase Storage)")}
          </h2>
          <AssetManager
            initialAssets={assets}
            onUploaded={(asset) => setAssets((prev) => [asset, ...prev.filter((a) => !(a.bucket === asset.bucket && a.name === asset.name))])}
          />
        </section>
      )}

      <section className="surface grid gap-4 p-5 sm:p-6" aria-label={tr("Bộ lọc kho học liệu")}>
        <div className="cms-filter-bar">
          <label className="relative min-w-52 flex-1">
            <span className="sr-only">{tr("Tìm theo tên hoặc mã bài học")}</span>
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
            <input
              className="ops-input !mt-0 !pl-9"
              placeholder={tr("Tìm tên hoặc mã bài (vd: LES-N5-001)…")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <label className="setup-field">
            <span>{tr("Cấp độ")}</span>
            <select value={level} onChange={(e) => setLevel(e.target.value)}>
              <option value="all">{tr("Tất cả cấp")}</option>
              {["N5", "N4", "N3", "N2", "N1"].map((lv) => (
                <option key={lv} value={lv}>
                  {lv}
                </option>
              ))}
            </select>
          </label>
          <label className="setup-field">
            <span>{tr("Chủ đề")}</span>
            <select value={topic} onChange={(e) => setTopic(e.target.value)}>
              <option value="all">{tr("Tất cả chủ đề")}</option>
              {topics.map((tp) => (
                <option key={tp} value={tp}>
                  {tp}
                </option>
              ))}
            </select>
          </label>
          <label className="setup-field">
            <span>{tr("Trạng thái")}</span>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="all">{tr("Mọi trạng thái")}</option>
              <option value="draft">{tr("Bản nháp (còn chặn)")}</option>
              <option value="ready">{tr("Sẵn sàng duyệt")}</option>
              <option value="published">{tr("Đã xuất bản")}</option>
              <option value="hidden">{tr("Đã ẩn khẩn cấp")}</option>
              <option value="purged">{tr("Đã gỡ hoàn toàn")}</option>
            </select>
          </label>
        </div>

        {error && (
          <div role="alert" className="danger-zone flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
            <span className="flex items-center gap-2 text-accent">
              <AlertTriangle size={16} /> {tr("Chưa tải được danh sách học liệu.")}
            </span>
            <Button type="button" variant="outline" size="small" onClick={() => void refresh()}>
              {tr("Thử lại")}
            </Button>
          </div>
        )}

        {!error && filtered.length === 0 ? (
          <div className="grid justify-items-center gap-3 rounded-xl border border-dashed px-5 py-10 text-center">
            <FolderOpen size={28} className="text-muted" />
            <h3 className="font-semibold">
              {items.length === 0 ? tr("Kho học liệu đang trống") : tr("Không có phiên bản khớp bộ lọc")}
            </h3>
            <p className="max-w-md text-sm text-muted">
              {items.length === 0
                ? tr("Tạo bài nháp mới bằng trình biên tập trực quan hoặc nhập gói JSON mẫu để bắt đầu quy trình kiểm duyệt.")
                : tr("Thử đổi từ khóa hoặc xóa bộ lọc hiện tại để xem toàn bộ danh sách.")}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {items.length === 0 ? (
                <>
                  <Link href="/quan-tri/hoc-lieu/tao-moi" className={buttonVariants({ size: "small" })}>
                    <FilePlus2 size={15} />
                    {tr("Tạo bài nháp đầu tiên")}
                  </Link>
                  <Button type="button" variant="outline" size="small" onClick={() => setPanel("import")}>
                    {tr("Nhập tệp JSON")}
                  </Button>
                </>
              ) : (
                <Button type="button" variant="outline" size="small" onClick={clearFilters}>
                  {tr("Xóa bộ lọc")}
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="divide-y">
            {filtered.map((draft) => {
              const meta = revisionStatusMeta(draft);
              const editable = !draft.published_at && !draft.withdrawn_at;
              const reports = audioReportCounts.filter((r) => r.revision === draft.id);
              return (
                <article key={draft.id} className="grid gap-3 py-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 grid gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/quan-tri/hoc-lieu/${draft.id}`}
                          className="text-base font-bold hover:text-accent hover:underline"
                        >
                          {draft.title_vi}
                        </Link>
                        <span className="status-badge" data-tone={meta.tone}>
                          {tr(meta.label)}
                        </span>
                      </div>
                      <p className="text-sm text-muted tabular">
                        {draft.lesson_id} · {draft.level} · {draft.topic} {tr("· Bản")} {draft.revision} {tr("(lưu #")}{draft.edit_version})
                      </p>
                      <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted tabular">
                        <span>{draft.dialogue_count} {tr("câu thoại")}</span>
                        <span>{draft.vocabulary_count} {tr("từ vựng")}</span>
                        <span>{draft.grammar_count} {tr("ngữ pháp")}</span>
                        <span>{draft.question_count} {tr("câu hỏi")}</span>
                        <span>{tr("Cập nhật")} {formatDateTime(draft.updated_at, "Asia/Ho_Chi_Minh")}</span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {editable && (
                        <Link
                          href={`/quan-tri/hoc-lieu/${draft.id}/sua`}
                          className={buttonVariants({ variant: "soft", size: "small" })}
                        >
                          <Pencil size={14} />
                          {tr("Chỉnh sửa")}
                        </Link>
                      )}
                      <Link
                        href={`/quan-tri/hoc-lieu/${draft.id}/xem-truoc`}
                        className={buttonVariants({ variant: "outline", size: "small" })}
                      >
                        <Eye size={14} />
                        {tr("Xem trước")}
                      </Link>
                      <Button
                        type="button"
                        variant="ghost"
                        size="small"
                        aria-label={tr("Xuất Excel {0}", draft.lesson_id)}
                        onClick={() => void exportLesson(draft, "xlsx")}
                      >
                        <Download size={14} />
                      </Button>
                      <Link
                        href={`/quan-tri/hoc-lieu/${draft.id}`}
                        className={buttonVariants({ variant: "ghost", size: "small" })}
                      >
                        {tr("Duyệt")}
                        <ChevronRight size={15} />
                      </Link>
                    </div>
                  </div>

                  {(draft.missing_audio_count > 0 || draft.issues.length > 0 || reports.length > 0 || draft.report_count > 0) && (
                    <div className="flex flex-wrap gap-2 text-xs">
                      {draft.missing_audio_count > 0 && !draft.withdrawn_at && (
                        <span className="status-badge" data-tone="wrong">
                          <VolumeX size={13} /> {tr("Thiếu")} {draft.missing_audio_count} {tr("âm thanh")}
                        </span>
                      )}
                      {draft.issues.slice(0, 2).map((issue) => (
                        <span key={issue} className="status-badge" data-tone="consolidating">
                          {issue}
                        </span>
                      ))}
                      {draft.issues.length > 2 && (
                        <span className="text-muted self-center">+{draft.issues.length - 2} {tr("điều kiện chặn khác")}</span>
                      )}
                      {draft.report_count > 0 && (
                        <span className="status-badge" data-tone="wrong">
                          {draft.report_count} {tr("báo lỗi đang mở")}
                        </span>
                      )}
                      {reports.map((r) => (
                        <span key={r.line} className="status-badge" data-tone="wrong">
                          {r.total} {tr("báo lỗi âm thanh câu")} {r.line}
                        </span>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
