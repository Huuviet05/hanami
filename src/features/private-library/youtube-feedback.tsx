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
  const failed = phase === "failed" || phase === "unavailable";
  return (
    <>
      {(phase === "waiting" || phase === "recovering" || phase === "blocked") && (
        <p role="status" className="mt-2 text-sm text-muted">
          {phase === "waiting"
            ? "YouTube đang tải đoạn đã chọn…"
            : phase === "recovering"
              ? "Đang nạp lại video tại mốc đã chọn…"
              : "Nhấn Phát trong video để tiếp tục."}
        </p>
      )}
      {(failed || phase === "waiting" || phase === "recovering") && (
        <div className="flex flex-wrap items-center gap-1 text-sm">
          {failed && (
            <>
              <p role="alert" className="w-full pt-2">
                {phase === "unavailable"
                  ? "Video không khả dụng trong trình phát nhúng."
                  : "YouTube chưa phát được đoạn này. Vị trí đã lưu được giữ nguyên."}
                {code ? " (Lỗi YouTube " + code + ")" : null}
              </p>
              <button className="min-h-11 px-2 font-semibold text-accent" type="button" onClick={() => restart()}>
                Tải lại trình phát
              </button>
            </>
          )}
          {onRestore && phase !== "unavailable" && Math.abs(start - last) > 1000 && (
            <button type="button" className="min-h-11 px-2 font-semibold text-accent" onClick={onRestore}>
              {last === 0 ? "Phát từ đầu" : "Về mốc đã nghe · " + time(last).slice(3, 8)}
            </button>
          )}
          {onParallel && (
            <button
              type="button"
              className="min-h-11 rounded-lg bg-tint px-3 font-semibold text-accent"
              onClick={onParallel}
            >
              Chuyển sang học song song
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
            Mở trên YouTube
          </a>
        </div>
      )}
      {onParallel && phase !== "unavailable" && (
        <details className="text-sm leading-6 text-muted">
          <summary className="min-h-11 w-fit cursor-pointer py-2.5 font-medium text-accent">
            {standard
              ? "Đang dùng YouTube tiêu chuẩn"
              : failed
                ? "Thử trình phát khác trong Hanami"
                : "Tùy chọn trình phát"}
          </summary>
          <p>
            {standard
              ? "Chuyển về chế độ tăng cường quyền riêng tư cho video này."
              : "Hanami mặc định dùng chế độ tăng cường quyền riêng tư. Nếu video không tải được, bạn có thể thử trình phát tiêu chuẩn. YouTube có thể dùng cookie và ghi lịch sử xem."}
          </p>
          <button
            type="button"
            className="min-h-11 text-left font-semibold text-accent underline underline-offset-4"
            onClick={() => restart(true)}
          >
            {standard ? "Dùng chế độ riêng tư" : "Dùng YouTube tiêu chuẩn"}
          </button>
        </details>
      )}
    </>
  );
}
