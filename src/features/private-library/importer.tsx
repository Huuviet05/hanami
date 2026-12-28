"use client";

import { serviceErrorKey, UserFacingError } from "../../i18n/service-errors";
import { useI18n } from "@/i18n/client";
import { libraryFeedback } from "./feedback";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileAudio, Captions, Upload, Film, Languages, Link2 } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { checkTrack, time } from "./captions";
import { prepare, type Preview } from "./client";
import { asMp3, transcribe, translateMissing } from "./local-ai";
import { placeUpload } from "./manage";
import { storeSource } from "./import-job";
import { VideoImport, type Execute } from "./video-import";

export const localNotice =
  "Xử lý ngay trên thiết bị, không cần khóa hoặc phí AI. Lần đầu máy tải mô hình từ Hugging Face (khoảng 310 MB). Giữ trang mở. Tệp và phụ đề được lưu riêng trong Hanami.";
export function Importer({
  close,
  initial,
  parent = null,
  shared,
}: {
  close: () => void;
  initial?: string;
  parent?: string | null;
  shared?: boolean;
}) {
  const tr = useI18n();
  const router = useRouter();
  const [video, setVideo] = useState(false);
  const [own, setOwn] = useState(false);
  const [title, setTitle] = useState("");
  const [files, setFiles] = useState<{ media?: File; subtitles?: File }>({});
  const [preview, setPreview] = useState<Preview>();
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [showAutoHint, setShowAutoHint] = useState(false);
  const [busy, setBusy] = useState(false);
  const [auto, setAuto] = useState(!initial);
  const [overlap, setOverlap] = useState(false);
  const request = useRef<AbortController | null>(null);
  const choice = useRef<AbortController | null>(null);
  const needsSpeech = !!preview?.media && !preview.cues.length;
  const missing = needsSpeech || preview?.cues.some((c) => !c.vi);
  const generate = auto && missing && !initial;
  useEffect(
    () => () => {
      request.current?.abort();
      choice.current?.abort();
    },
    [],
  );
  async function choose(key: "media" | "subtitles", file?: File) {
    choice.current?.abort();
    const handle = new AbortController();
    choice.current = handle;
    const next = { ...files, [key]: file };
    setFiles(next);
    setPreview(undefined);
    setShowAutoHint(false);
    setError("");
    setOverlap(false);
    if (!next.media && !next.subtitles) {
      setProgress("");
      return;
    }
    if (file && (!title || title === files[key]?.name.replace(/\.[^.]+$/, "")))
      setTitle(file.name.replace(/\.[^.]+$/, "").slice(0, 140));
    try {
      let media = next.media;
      setProgress("Đang đọc tệp…");
      if (media && /\.(wav|m4a|mov)$/i.test(media.name)) {
        setProgress("Đang chuyển âm thanh sang MP3 tại máy…");
        media = await asMp3(media, handle.signal);
      }
      const data = await prepare(media, next.subtitles);
      if (!handle.signal.aborted) setPreview(data);
    } catch (e) {
      if (!handle.signal.aborted) setError(serviceErrorKey(e));
    } finally {
      if (!handle.signal.aborted) setProgress("");
    }
  }
  const execute: Execute = async (job) => {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setShowAutoHint(false);
    setError("");
    try {
      const path = await job({ signal: controller.signal, status: setProgress });
      if (!initial) await placeUpload(path, parent);
      if (!controller.signal.aborted) {
        close();
        router.push(path);
        router.refresh();
      }
    } catch (e) {
      if (!controller.signal.aborted) setError(serviceErrorKey(e));
      router.refresh();
    } finally {
      setBusy(false);
      setProgress("");
      request.current = null;
    }
  };
  function submit(form: FormData) {
    if (!preview) return;
    execute(async (task) => {
      let cues = preview.cues;
      const expiry = String(form.get("expires") || "");
      if (expiry && new Date(expiry + "T23:59:59").getTime() <= Date.now()) throw new UserFacingError("Ngày sử dụng đã hết hạn.");
      if (generate) {
        try {
          if (needsSpeech && preview.media) {
            cues = await transcribe(preview.media, preview.duration, task);
            task.signal.throwIfAborted();
            setPreview({ ...preview, cues });
          }
          cues = await translateMissing(cues, task);
          task.signal.throwIfAborted();
          const warnings = checkTrack(cues, preview.duration);
          setPreview({ ...preview, cues, warnings });
          if (warnings.length && !overlap) throw new UserFacingError("Có câu chồng mốc. Kiểm tra trước khi nhập.");
        } catch (e) {
          if (!task.signal.aborted) {
            setAuto(false);
            setShowAutoHint(true);
          }
          throw e;
        }
      }
      const rights = form.get("rights");
      return storeSource(
        { ...preview, cues },
        {
          title,
          origin: String(form.get("origin") || "").trim() || files.media?.name.slice(0, 240) || title,
          rights: rights === "licensed" || rights === "own" ? rights : "personal",
          expires_at: expiry ? new Date(expiry + "T23:59:59").toISOString() : null,
          resume: initial,
        },
        task,
      );
    });
  }
  const readError = !video && !preview && !!error;
  return (
    <Dialog
      open
      title={initial ? tr("Tiếp tục nhập") : tr("Thêm học liệu")}
      description={
        shared
          ? tr("Thư mục có liên kết. Nguồn tự tạo sẽ hiện với người có liên kết. Nguồn chỉ học cá nhân vẫn được ẩn.")
          : tr("Nguồn mới chỉ bạn xem được cho đến khi chia sẻ.")
      }
      onClose={() => {
        if (!busy) close();
      }}
      size="wide"
    >
      {!initial && (
        <div className="source-switch">
          {[false, true].map((yt) => (
            <button
              type="button"
              disabled={busy}
              key={String(yt)}
              aria-pressed={yt === video}
              onClick={() => {
                setVideo(yt);
                setError("");
              }}
            >
              {yt ? <Link2 /> : <Film />}
              {yt ? "YouTube" : tr("Tệp trên máy")}
            </button>
          ))}
        </div>
      )}
      {video ? (
        <VideoImport execute={execute} busy={busy} resetError={() => setError("")} />
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(new FormData(e.currentTarget));
          }}
          className="space-y-3"
        >
          <fieldset disabled={busy} className="private-fields grid min-w-0 gap-3">
            <div className="grid min-w-0 gap-3 sm:grid-cols-[1.25fr_1fr]">
              {(["media", "subtitles"] as const).map((key) => (
                <div key={key} className="library-file library-pick">
                  <label>
                    {key === "media" ? <FileAudio /> : <Captions />}
                    <span>{key === "media" ? tr("Chọn âm thanh hoặc video") : tr("Thêm phụ đề có sẵn")}</span>
                    <small>
                      {key === "media"
                        ? tr("MP3, MP4, WAV, M4A, MOV · 100 MB · 30 phút")
                        : tr("Tùy chọn · SRT hoặc WebVTT, tối đa 1 MB")}
                    </small>
                    <input
                      className="picker-input"
                      aria-describedby={readError ? "library-read-error" : undefined}
                      type="file"
                      aria-label={key === "media" ? tr("Âm thanh hoặc video") : tr("Phụ đề")}
                      accept={key === "media" ? ".mp3,.mp4,.m4a,.wav,.mov" : ".srt,.vtt"}
                      onChange={(e) => {
                        void choose(key, e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {files[key] && (
                    <button type="button" className="remove-chosen" onClick={() => void choose(key)}>
                      {files[key]?.name} {tr("· Bỏ tệp")}
                    </button>
                  )}
                </div>
              ))}
            </div>
            {readError && (
              <p id="library-read-error" role="alert" className="text-accent">
                {libraryFeedback(tr, error)}
              </p>
            )}
            {!!files.media && /\.(wav|m4a|mov)$/i.test(files.media.name) && (
              <p className="text-sm text-muted">{tr("Chỉ lưu phần âm thanh dưới dạng MP3. Để giữ hình, chọn video MP4.")}</p>
            )}
            {!initial && (!preview || missing) && (
              <div className="local-caption">
                <label className="library-check">
                  <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
                  <strong>
                    {!preview || needsSpeech ? tr("Tự tạo lời Nhật và dịch Việt") : tr("Dịch những câu còn thiếu")}
                  </strong>
                </label>
                <p className="text-sm leading-6 text-muted">
                  {auto ? tr(localNotice) : tr("Nhập nguyên bản. Sau đó có thể tạo lời và bản dịch trong trình học.")}
                </p>
              </div>
            )}
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <label>
                {tr("Tên học liệu")}
                <input
                  required
                  maxLength={140}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={tr("Theo tên tệp")}
                />
              </label>
              <label>
                {tr("Nguồn và ghi công")}
                <input name="origin" maxLength={240} placeholder={tr("Mặc định theo tên tệp")} />
              </label>
            </div>
            <details>
              <summary className="cursor-pointer py-3 text-sm font-medium">{tr("Quyền và hạn sử dụng")}</summary>
              <div className="grid gap-3 sm:grid-cols-2">
                <label>
                  {tr("Quyền sử dụng")}
                  <select name="rights" onChange={(e) => setOwn(e.target.value === "own")}>
                    <option value="personal">{tr("Chỉ học cá nhân")}</option>
                    <option value="own">{tr("Tự biên soạn")}</option>
                    <option value="licensed">{tr("Được cấp phép")}</option>
                  </select>
                </label>
                <label>
                  {tr("Hạn sử dụng (nếu có)")}
                  <input type="date" name="expires" />
                </label>
              </div>
            </details>
            {preview && (
              <div className="text-sm">
                <p>
                  {time(preview.duration)} ·{" "}
                  {preview.cues.length
                    ? preview.cues.length + (" " + tr("câu"))
                    : generate
                      ? tr("Sẵn sàng nhận diện tiếng Nhật")
                      : tr("Chưa có phụ đề")}
                </p>
                {!!preview.cues.length && (
                  <ol className="mt-2 max-h-28 divide-y overflow-auto">
                    {preview.cues.map((c) => (
                      <li key={c.id} className="py-2">
                        <span className="mr-2 tabular-nums text-muted">{time(c.start)}</span>{" "}
                        <span lang="ja">{c.ja}</span> {c.vi}
                      </li>
                    ))}
                  </ol>
                )}
                {!!preview.warnings.length && (
                  <label className="library-check">
                    <input type="checkbox" checked={overlap} onChange={(e) => setOverlap(e.target.checked)} required />
                    {libraryFeedback(tr, preview.warnings[0])} {tr("Tôi muốn giữ mốc.")}
                  </label>
                )}
              </div>
            )}
            <label className="library-check">
              <input type="checkbox" key={String(!!generate) + String(own)} required />
              {own
                ? tr("Tôi có quyền chia sẻ cả tệp và phụ đề") + (shared ? (" " + tr("với người có liên kết thư mục")) : "")
                : tr("Tôi có quyền dùng tệp để học riêng")}
              {generate ? (" " + tr("và đồng ý xử lý tự động tại máy")) : ""}.
            </label>
          </fieldset>
          <Button type="submit" disabled={!preview || busy || !title.trim()}>
            {generate ? <Languages /> : <Upload />}
            {generate ? tr("Tạo phụ đề và nhập") : tr("Nhập vào thư viện")}
          </Button>
        </form>
      )}
      <div className="job-feedback flex flex-wrap items-center gap-3">
        {busy && (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              request.current?.abort();
              close();
              router.refresh();
            }}
          >
            {tr("Hủy xử lý")}
          </Button>
        )}
        <span role="status" className="text-sm text-muted">
          {video && !busy ? "" : libraryFeedback(tr, progress)}
        </span>
      </div>
      {error && !readError && (
        <p role="alert" className="text-accent">
          {libraryFeedback(tr, error)}
          {showAutoHint && " " + tr("Có thể bật lại tự động hoặc nhập trước và bổ sung sau.")}
        </p>
      )}
    </Dialog>
  );
}
