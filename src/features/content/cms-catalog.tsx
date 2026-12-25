"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ChevronRight,
  Eye,
  FilePlus2,
  FileUp,
  FolderOpen,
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

export function CmsCatalog({
  initialItems,
  initialAssets,
  loadFailed = false,
  audioReportCounts,
}: {
  initialItems: CmsRevisionSummary[];
  initialAssets: CmsAsset[];
  loadFailed?: boolean;
  audioReportCounts: { revision: string; line: string; total: number }[];
}) {
  const [items, setItems] = useState(initialItems);
  const [assets, setAssets] = useState(initialAssets);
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
      const res = await fetch("/api/v1/admin/lessons", { cache: "no-store" });
      if (!res.ok) throw Error();
      const json = (await res.json()) as { items?: CmsRevisionSummary[] };
      setItems(json.items ?? []);
    } catch {
      setError(true);
    } finally {
      setRefreshing(false);
    }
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
          Tạo bài nháp mới
        </Link>
        <Button
          type="button"
          variant={panel === "import" ? "soft" : "outline"}
          aria-expanded={panel === "import"}
          onClick={() => setPanel((p) => (p === "import" ? "none" : "import"))}
        >
          <FileUp size={16} />
          Nhập tệp JSON
        </Button>
        <Button
          type="button"
          variant={panel === "assets" ? "soft" : "outline"}
          aria-expanded={panel === "assets"}
          onClick={() => setPanel((p) => (p === "assets" ? "none" : "assets"))}
        >
          <FolderOpen size={16} />
          Quản lý tài nguyên ({assets.length})
        </Button>
        <Button type="button" variant="ghost" disabled={refreshing} onClick={() => void refresh()}>
          <RefreshCw size={16} />
          {refreshing ? "Đang tải…" : "Làm mới"}
        </Button>
      </div>

      <section className="cms-metrics" aria-label="Tổng quan kho học liệu">
        <div className="surface p-4">
          <span className="text-xs text-muted">Tổng phiên bản</span>
          <strong className="mt-1 block text-2xl tabular">{items.length}</strong>
        </div>
        <div className="surface p-4">
          <span className="text-xs text-muted">Đã xuất bản</span>
          <strong className="mt-1 block text-2xl text-success tabular">{publishedCount}</strong>
        </div>
        <div className="surface p-4">
          <span className="text-xs text-muted">Sẵn sàng duyệt</span>
          <strong className="mt-1 block text-2xl text-ink-blue tabular">{readyCount}</strong>
        </div>
        <div className="surface p-4">
          <span className="text-xs text-muted">Câu thoại thiếu âm thanh</span>
          <strong className={`mt-1 block text-2xl tabular ${totalMissingAudio > 0 ? "text-accent" : "text-success"}`}>
            {totalMissingAudio}
          </strong>
        </div>
      </section>

      {panel === "import" && (
        <section className="surface grid gap-5 p-5 sm:p-6" aria-label="Nhập bản nháp JSON">
          <h2 className="flex items-center gap-2">
            <FileUp className="text-accent" size={20} />
            Nhập gói bản nháp JSON
          </h2>
          <div className="grid gap-5 md:grid-cols-2">
            <ActionForm action={importDraft} className="grid gap-3">
              <label>
                Tệp JSON · tối đa 25 bài, 512 KB
                <input type="file" name="package" accept=".json" required className="ops-input" />
              </label>
              <Submit>Kiểm tra và nhập</Submit>
            </ActionForm>
            <div className="grid content-start gap-3">
              <p className="text-sm text-muted">
                Hoặc nạp nhanh bản nháp mẫu <strong>LES-N5-001 (Gọi món)</strong> để thử quy trình duyệt (vẫn ở
                trạng thái chờ xác nhận quyền và thiếu bản thu).
              </p>
              <ActionForm action={importDraft}>
                <input type="hidden" name="seed" value="1" />
                <Submit skip>Nhập mẫu Gọi món</Submit>
              </ActionForm>
            </div>
          </div>
        </section>
      )}

      {panel === "assets" && (
        <section className="surface grid gap-4 p-5 sm:p-6" aria-label="Trình quản lý âm thanh và hình ảnh">
          <h2 className="flex items-center gap-2">
            <FolderOpen className="text-accent" size={20} />
            Âm thanh và hình ảnh (Supabase Storage)
          </h2>
          <AssetManager
            initialAssets={assets}
            onUploaded={(asset) => setAssets((prev) => [asset, ...prev.filter((a) => !(a.bucket === asset.bucket && a.name === asset.name))])}
          />
        </section>
      )}

      <section className="surface grid gap-4 p-5 sm:p-6" aria-label="Bộ lọc kho học liệu">
        <div className="cms-filter-bar">
          <label className="relative min-w-52 flex-1">
            <span className="sr-only">Tìm theo tên hoặc mã bài học</span>
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
            <input
              className="ops-input !mt-0 !pl-9"
              placeholder="Tìm tên hoặc mã bài (vd: LES-N5-001)…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <label className="setup-field">
            <span>Cấp độ</span>
            <select value={level} onChange={(e) => setLevel(e.target.value)}>
              <option value="all">Tất cả cấp</option>
              {["N5", "N4", "N3", "N2", "N1"].map((lv) => (
                <option key={lv} value={lv}>
                  {lv}
                </option>
              ))}
            </select>
          </label>
          <label className="setup-field">
            <span>Chủ đề</span>
            <select value={topic} onChange={(e) => setTopic(e.target.value)}>
              <option value="all">Tất cả chủ đề</option>
              {topics.map((tp) => (
                <option key={tp} value={tp}>
                  {tp}
                </option>
              ))}
            </select>
          </label>
          <label className="setup-field">
            <span>Trạng thái</span>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="all">Mọi trạng thái</option>
              <option value="draft">Bản nháp (còn chặn)</option>
              <option value="ready">Sẵn sàng duyệt</option>
              <option value="published">Đã xuất bản</option>
              <option value="hidden">Đã ẩn khẩn cấp</option>
              <option value="purged">Đã gỡ hoàn toàn</option>
            </select>
          </label>
        </div>

        {error && (
          <div role="alert" className="danger-zone flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
            <span className="flex items-center gap-2 text-accent">
              <AlertTriangle size={16} /> Chưa tải được danh sách học liệu.
            </span>
            <Button type="button" variant="outline" size="small" onClick={() => void refresh()}>
              Thử lại
            </Button>
          </div>
        )}

        {!error && filtered.length === 0 ? (
          <div className="grid justify-items-center gap-3 rounded-xl border border-dashed px-5 py-10 text-center">
            <FolderOpen size={28} className="text-muted" />
            <h3 className="font-semibold">
              {items.length === 0 ? "Kho học liệu đang trống" : "Không có phiên bản khớp bộ lọc"}
            </h3>
            <p className="max-w-md text-sm text-muted">
              {items.length === 0
                ? "Tạo bài nháp mới bằng trình biên tập trực quan hoặc nhập gói JSON mẫu để bắt đầu quy trình kiểm duyệt."
                : "Thử đổi từ khóa hoặc xóa bộ lọc hiện tại để xem toàn bộ danh sách."}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {items.length === 0 ? (
                <>
                  <Link href="/quan-tri/hoc-lieu/tao-moi" className={buttonVariants({ size: "small" })}>
                    <FilePlus2 size={15} />
                    Tạo bài nháp đầu tiên
                  </Link>
                  <Button type="button" variant="outline" size="small" onClick={() => setPanel("import")}>
                    Nhập tệp JSON
                  </Button>
                </>
              ) : (
                <Button type="button" variant="outline" size="small" onClick={clearFilters}>
                  Xóa bộ lọc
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
                          {meta.label}
                        </span>
                      </div>
                      <p className="text-sm text-muted tabular">
                        {draft.lesson_id} · {draft.level} · {draft.topic} · Bản {draft.revision} (lưu #{draft.edit_version})
                      </p>
                      <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted tabular">
                        <span>{draft.dialogue_count} câu thoại</span>
                        <span>{draft.vocabulary_count} từ vựng</span>
                        <span>{draft.grammar_count} ngữ pháp</span>
                        <span>{draft.question_count} câu hỏi</span>
                        <span>Cập nhật {formatDateTime(draft.updated_at, "Asia/Ho_Chi_Minh")}</span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {editable && (
                        <Link
                          href={`/quan-tri/hoc-lieu/${draft.id}/sua`}
                          className={buttonVariants({ variant: "soft", size: "small" })}
                        >
                          <Pencil size={14} />
                          Chỉnh sửa
                        </Link>
                      )}
                      <Link
                        href={`/quan-tri/hoc-lieu/${draft.id}/xem-truoc`}
                        className={buttonVariants({ variant: "outline", size: "small" })}
                      >
                        <Eye size={14} />
                        Xem trước
                      </Link>
                      <Link
                        href={`/quan-tri/hoc-lieu/${draft.id}`}
                        className={buttonVariants({ variant: "ghost", size: "small" })}
                      >
                        Duyệt
                        <ChevronRight size={15} />
                      </Link>
                    </div>
                  </div>

                  {(draft.missing_audio_count > 0 || draft.issues.length > 0 || reports.length > 0 || draft.report_count > 0) && (
                    <div className="flex flex-wrap gap-2 text-xs">
                      {draft.missing_audio_count > 0 && !draft.withdrawn_at && (
                        <span className="status-badge" data-tone="wrong">
                          <VolumeX size={13} /> Thiếu {draft.missing_audio_count} âm thanh
                        </span>
                      )}
                      {draft.issues.slice(0, 2).map((issue) => (
                        <span key={issue} className="status-badge" data-tone="consolidating">
                          {issue}
                        </span>
                      ))}
                      {draft.issues.length > 2 && (
                        <span className="text-muted self-center">+{draft.issues.length - 2} điều kiện chặn khác</span>
                      )}
                      {draft.report_count > 0 && (
                        <span className="status-badge" data-tone="wrong">
                          {draft.report_count} báo lỗi đang mở
                        </span>
                      )}
                      {reports.map((r) => (
                        <span key={r.line} className="status-badge" data-tone="wrong">
                          {r.total} báo lỗi âm thanh câu {r.line}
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
