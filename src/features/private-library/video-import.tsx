"use client";

import { ExternalLink, Languages } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { checkTrack, maxDuration } from "./captions";
import { pastedTranscript, videoOrigin, youtubeId } from "./transcript";
import { translateMissing, type Task } from "./local-ai";
import { generateVideo } from "./youtube";
import { VideoPlayer } from "./youtube-player";
import { storeSource } from "./import-job";

export type Execute = (job: (task: Task) => Promise<string>) => void;
export function VideoImport({ busy, execute }: { busy: boolean; execute: Execute }) {
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [mode, setMode] = useState<"link" | "paste">("link");
  const [duration, setDuration] = useState(0);
  const [connected, setConnected] = useState("");
  const id = youtubeId(url);
  const [translate, setTranslate] = useState(true);
  const ready = id && id === connected;
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!ready || !duration || duration > maxDuration) return;
        const form = event.currentTarget;
        const text = String(new FormData(form).get("transcript") ?? "");
        const password = form.querySelector<HTMLInputElement>("input[type=password]");
        const key = password?.value ?? "";
        if (password) password.value = "";
        execute(async (task) => {
          task.status(mode === "link" ? "Đang nhận diện lời Nhật và dịch video…" : "Đang kiểm tra mốc…");
          let cues = mode === "link" ? await generateVideo(id, key, task.signal) : pastedTranscript(text, duration);
          if (mode === "paste" && translate) cues = await translateMissing(cues, task);
          checkTrack(cues, duration);
          return storeSource(
            { kind: "text", duration, cues, media: undefined, warnings: [] },
            {
              title: title.trim() || "YouTube · " + id,
              origin: videoOrigin(id),
              rights: mode === "link" ? "licensed" : "personal",
              expires_at: null,
            },
            task,
          );
        });
      }}
    >
      <fieldset className="private-fields grid min-w-0 gap-3" disabled={busy}>
        <label>
          Liên kết YouTube
          <input
            type="url"
            required
            maxLength={512}
            placeholder="https://www.youtube.com/watch?v=…"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              setConnected("");
              setDuration(0);
            }}
          />
        </label>
        {url && !id && <p role="alert">Dán liên kết HTTPS dẫn đến một video YouTube.</p>}
        {!ready ? (
          <div>
            <p className="mb-3 text-sm text-muted">
              Mở trình phát YouTube để kiểm tra thời lượng. Hanami lưu liên kết và phụ đề riêng, không tải video.
            </p>
            <Button type="button" disabled={!id} onClick={() => setConnected(id ?? "")}>
              Mở video
            </Button>
          </div>
        ) : (
          <>
            <div className="grid min-w-0 items-start gap-4 sm:grid-cols-2">
              <div>
                <VideoPlayer id={id} onDuration={setDuration} />
                {!duration && (
                  <p role="status" className="mt-2 text-sm text-muted">
                    Đang kiểm tra thời lượng. Thử phát video nếu chưa thấy thời lượng.
                  </p>
                )}
              </div>
              <div>
                <label>
                  Tên học liệu
                  <input
                    maxLength={140}
                    placeholder={"YouTube · " + id}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </label>
                <label className="mt-3 block">
                  Cách lấy phụ đề
                  <select value={mode} onChange={(e) => setMode(e.target.value === "link" ? "link" : "paste")}>
                    <option value="link">Tự tạo bằng Gemini</option>
                    <option value="paste">Dán bản chép lời · Không cần khóa</option>
                  </select>
                </label>
              </div>
            </div>
            {duration > maxDuration && <p role="alert">Chọn video không quá 30 phút.</p>}
            {mode === "link" ? (
              <>
                <label>
                  Khóa Gemini API của bạn
                  <input
                    type="password"
                    autoComplete="off"
                    required
                    maxLength={256}
                    placeholder="Dùng một lần với dự án miễn phí"
                  />
                </label>
                <p className="text-sm leading-6 text-muted">
                  Chỉ dùng video công khai được phép xử lý. Liên kết và yêu cầu dịch gửi trực tiếp tới Google. Hanami
                  không lưu khóa. Google có thể dùng dữ liệu gói miễn phí để cải thiện dịch vụ và giữ nhật ký chống
                  lạm dụng đến 55 ngày. Không gửi nội dung nhạy cảm.
                </p>
                <a
                  className="inline-flex min-h-11 items-center gap-2 text-sm text-accent underline"
                  target="_blank"
                  rel="noreferrer"
                  href="https://aistudio.google.com/apikey"
                >
                  Mở Google AI Studio <ExternalLink size={15} />
                </a>
              </>
            ) : (
              <>
                <label>
                  Bản chép lời có mốc
                  <textarea
                    name="transcript"
                    rows={5}
                    required
                    maxLength={180000}
                    placeholder={"0:00 こんにちは。\n0:03 今日はいい天気ですね。"}
                  />
                </label>
                <p className="text-sm text-muted">
                  Trong phần mô tả YouTube, mở bản chép lời và sao chép kèm mốc thời gian.
                </p>
                <label className="library-check">
                  <input type="checkbox" checked={translate} onChange={(e) => setTranslate(e.target.checked)} />
                  Dịch Việt trên máy (lần đầu có thể tải khoảng 230 MB)
                </label>
              </>
            )}
            <label className="library-check">
              <input key={mode} type="checkbox" required />
              {mode === "link"
                ? "Tôi có quyền xử lý video bằng Gemini và dùng khóa gói miễn phí chưa bật thanh toán. Khóa có thanh toán có thể phát sinh phí."
                : "Tôi có quyền dùng bản chép lời để học riêng."}
            </label>
            <Button type="submit" disabled={!duration || duration > maxDuration}>
              <Languages />
              {mode === "link" ? "Tạo phụ đề song ngữ" : "Nhập bản chép lời"}
            </Button>
          </>
        )}
      </fieldset>
    </form>
  );
}
