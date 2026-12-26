"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileAudio, Captions, Upload } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { time } from "./captions";
import { fingerprint, prepare, send, upload, type Preview } from "./client";

export function Importer({ close, initial }: { close: () => void; initial?: string }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [files, setFiles] = useState<{ media?: File; subtitles?: File }>({});
  const [preview, setPreview] = useState<Preview>();
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [overlap, setOverlap] = useState(false);
  const request = useRef<AbortController | null>(null);
  const counter = useRef(0);
  async function choose(key: "media" | "subtitles", file?: File) {
    const next = { ...files, [key]: file };
    const generation = ++counter.current;
    setFiles(next);
    setPreview(undefined);
    setError("");
    setOverlap(false);
    if (!next.media && !next.subtitles) {
      setProgress("");
      return;
    }
    if (!title && file) setTitle(file.name.replace(/\.[^.]+$/, "").slice(0, 140));
    setProgress("Đang đọc tệp…");
    try {
      const data = await prepare(next.media, next.subtitles);
      if (counter.current === generation) setPreview(data);
    } catch (e) {
      if (counter.current === generation) setError((e as Error).message);
    } finally {
      if (counter.current === generation) setProgress("");
    }
  }
  async function submit(form: FormData) {
    if (!preview || request.current) return;
    const { duration, kind, media, cues } = preview;
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    setBusy(true);
    setError("");
    setProgress("Đang kiểm tra trùng…");
    try {
      const hash = await fingerprint(media, cues);
      const expiry = String(form.get("expires") || "");
      const rights = form.get("rights");
      const start = await send(
        {
          action: "begin",
          resume: initial,
          bytes: media?.size ?? 0,
          kind,
          title,
          confirmed: true,
          duration,
          cues,
          origin: String(form.get("origin") || ""),
          rights: rights === "licensed" || rights === "own" ? rights : "personal",
          expires_at: expiry ? new Date(expiry + "T23:59:59").toISOString() : null,
          fingerprint: hash,
        },
        signal,
      );
      if (!start.id) throw Error("Chưa nhận được mã nhập.");
      if (start.state !== "done") {
        if (media) {
          setProgress("Đang tải 0%");
          await upload(start.id, media, signal, (n) => setProgress("Đang tải " + n + "%"));
        }
        setProgress("Đang xác minh nguồn…");
        await send({ action: "finish", id: start.id, duration }, signal);
      }
      if (signal.aborted) return;
      close();
      router.push("/thu-vien/" + start.id + (start.state === "done" ? "?trung=1" : ""));
      router.refresh();
    } catch (e) {
      if (!signal.aborted) setError((e as Error).message);
      router.refresh();
    } finally {
      setBusy(false);
      setProgress("");
      request.current = null;
    }
  }
  return (
    <Dialog
      open
      title={initial ? "Tiếp tục nhập" : "Thêm học liệu"}
      description="Chỉ bạn có quyền mở nguồn này."
      onClose={() => {
        if (!busy) close();
      }}
      size="wide"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit(new FormData(e.currentTarget));
        }}
        className="space-y-4"
      >
        <fieldset className="private-fields grid min-w-0 gap-4 sm:grid-cols-2" disabled={busy}>
          {(["media", "subtitles"] as const).map((key) => (
            <div className="library-file" key={key}>
              <label>
                {key === "media" ? <FileAudio /> : <Captions />}
                <span>{key === "media" ? "Âm thanh hoặc video" : "Phụ đề"}</span>
                <small>{key === "media" ? "MP3, MP4 · 100 MB, 30 phút" : "SRT, WebVTT · UTF-8, 1 MB"}</small>
                <input
                  className={files[key] ? "library-picked" : undefined}
                  type="file"
                  aria-label={key === "media" ? "Âm thanh hoặc video" : "Phụ đề"}
                  accept={key === "media" ? ".mp3,.mp4" : ".srt,.vtt"}
                  onChange={(e) => {
                    void choose(key, e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
              {files[key] && (
                <button
                  type="button"
                  className="min-h-11 max-w-full break-all text-left text-sm font-medium text-accent underline"
                  onClick={() => void choose(key)}
                >
                  Bỏ {files[key]?.name}
                </button>
              )}
            </div>
          ))}
          <label>
            Tên học liệu
            <input required maxLength={140} value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label>
            Nguồn và ghi công
            <input name="origin" required maxLength={240} placeholder="Tác giả, nơi lấy tệp hoặc bản tự thu" />
          </label>
          <label>
            Quyền sử dụng
            <select name="rights">
              <option value="personal">Chỉ học cá nhân</option>
              <option value="own">Tự biên soạn</option>
              <option value="licensed">Được cấp phép</option>
            </select>
          </label>
          <label>
            Hạn sử dụng (nếu có)
            <input type="date" name="expires" />
          </label>
        </fieldset>
        {preview && (
          <div className="space-y-2 text-sm">
            <p className="font-semibold">
              {time(preview.duration)} · {preview.cues.length} câu
            </p>
            <ol className="max-h-40 divide-y overflow-auto">
              {preview.cues.map((c) => (
                <li key={c.id} className="py-2">
                  <span className="mr-3 tabular-nums text-muted">
                    {time(c.start)} – {time(c.end)}
                  </span>
                  <span lang="ja">{c.ja}</span> {c.vi}
                </li>
              ))}
            </ol>
            {!!preview.warnings.length && (
              <label className="library-check text-accent">
                <input type="checkbox" checked={overlap} onChange={(e) => setOverlap(e.target.checked)} required />
                {preview.warnings[0]} Tôi đã kiểm tra và muốn giữ mốc.
              </label>
            )}
          </div>
        )}
        <label className="library-check">
          <input type="checkbox" disabled={busy} required />
          Tôi có quyền sử dụng tệp để học riêng. Không chia sẻ hoặc gửi AI.
        </label>
        <p className="text-sm text-muted">Giữ trang mở khi tải. Bạn có thể nhập riêng phụ đề hoặc bổ sung lời sau.</p>
        {error && (
          <p role="alert" className="text-accent">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={!preview || busy || !title.trim()}>
            <Upload />
            Nhập vào thư viện
          </Button>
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
              Dừng tải
            </Button>
          )}
          <span role="status" className="text-sm text-muted">
            {progress}
          </span>
        </div>
      </form>
    </Dialog>
  );
}
