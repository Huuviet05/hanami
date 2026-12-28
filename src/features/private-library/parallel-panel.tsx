"use client";

import { useI18n } from "@/i18n/client";
import { ArrowUpRight, ChevronLeft, ChevronRight, Pause, Play, Radio, Timer } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { SelectMenu } from "@/components/ui/select";
import { time, type Cue } from "./captions";
import { watch } from "./transcript";
import { clockValue } from "./parallel-time";
import type { useParallel } from "./use-parallel";
import { FloatingCaption } from "./floating-caption";
import type { Reading } from "./transcript";

type Study = ReturnType<typeof useParallel>;
type Props = {
  videoId: string;
  position: number;
  duration: number;
  study: Study;
  caption: ReactNode;
  cues: Cue[];
  active?: Cue;
  reading?: Reading[];
  showVi: boolean;
  save?: () => void;
  saving: boolean;
  status: string;
};
const labels = {
  off: "",
  manual: "Tự căn giờ",
  playing: "Đang theo YouTube",
  paused: "YouTube đã dừng",
  waiting: "YouTube đang tải",
  ad: "Đang chờ hết quảng cáo",
};
function ShortTime({ ms }: { ms: number }) {
  return <span className="tabular-nums">{time(ms).slice(3, 8)}</span>;
}

export function ParallelPanel({
  videoId,
  position,
  duration,
  study,
  cues,
  active,
  reading,
  showVi,
  save,
  saving,
  status,
  caption,
}: Props) {
  const tr = useI18n();
  const [invalid, setInvalid] = useState(false);
  const prev = cues.findLast((c) => c.start < (active?.start ?? position));
  const next = cues.find((c) => c.start > (active?.start ?? position));
  const url = watch(videoId) + "&t=" + Math.floor(position / 1000) + "s";
  const navigation = (
    <>
      <Button
        size="icon"
        aria-label={tr("Câu trước")}
        variant="outline"
        disabled={!prev}
        onClick={() => prev && study.seek(prev.start)}
      >
        <ChevronLeft />
      </Button>
      {!study.linked && (
        <Button
          size="small"
          className="flex-1"
          disabled={!study.running && position === duration}
          onClick={study.toggle}
        >
          {study.running ? (
            <>
              <Pause />
              {tr("Dừng phụ đề")}
            </>
          ) : (
            <>
              <Play />
              {tr("Chạy phụ đề")}
            </>
          )}
        </Button>
      )}
      {study.linked && (
        <span className="flex-1 text-center text-sm font-medium">
          <ShortTime ms={position} /> / <ShortTime ms={duration} />
        </span>
      )}
      <Button
        size="icon"
        aria-label={tr("Câu tiếp theo")}
        variant="outline"
        disabled={!next}
        onClick={() => next && study.seek(next.start)}
      >
        <ChevronRight />
      </Button>
    </>
  );
  return (
    <div className="parallel-panel grid min-w-0 gap-3 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span role="status" className="inline-flex items-center gap-2 text-sm font-semibold text-accent">
          {study.linked ? <Radio size={18} /> : <Timer size={18} />}
          {tr(labels[study.state])}
        </span>
        <a
          className={buttonVariants({ variant: "soft", size: "small" })}
          target="_blank"
          rel="noopener noreferrer"
          href={url}
          onClick={(e) => {
            const key = study.join();
            e.currentTarget.href = study.installed ? url + "#hanami-" + key : url;
          }}
        >
          {study.state === "waiting" ? tr("Mở lại YouTube") : tr("Mở YouTube")} · <ShortTime ms={position} />
          <ArrowUpRight />
        </a>
      </div>
      {caption}
      <p className="text-sm leading-6 text-muted">
        {tr(study.message) ||
          (study.state === "ad"
            ? tr("Phụ đề sẽ tiếp tục khi video phát trở lại. Nếu chọn câu, Hanami sẽ tua sau quảng cáo.")
            : study.state === "waiting"
              ? tr("Đang chờ YouTube. Nếu video đứng lâu, hãy đóng tab video rồi mở lại từ mốc trên.")
              : study.linked
                ? tr("Phát và chỉnh tốc độ trên YouTube. Chọn câu trong Hanami để tua video.")
                : study.installed
                  ? tr("Mở YouTube bằng nút trên để kết nối. Nhấn Phát ở tab video nếu cần.")
                  : tr("Mở video bên cạnh Hanami. Khi video bắt đầu, bấm Chạy phụ đề. Tạm dừng khi có quảng cáo."))}
      </p>
      <div className="flex flex-wrap items-center gap-2">{navigation}</div>
      {!study.linked && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="small"
              aria-label={tr("Lùi phụ đề 1 giây")}
              onClick={() => study.seek(position - 1000)}
              disabled={position === 0}
            >
              {tr("−1 giây")}
            </Button>
            <Button
              variant="outline"
              size="small"
              aria-label={tr("Tiến phụ đề 1 giây")}
              onClick={() => study.seek(position + 1000)}
              disabled={position >= duration}
            >
              {tr("+1 giây")}
            </Button>
            <SelectMenu
              ariaLabel={tr("Tốc độ phụ đề")}
              className="min-w-20 flex-1"
              value={String(study.speed)}
              options={[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((n) => ({ value: String(n), label: n + "×" }))}
              onValueChange={(v) => study.changeSpeed(Number(v))}
            />
          </div>
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const at = clockValue(String(new FormData(form).get("moment")), duration);
              setInvalid(at === null);
              if (at !== null) {
                study.seek(at);
                form.reset();
              }
            }}
          >
            <input
              className="min-h-11 min-w-24 flex-1 tabular-nums"
              name="moment"
              aria-label={tr("Giờ trên YouTube")}
              placeholder={tr("Phút và giây")}
              maxLength={12}
              required
              aria-invalid={invalid}
              onChange={() => setInvalid(false)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && e.nativeEvent.isComposing) e.preventDefault();
              }}
            />
            <Button variant="outline" size="small" type="submit">
              {tr("Căn giờ")}
            </Button>
          </form>
          {invalid && (
            <p role="alert" className="text-sm text-accent">
              {tr("Nhập phút và giây trong video, ví dụ 01:15.")}
            </p>
          )}
        </>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {study.linked && (
          <Button variant="outline" size="small" onClick={study.unlink}>
            {tr("Căn giờ thủ công")}
          </Button>
        )}
        {save && (
          <Button variant="ghost" size="small" onClick={save} disabled={saving}>
            {tr("Lưu mốc này")}
          </Button>
        )}
        <FloatingCaption cue={active} reading={reading} showVi={showVi} controls={navigation} position={position} />
      </div>
      {save && (
        <p role="status" className="text-sm leading-5 text-muted">
          {tr(status) || tr("Chọn Lưu mốc này để lần sau học tiếp từ đây.")}
        </p>
      )}
      {!study.linked && (
        <details className="text-sm leading-6">
          <summary className="min-h-11 cursor-pointer py-3 font-semibold text-accent">
            {tr("Đồng bộ tự động với YouTube")}
          </summary>
          <p>
            {tr("Tiện ích tùy chọn cho Chrome trên máy tính. Giải nén tệp, mở")} <code>chrome://extensions</code>{tr(", bật Chế độ dành cho nhà phát triển rồi chọn Tải tiện ích đã giải nén. Tải lại Hanami và mở video từ Học song song.")}
          </p>
          <p className="mt-2 text-muted">
            {tr("Tiện ích kết nối hai tab của cùng video, chuyển thời gian, trạng thái phát và lệnh tua. Đóng tab video hoặc thoát Học song song để ngắt kết nối.")}
          </p>
          <a
            href="/hanami-youtube.zip"
            download
            className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
          >
            {tr("Tải tiện ích Hanami (.zip)")}
          </a>
        </details>
      )}
    </div>
  );
}
