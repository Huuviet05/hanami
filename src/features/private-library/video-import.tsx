"use client";

import { useI18n } from "@/i18n/client";
import { Languages, Subtitles } from "lucide-react";
import { useRef, useState } from "react";
import { collectVideo, videoDraft, type VideoDraft } from "./video-job";
import { Button } from "@/components/ui/button";
import { checkTrack, maxDuration } from "./captions";
import { pastedTranscript, videoOrigin, youtubeId } from "./transcript";
import { translateMissing, type Task } from "./local-ai";
import { VideoPlayer } from "./youtube-player";
import { storeSource } from "./import-job";

export type Execute = (job: (task: Task) => Promise<string>) => void;
async function createLesson(draft: VideoDraft, task: Task) {
  const id = draft.id;
  const data = await collectVideo(draft, task);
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
  const tr = useI18n();
  const [url, setUrl] = useState("");
  const [manual, setManual] = useState(false);
  const id = youtubeId(url);
  const job = useRef<VideoDraft | null>(null);
  const [resume, setResume] = useState(false);
  function reset() {
    job.current = null;
    setResume(false);
    resetError();
  }
  function start() {
    if (!id) return;
    const draft = job.current?.id === id ? job.current : videoDraft(id);
    job.current = draft;
    execute(async (task) => {
      try {
        return await createLesson(draft, task);
      } catch (e) {
        if (!task.signal.aborted) {
          if (!draft.next) job.current = null;
          setResume(!!draft.next);
        }
        throw e;
      }
    });
  }
  return (
    <fieldset className="private-fields mt-3 grid min-w-0 gap-4" disabled={busy}>
      <label>
        {tr("Liên kết YouTube")}
        <input
          type="url"
          required
          maxLength={512}
          placeholder="https://www.youtube.com/watch?v=…"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value.trim());
            reset();
          }}
          aria-invalid={!!url && !id}
        />
      </label>
      {url && !id && <p role="alert">{tr("Dán liên kết HTTPS dẫn đến một video YouTube.")}</p>}
      {!manual ? (
        <>
          <div className="border-l-2 border-accent pl-4">
            <p className="font-semibold">{tr("Lời Nhật, furigana và bản dịch Việt")}</p>
            <p className="mt-1 text-sm leading-6 text-muted">
              {tr("Miễn phí trong hạn mức chung. Chọn video công khai cho phép nhúng, tối đa 30 phút. Video dài được chia nhỏ, dùng nhiều lượt miễn phí. Giữ trang mở để có thể tiếp tục nếu bị gián đoạn. Hanami lưu lời theo từng câu và liên kết, không tải video.")}
            </p>
          </div>
          <p className="text-sm leading-6 text-muted" id="video-consent">
            {tr("Khi đồng ý, bạn xác nhận đã đủ 18 tuổi và có quyền gửi liên kết cho Google (YouTube và Gemini) để tạo phụ đề. Google có thể dùng dữ liệu để cải thiện dịch vụ và giữ nhật ký chống lạm dụng đến 55 ngày. Tránh nội dung nhạy cảm.")}
          </p>
          <div>
            <Button type="button" disabled={!id || busy} aria-describedby="video-consent" onClick={start}>
              <Languages /> {resume ? tr("Tiếp tục phần đang dở") : tr("Đồng ý và tạo phụ đề")}
            </Button>
          </div>
        </>
      ) : id ? (
        <ManualTranscript key={id} id={id} execute={execute} />
      ) : (
        <p className="text-sm text-muted">{tr("Dán liên kết để mở trình phát và nhập lời kèm mốc thời gian.")}</p>
      )}
      <div>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            reset();
            setManual(!manual);
          }}
        >
          <Subtitles /> {manual ? tr("Quay lại tạo tự động") : tr("Dán bản chép lời có sẵn")}
        </Button>
      </div>
    </fieldset>
  );
}

function ManualTranscript({ id, execute }: { id: string; execute: Execute }) {
  const tr = useI18n();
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
            {tr("Tên học liệu")}
            <input name="title" maxLength={140} placeholder={"YouTube · " + id} />
          </label>
          <label className="mt-3 block">
            {tr("Bản chép lời có mốc")}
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
      {!duration && <p role="status">{tr("Đang kiểm tra thời lượng. Thử phát video nếu cần.")}</p>}
      {duration > maxDuration && <p role="alert">{tr("Chọn video không quá 30 phút.")}</p>}
      <label className="library-check">
        <input type="checkbox" checked={translate} onChange={(e) => setTranslate(e.target.checked)} />
        {tr("Dịch Việt trên máy (lần đầu có thể tải khoảng 230 MB)")}
      </label>
      <label className="library-check">
        <input type="checkbox" required />
        {tr("Tôi có quyền dùng bản chép lời để học riêng.")}
      </label>
      <Button type="submit" disabled={!duration || duration > maxDuration}>
        {tr("Nhập bản chép lời")}
      </Button>
    </form>
  );
}
