import { useI18n } from "@/i18n/client";
import { time } from "./captions";

export type Phase = "ready" | "waiting" | "playing" | "blocked" | "recovering" | "failed" | "unavailable";

type Props = {
  phase: Phase;
  id: string;
  start: number;
  standard: boolean;
  last: number;
  code?: number;
  restart: (changeHost?: boolean) => void;
  pause: () => void;
  onParallel?: () => void;
  onRestore?: () => void;
};

export function YouTubeFeedback({
  phase,
  id,
  start,
  last,
  code,
  standard,
  restart,
  pause,
  onParallel,
  onRestore,
}: Props) {
  const tr = useI18n();
  const failed = phase === "failed" || phase === "unavailable";
  return (
    <>
      {(phase === "waiting" || phase === "recovering" || phase === "blocked") && (
        <p role="status" className="mt-2 text-sm text-muted">
          {phase === "waiting"
            ? tr("YouTube đang tải đoạn đã chọn…")
            : phase === "recovering"
              ? tr("Đang nạp lại video tại mốc đã chọn…")
              : tr("Nhấn Phát trong video để tiếp tục.")}
        </p>
      )}
      {(failed || phase === "waiting" || phase === "recovering") && (
        <div className="flex flex-wrap items-center gap-1 text-sm">
          {failed && (
            <>
              <p role="alert" className="w-full pt-2">
                {phase === "unavailable"
                  ? tr("Video không khả dụng trong trình phát nhúng.")
                  : tr("YouTube chưa phát được đoạn này. Vị trí đã lưu được giữ nguyên.")}
                {code ? (" " + tr("(Lỗi YouTube") + " ") + code + ")" : null}
              </p>
              <button className="min-h-11 px-2 font-semibold text-accent" type="button" onClick={() => restart()}>
                {tr("Tải lại trình phát")}
              </button>
            </>
          )}
          {onRestore && phase !== "unavailable" && Math.abs(start - last) > 1000 && (
            <button type="button" className="min-h-11 px-2 font-semibold text-accent" onClick={onRestore}>
              {last === 0 ? tr("Phát từ đầu") : (tr("Về mốc đã nghe ·") + " ") + time(last).slice(3, 8)}
            </button>
          )}
          {onParallel && (
            <button
              type="button"
              className="min-h-11 rounded-lg bg-tint px-3 font-semibold text-accent"
              onClick={onParallel}
            >
              {tr("Chuyển sang học song song")}
            </button>
          )}
          <a
            className="inline-flex min-h-11 items-center px-2 underline underline-offset-4"
            href={"https://www.youtube.com/watch?v=" + id + "&t=" + Math.floor(start / 1000) + "s"}
            onClick={() => {
              pause();
            }}
            target="_blank"
            rel="noreferrer"
          >
            {tr("Mở trên YouTube")}
          </a>
        </div>
      )}
      {onParallel && phase !== "unavailable" && (
        <details className="text-sm leading-6 text-muted">
          <summary className="min-h-11 w-fit cursor-pointer py-2.5 font-medium text-accent">
            {standard
              ? tr("Đang dùng YouTube tiêu chuẩn")
              : failed
                ? tr("Thử trình phát khác trong Hanami")
                : tr("Tùy chọn trình phát")}
          </summary>
          <p>
            {standard
              ? tr("Chuyển về chế độ tăng cường quyền riêng tư cho video này.")
              : tr("Hanami mặc định dùng chế độ tăng cường quyền riêng tư. Nếu video không tải được, bạn có thể thử trình phát tiêu chuẩn. YouTube có thể dùng cookie và ghi lịch sử xem.")}
          </p>
          <button
            type="button"
            className="min-h-11 text-left font-semibold text-accent underline underline-offset-4"
            onClick={() => restart(true)}
          >
            {standard ? tr("Dùng chế độ riêng tư") : tr("Dùng YouTube tiêu chuẩn")}
          </button>
        </details>
      )}
    </>
  );
}
