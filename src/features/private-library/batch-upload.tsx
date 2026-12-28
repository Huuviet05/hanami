"use client";

import { serviceErrorKey } from "../../i18n/service-errors";
import { useI18n } from "@/i18n/client";
import { libraryFeedback } from "./feedback";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Upload, CheckCircle2, AlertCircle } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { groupFiles, importGroup, type Group } from "./batch";
import { localNotice } from "./importer";

type Job = Group & { done?: boolean; failed?: boolean; message?: string };
export function BatchUpload({
  folder,
  shared,
  initial,
  close,
}: {
  folder: string | null;
  shared: boolean;
  initial: File[];
  close: () => void;
}) {
  const tr = useI18n();
  const [jobs, setJobs] = useState<Job[]>(() => groupFiles(initial));
  const [busy, setBusy] = useState(false);
  const [auto, setAuto] = useState(false);
  const [own, setOwn] = useState(false);
  const handle = useRef<AbortController | null>(null);
  const router = useRouter();
  useEffect(() => () => handle.current?.abort(), []);
  function choose(files: File[]) {
    if (!handle.current && files.length) {
      setJobs(groupFiles(files));
      setOwn(false);
      setAuto(false);
    }
  }
  async function run() {
    if (handle.current) return;
    const controller = new AbortController();
    handle.current = controller;
    setBusy(true);
    try {
      for (const [index, row] of jobs.entries()) {
        if (controller.signal.aborted) break;
        if (row.done || row.error) continue;
        const update = (patch: Partial<Job>) =>
          setJobs((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));
        const status = (message: string) => update({ message, failed: false });
        status("Đang đọc tệp…");
        try {
          const message = await importGroup(row, own ? "own" : "personal", folder, auto, {
            signal: controller.signal,
            status,
          });
          update({ done: true, message });
        } catch (e) {
          update({
            failed: true,
            message: controller.signal.aborted ? "Đã dừng. Có thể thử lại." : serviceErrorKey(e),
          });
        }
      }
    } finally {
      handle.current = null;
      setBusy(false);
      router.refresh();
    }
  }
  const remaining = jobs.filter((j) => !j.done && !j.error).length;
  return (
    <Dialog
      open
      title={tr("Tải nhiều tệp")}
      onClose={() => {
        if (!busy) close();
      }}
      size="wide"
    >
      <form
        className="grid min-w-0 gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void run();
        }}
      >
        <label
          className="library-file leading-6"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            choose(Array.from(e.dataTransfer.files));
          }}
        >
          <Upload size={20} />
          {tr("Chọn hoặc thả tệp vào đây")}
          <small>
            {tr("Ghép âm thanh hoặc video với SRT, VTT cùng tên. Ví dụ, bai01.mp3 đi cùng bai01.srt. Tệp phụ đề riêng vẫn nhập được.")}
          </small>
          <input
            disabled={busy}
            type="file"
            multiple
            aria-label={tr("Chọn nhiều tệp")}
            accept=".mp3,.mp4,.wav,.m4a,.mov,.srt,.vtt"
            onChange={(e) => choose(Array.from(e.target.files ?? []))}
          />
        </label>
        <p className="text-sm text-muted">
          {tr("Tối đa 100 nguồn mỗi lượt, 100 MB và 30 phút mỗi nguồn. WAV, M4A và MOV sẽ chuyển thành MP3.")}
        </p>
        {jobs.length > 100 && <p role="alert">{tr("Vui lòng chia nhỏ danh sách để nhập tiếp.")}</p>}
        {!!jobs.length && (
          <>
            <p role="status" className="font-semibold">
              {tr("Đã xử lý")} {jobs.filter((r) => r.done).length}/{jobs.length} {tr("nguồn")}
            </p>
            <ul className="max-h-56 divide-y overflow-y-auto">
              {jobs.map((job, index) => (
                <li key={index} className="grid gap-1 py-2 sm:grid-cols-2">
                  <span className="break-all text-sm">
                    {[job.media?.name, job.subtitles?.name].filter(Boolean).join(" + ") || job.name}
                  </span>
                  <span
                    className={
                      "inline-flex items-start gap-2 text-sm " +
                      (job.failed || job.error ? "text-accent" : "text-muted")
                    }
                  >
                    {job.done ? <CheckCircle2 size={17} /> : job.error || job.failed ? <AlertCircle size={17} /> : null}
                    {libraryFeedback(tr, job.error || job.message || "Chờ nhập")}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
        <fieldset disabled={busy} className="min-w-0">
          <label className="library-check">
            <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
            {tr("Tự tạo lời và dịch phần còn thiếu trên thiết bị")}
          </label>
          {auto && <p className="text-sm leading-6 text-muted">{tr(localNotice)}</p>}
          <label className="library-check">
            <input type="checkbox" checked={own} onChange={(e) => setOwn(e.target.checked)} />
            {tr("Tất cả do tôi tự tạo và có thể chia sẻ")}
          </label>
          <p className="text-sm text-muted">
            {own
              ? shared
                ? tr("Người có liên kết thư mục sẽ xem được các tệp mới.")
                : tr("Chỉ mở cho người xem sau khi chia sẻ.")
              : tr("Mặc định chỉ học cá nhân, kể cả trong thư mục đã chia sẻ.")}
          </p>
          <label className="library-check">
            <input type="checkbox" key={String(own) + String(auto) + jobs.map((j) => j.name).join("/")} required />
            {tr("Tôi có quyền sử dụng các tệp này.")}
          </label>
        </fieldset>
        <div className="flex flex-wrap gap-2">
          {busy ? (
            <Button type="button" variant="outline" onClick={() => handle.current?.abort()}>
              {tr("Dừng tải")}
            </Button>
          ) : (
            <>
              <Button disabled={!remaining || jobs.length > 100} type="submit">
                {jobs.some((j) => j.failed) ? tr("Thử lại") : tr("Nhập")} {remaining} {tr("nguồn")}
              </Button>
              <Button type="button" variant="outline" onClick={close}>
                {tr("Xong")}
              </Button>
            </>
          )}
        </div>
      </form>
    </Dialog>
  );
}
