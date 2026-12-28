"use client";

import { localizedError } from "@/i18n/service-errors";
import { useI18n } from "@/i18n/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowUpRight,
  Captions,
  FileAudio,
  Film,
  Plus,
  Search,
  FolderPlus,
  Upload,
  ChevronRight,
  Share2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { normalize } from "../study/text";
import type { Summary } from "./model";
import { time } from "./captions";
import { linkedVideo } from "./transcript";
import { Importer } from "./importer";
import { BatchUpload } from "./batch-upload";
import { Organizer, type Panel } from "./organizer";
import { Actions, fileTarget, folderTarget, folderUrl, Folders, visibility } from "./shelf-actions";
import { linkFor, trail, placement, sharedParent, type Catalog } from "./catalog";
import { send } from "./client";

const status = {
  queued: "Đang chờ",
  processing: "Đang xử lý",
  failed: "Nhập lỗi",
  cancelled: "Đã hủy",
  deleting: "Chờ xóa",
  done: "Đã nhập",
};
const icon = { mp3: FileAudio, mp4: Film, text: Captions };

export function Shelf({ sources, data, folder }: { sources: Summary[]; data: Catalog; folder?: string }) {
  const tr = useI18n();
  const [panel, setPanel] = useState<Panel>();
  const [batch, setBatch] = useState<File[]>();
  const here = data.folders.find((f) => f.id === folder);
  const current = here?.id ?? null;
  const shared = !!sharedParent(data, current);
  const path = trail(data.folders, current);
  function drop(from: string, dest: string) {
    const f = data.folders.find((f) => f.id === from);
    const s = sources.find((s) => s.id === from);
    const target = f ? folderTarget(f) : s ? fileTarget(s) : null;
    if (target && from !== dest) setPanel({ mode: "move", target, dest });
  }
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [upload, setUpload] = useState<string>();
  const [discard, setDiscard] = useState<Summary>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const term = normalize(query.trim());
  const [linksOnly, setLinksOnly] = useState(false);
  const activeLinks = data.links.filter((l) => linkFor(data, l.folder_id ?? l.media_id)).length;
  function visible(id: string, title: string, parent: string | null) {
    if (linksOnly && !linkFor(data, id)) return false;
    return term ? normalize(title).includes(term) : linksOnly || parent === current;
  }
  const folders = data.folders.filter((f) => visible(f.id, f.title, f.parent_id));
  const results = sources.filter((s) => visible(s.id, s.title + " " + s.origin, placement(data, s.id)));
  const used = sources.reduce((total, s) => total + s.bytes, 0);
  const item = sources.find((s) => s.state === "done" && !s.expired && s.position_ms > 0);
  async function remove() {
    if (!discard || busy) return;
    setBusy(true);
    try {
      await send({
        action: discard.state === "done" || discard.state === "deleting" ? "delete" : "cancel",
        id: discard.id,
      });
      setDiscard(undefined);
    } catch {
      setError("Chưa xóa xong. Thử lại để dọn các phần còn thiếu.");
    } finally {
      setBusy(false);
      router.refresh();
    }
  }
  return (
    <div
      className="mx-auto"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) e.preventDefault();
      }}
      onDrop={(e) => {
        if (e.dataTransfer.files.length) {
          e.preventDefault();
          setBatch(Array.from(e.dataTransfer.files));
        }
      }}
    >
      <header className="flex flex-wrap items-end justify-between gap-4">
        <h1>{tr("Thư viện cá nhân")}</h1>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => setPanel({ mode: "create", target: { id: "", kind: "folder", title: "" }, dest: current })}
          >
            <FolderPlus />
            {tr("Tạo thư mục")}
          </Button>
          <Button variant="outline" onClick={() => setBatch([])}>
            <Upload />
            {tr("Tải nhiều tệp")}
          </Button>
          <Button onClick={() => setUpload("")}>
            <Plus />
            {tr("Thêm học liệu")}
          </Button>
        </div>
      </header>
      {!here && (
        <div className="media-band">
          <div className="relative z-10 max-w-lg">
            {item ? (
              <>
                <p className="text-sm font-medium text-muted">{tr("Nghe tiếp từ")} {time(item.position_ms).slice(0, 8)}</p>
                <h2 className="mt-2 break-words">{item.title}</h2>
                <Link
                  className="mt-2 inline-flex min-h-11 items-center gap-2 font-semibold text-accent"
                  prefetch={false}
                  href={"/thu-vien/" + item.id}
                >
                  {tr("Học tiếp")} <ArrowUpRight size={18} />
                </Link>
              </>
            ) : (
              <>
                <h2>{tr("Nghe theo từng câu")}</h2>
                <p className="mt-2 max-w-sm leading-7 text-muted">
                  {tr("Chọn tệp để tự tạo lời Nhật, furigana và bản dịch Việt. Bạn cũng có thể học từ video YouTube.")}
                </p>
                <p className="mt-2 text-sm text-muted">{tr("Tối đa 100 MB và 30 phút mỗi nguồn.")}</p>
              </>
            )}
          </div>
          <svg aria-hidden="true" viewBox="0 0 350 138" className="media-wave">
            <circle cx="203" cy="69" r="62" fill="var(--tint)" />
            {Array.from({ length: 68 }, (_, i) => {
              const h = 5 + Math.abs(Math.sin(i * 0.193) * Math.sin(i * 0.364) * Math.sin(i * 1.7)) * 97;
              return (
                <path
                  key={i}
                  d={"M" + (i * 5 + 5) + " " + (69 - h / 2) + "v" + h}
                  stroke={i > 27 && i < 52 ? "var(--accent)" : "var(--muted)"}
                  opacity={i > 27 && i < 52 ? 1 : 0.48}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              );
            })}
          </svg>
        </div>
      )}
      {here && (
        <nav className="shelf-path my-4" aria-label={tr("Vị trí thư mục")}>
          <Link href="/thu-vien">{tr("Học liệu của tôi")}</Link>
          {path.map((f) => (
            <Link key={f.id} href={folderUrl(f.id)} aria-current={f.id === current ? "page" : undefined}>
              <ChevronRight size={16} />
              {f.title}
            </Link>
          ))}
        </nav>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div>
          <h2 className="break-words">
            {linksOnly ? tr("Liên kết đang mở") : term ? tr("Kết quả toàn thư viện") : (here?.title ?? tr("Học liệu của tôi"))}
          </h2>
          {here && !linksOnly && !term && (
            <Button
              variant="ghost"
              className="text-accent"
              onClick={() => setPanel({ mode: "share", target: folderTarget(here) })}
            >
              <Share2 />
              {tr("Chia sẻ thư mục")}
            </Button>
          )}
          <p className="mt-1 text-sm text-muted">
            {sources.length}{tr("/100 nguồn ·")} {(used / 1048576).toFixed(1)} / 200 MB
          </p>
        </div>
        <div className="flex max-w-full flex-wrap gap-2">
          {(activeLinks > 0 || linksOnly) && (
            <Button
              variant={linksOnly ? "default" : "outline"}
              aria-pressed={linksOnly}
              onClick={() => setLinksOnly(!linksOnly)}
            >
              <Share2 />
              {linksOnly ? tr("Xem tất cả") : (tr("Đã chia sẻ ·") + " ") + activeLinks}
            </Button>
          )}
          <label className="library-search flex min-h-11 max-w-full items-center gap-2 rounded-xl border bg-panel px-3">
            <Search size={18} className="shrink-0 text-muted" />
            <input
              type="search"
              aria-label={tr("Tìm học liệu")}
              value={query}
              placeholder={tr("Tìm tên hoặc nguồn")}
              className="min-w-0 bg-transparent"
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </div>
      </div>
      {linksOnly && (
        <p className="mt-3 text-sm leading-6 text-muted">
          {tr("Chỉ liệt kê liên kết trực tiếp trong toàn thư viện. Mở mục Chia sẻ để sao chép hoặc thu hồi.")}
        </p>
      )}
      {shared && !linksOnly && (
        <p className="mt-3 text-sm leading-6 text-muted">
          {tr("Thư mục đang được chia sẻ. Người có liên kết chỉ thấy học liệu đủ quyền phân phối.")}
        </p>
      )}
      <Folders rows={folders} data={data} open={setPanel} drag={drop} />
      {!results.length && !folders.length && (
        <p className="py-7 text-muted">
          {query
            ? tr("Không tìm thấy học liệu.")
            : linksOnly
              ? tr("Chưa có liên kết nào đang mở.")
              : tr("Chưa có tệp. Chọn Thêm học liệu để bắt đầu.")}
        </p>
      )}
      <ul className="divide-y">
        {results.map((s) => {
          const Icon = linkedVideo(s) ? Film : icon[s.kind];
          const ready = s.state === "done" && !s.expired;
          return (
            <li
              key={s.id}
              className="flex min-w-0 items-center gap-1 py-4 sm:gap-3"
              draggable
              onDragStart={(e) => e.dataTransfer.setData("application/x-hanami", s.id)}
            >
              <Icon className="shrink-0 text-accent" size={24} />
              <div className="min-w-0 flex-1">
                {ready ? (
                  <Link
                    prefetch={false}
                    className="inline-flex min-h-11 max-w-full items-center break-all font-semibold hover:text-accent"
                    href={"/thu-vien/" + s.id}
                  >
                    <span className="min-w-0">{s.title}</span> <ArrowUpRight size={17} className="ml-1 shrink-0" />
                  </Link>
                ) : (
                  <p className="break-all font-semibold">{s.title}</p>
                )}
                <p className="text-sm leading-6 text-muted">
                  {linkedVideo(s) ? "YouTube" : s.kind === "text" ? tr("Phụ đề") : s.kind.toUpperCase()} ·{" "}
                  {time(s.duration_ms).slice(0, 8)} · {s.count} {tr("câu ·")}{" "}
                  {s.expired ? tr("Hết quyền") : tr(ready ? visibility(data, s) : status[s.state])}
                </p>
                {!ready && (
                  <p className="break-all text-sm text-muted">
                    {tr("Mã")} {s.id.slice(0, 8)} · {s.failure ? localizedError(tr, s.failure, "Kiểm tra loại tệp, thời lượng, mốc cuối và tải lại tệp gốc.") : s.origin}
                  </p>
                )}
                {!s.expired && ["processing", "queued", "failed"].includes(s.state) && (
                  <Button variant="outline" size="small" onClick={() => setUpload(s.id)}>
                    {tr("Thử lại")}
                  </Button>
                )}
              </div>
              <Actions
                ready={ready}
                target={fileTarget(s)}
                open={setPanel}
                remove={() => {
                  setError("");
                  setDiscard(s);
                }}
              />
            </li>
          );
        })}
      </ul>
      {panel && (
        <Organizer
          key={panel.mode + panel.target.id}
          data={data}
          sources={sources}
          panel={panel}
          change={setPanel}
          close={() => setPanel(undefined)}
        />
      )}
      {batch && <BatchUpload initial={batch} shared={shared} folder={current} close={() => setBatch(undefined)} />}
      {upload !== undefined && (
        <Importer parent={current} shared={shared} initial={upload || undefined} close={() => setUpload(undefined)} />
      )}
      <Dialog
        open={!!discard}
        title={tr("Xóa học liệu?")}
        onClose={() => {
          if (!busy) setDiscard(undefined);
        }}
      >
        <p className="mb-4 break-words">
          {tr("Xóa “")}{discard?.title}{tr("” cùng tệp và phụ đề trên mọi thiết bị. Thẻ đã lưu giữ phần chữ và lịch ôn, mất liên kết phát.")}
        </p>
        {error && <p role="alert">{localizedError(tr, error)}</p>}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={busy} onClick={() => setDiscard(undefined)}>
            {tr("Giữ lại")}
          </Button>
          <Button disabled={busy} onClick={() => void remove()}>
            {tr("Xóa học liệu")}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
