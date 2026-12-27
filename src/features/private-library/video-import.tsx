"use client";

import { Languages, Subtitles } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { checkTrack, maxDuration, track } from "./captions";
import { pastedTranscript, videoOrigin, youtubeId } from "./transcript";
import { translateMissing, type Task } from "./local-ai";
import { VideoPlayer } from "./youtube-player";
import { storeSource } from "./import-job";

export type Execute = (job: (task: Task) => Promise<string>) => void;
const result = z.union([
  z.object({ existing: z.uuid() }),
  z.object({ title: z.string(), duration: z.int().positive().max(maxDuration), cues: track.min(1) }),
]);

async function createLesson(id: string, task: Task) {
  task.status("Đang kiểm tra video, nhận diện lời Nhật và dịch Việt…");
  const response = await fetch("/api/v1/library/youtube", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, consent: true }),
    signal: task.signal,
    cache: "no-store",
  }).catch(() => null);
  const body = await response?.json().catch(() => null);
  task.signal.throwIfAborted();
  if (response?.status === 401 || response?.status === 403) throw Error("Đăng nhập lại để tạo phụ đề.");
  const data = result.safeParse(body).data;
  if (!response?.ok || !data)
    throw Error(
      typeof body?.error === "string" ? body.error : "Không nhận được phụ đề. Thử lại hoặc dán bản chép lời.",
    );
  if ("existing" in data) return "/thu-vien/" + data.existing + "?trung=1";
  checkTrack(data.cues, data.duration);
  return storeSource(
    { kind: "text", duration: data.duration, cues: data.cues, media: undefined, warnings: [] },
    { title: data.title, origin: videoOrigin(id), rights: "personal", expires_at: null },
    task,
  );
}

export function VideoImport({
  busy,
  execute,
  resetError,
}: {
  busy: boolean;
  execute: Execute;
  resetError: () => void;
}) {
  const [url, setUrl] = useState("");
  const [manual, setManual] = useState(false);
  const id = youtubeId(url);
  return (
    <fieldset className="private-fields mt-3 grid min-w-0 gap-4" disabled={busy}>
      <label>
        Liên kết YouTube
        <input
          type="url"
          required
          maxLength={512}
          placeholder="https://www.youtube.com/watch?v=…"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value.trim());
            resetError();
          }}
          aria-invalid={!!url && !id}
        />
      </label>
      {url && !id && <p role="alert">Dán liên kết HTTPS dẫn đến một video YouTube.</p>}
      {!manual ? (
        <>
          <div className="border-l-2 border-accent pl-4">
            <p className="font-semibold">Lời Nhật, furigana và bản dịch Việt</p>
            <p className="mt-1 text-sm leading-6 text-muted">
              Miễn phí trong hạn mức chung. Chọn video công khai cho phép nhúng, tối đa 30 phút. Hanami lưu lời theo
              từng câu và liên kết, không tải video.
            </p>
          </div>
          <p className="text-sm leading-6 text-muted" id="video-consent">
            Khi đồng ý, bạn xác nhận đã đủ 18 tuổi và có quyền gửi liên kết cho Google (YouTube và Gemini) để tạo phụ
            đề. Google có thể dùng dữ liệu để cải thiện dịch vụ và giữ nhật ký chống lạm dụng đến 55 ngày. Tránh nội
            dung nhạy cảm.
          </p>
          <div>
            <Button
              type="button"
              disabled={!id || busy}
              aria-describedby="video-consent"
              onClick={() => id && execute((task) => createLesson(id, task))}
            >
              <Languages /> Đồng ý và tạo phụ đề
            </Button>
          </div>
        </>
      ) : id ? (
        <ManualTranscript key={id} id={id} execute={execute} />
      ) : (
        <p className="text-sm text-muted">Dán liên kết để mở trình phát và nhập lời kèm mốc thời gian.</p>
      )}
      <div>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            resetError();
            setManual(!manual);
          }}
        >
          <Subtitles /> {manual ? "Quay lại tạo tự động" : "Dán bản chép lời có sẵn"}
        </Button>
      </div>
    </fieldset>
  );
}

function ManualTranscript({ id, execute }: { id: string; execute: Execute }) {
  const [duration, setDuration] = useState(0);
  const [translate, setTranslate] = useState(true);
  return (
    <form
      className="grid min-w-0 gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!duration || duration > maxDuration) return;
        const form = new FormData(event.currentTarget);
        const text = String(form.get("transcript") ?? "");
        const title = String(form.get("title") ?? "").trim() || "YouTube · " + id;
        execute(async (task) => {
          task.status("Đang kiểm tra mốc…");
          let cues = pastedTranscript(text, duration);
          if (translate) cues = await translateMissing(cues, task);
          checkTrack(cues, duration);
          return storeSource(
            { kind: "text", duration, cues, media: undefined, warnings: [] },
            { title, origin: videoOrigin(id), rights: "personal", expires_at: null },
            task,
          );
        });
      }}
    >
      <div className="grid min-w-0 items-start gap-4 sm:grid-cols-2">
        <VideoPlayer id={id} onDuration={setDuration} />
        <div>
          <label>
            Tên học liệu
            <input name="title" maxLength={140} placeholder={"YouTube · " + id} />
          </label>
          <label className="mt-3 block">
            Bản chép lời có mốc
            <textarea
              name="transcript"
              rows={5}
              required
              maxLength={180000}
              placeholder={"0:00 こんにちは。\n0:03 今日はいい天気ですね。"}
            />
          </label>
        </div>
      </div>
      {!duration && <p role="status">Đang kiểm tra thời lượng. Thử phát video nếu cần.</p>}
      {duration > maxDuration && <p role="alert">Chọn video không quá 30 phút.</p>}
      <label className="library-check">
        <input type="checkbox" checked={translate} onChange={(e) => setTranslate(e.target.checked)} />
        Dịch Việt trên máy (lần đầu có thể tải khoảng 230 MB)
      </label>
      <label className="library-check">
        <input type="checkbox" required />
        Tôi có quyền dùng bản chép lời để học riêng.
      </label>
      <Button type="submit" disabled={!duration || duration > maxDuration}>
        Nhập bản chép lời
      </Button>
    </form>
  );
}
