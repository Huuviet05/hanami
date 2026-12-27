"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowUpRight, Captions, FileAudio, Film, LockKeyhole, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { normalize } from "../study/text";
import type { Summary } from "./model";
import { time } from "./captions";
import { linkedVideo } from "./transcript";
import { Importer } from "./importer";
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

export function Shelf({ sources }: { sources: Summary[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [upload, setUpload] = useState<string>();
  const [discard, setDiscard] = useState<Summary>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const results = sources.filter((s) => normalize(s.title + " " + s.origin).includes(normalize(query)));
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
    <div className="mx-auto max-w-5xl">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kicker mb-2 flex items-center gap-2">
            <LockKeyhole size={16} />
            Chỉ mình tôi
          </p>
          <h1>Thư viện cá nhân</h1>
        </div>
        <Button onClick={() => setUpload("")}>
          <Plus />
          Thêm học liệu
        </Button>
      </header>
      <div className="media-band">
        <div className="relative z-10 max-w-lg">
          {item ? (
            <>
              <p className="text-sm font-medium text-muted">Nghe tiếp từ {time(item.position_ms).slice(0, 8)}</p>
              <h2 className="mt-2 break-words">{item.title}</h2>
              <Link
                className="mt-2 inline-flex min-h-11 items-center gap-2 font-semibold text-accent"
                prefetch={false}
                href={"/thu-vien/" + item.id}
              >
                Học tiếp <ArrowUpRight size={18} />
              </Link>
            </>
          ) : (
            <>
              <h2>Nghe theo từng câu</h2>
              <p className="mt-2 max-w-sm leading-7 text-muted">
                Chọn tệp để tự tạo lời Nhật, furigana và bản dịch Việt. Bạn cũng có thể học từ video YouTube.
              </p>
              <p className="mt-2 text-sm text-muted">Tối đa 100 MB và 30 phút mỗi nguồn.</p>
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
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div>
          <h2>Học liệu của tôi</h2>
          <p className="mt-1 text-sm text-muted">
            {sources.length}/100 nguồn · {(used / 1048576).toFixed(1)} / 200 MB
          </p>
        </div>
        <label className="library-search flex min-h-11 max-w-full items-center gap-2 rounded-xl border bg-panel px-3">
          <Search size={18} className="shrink-0 text-muted" />
          <input
            type="search"
            aria-label="Tìm học liệu"
            value={query}
            placeholder="Tìm tên hoặc nguồn"
            className="min-w-0 bg-transparent"
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>
      {!results.length && (
        <p className="py-7 text-muted">
          {query ? "Không tìm thấy học liệu." : "Chưa có tệp. Chọn Thêm học liệu để bắt đầu."}
        </p>
      )}
      <ul className="divide-y">
        {results.map((s) => {
          const Icon = linkedVideo(s) ? Film : icon[s.kind];
          const ready = s.state === "done" && !s.expired;
          return (
            <li key={s.id} className="flex items-center gap-3 py-4">
              <Icon className="shrink-0 text-accent" size={24} />
              <div className="min-w-0 flex-1">
                {ready ? (
                  <Link
                    prefetch={false}
                    className="inline-flex min-h-11 max-w-full items-center break-all font-semibold hover:text-accent"
                    href={"/thu-vien/" + s.id}
                  >
                    {s.title} <ArrowUpRight size={17} className="ml-1 shrink-0" />
                  </Link>
                ) : (
                  <p className="break-all font-semibold">{s.title}</p>
                )}
                <p className="text-sm leading-6 text-muted">
                  {linkedVideo(s) ? "YouTube" : s.kind === "text" ? "Phụ đề" : s.kind.toUpperCase()} ·{" "}
                  {time(s.duration_ms).slice(0, 8)} · {s.count} câu · {s.expired ? "Hết quyền" : status[s.state]}
                </p>
                {!ready && (
                  <p className="break-all text-sm text-muted">
                    Mã {s.id.slice(0, 8)} · {s.failure ?? s.origin}
                  </p>
                )}
                {!s.expired && ["processing", "queued", "failed"].includes(s.state) && (
                  <Button variant="outline" size="small" onClick={() => setUpload(s.id)}>
                    Thử lại
                  </Button>
                )}
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label={"Xóa " + s.title}
                onClick={() => {
                  setError("");
                  setDiscard(s);
                }}
              >
                <Trash2 />
              </Button>
            </li>
          );
        })}
      </ul>
      {upload !== undefined && <Importer initial={upload || undefined} close={() => setUpload(undefined)} />}
      <Dialog
        open={!!discard}
        title="Xóa học liệu?"
        onClose={() => {
          if (!busy) setDiscard(undefined);
        }}
      >
        <p className="mb-4 break-words">
          Xóa “{discard?.title}” cùng tệp và phụ đề trên mọi thiết bị. Thẻ đã lưu giữ phần chữ và lịch ôn, mất liên
          kết phát.
        </p>
        {error && <p role="alert">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={busy} onClick={() => setDiscard(undefined)}>
            Giữ lại
          </Button>
          <Button disabled={busy} onClick={() => void remove()}>
            Xóa học liệu
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
