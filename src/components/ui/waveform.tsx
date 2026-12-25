"use client";

/** Dạng sóng nhỏ: chỉ chuyển động khi đang phát (CSS trong motion.css). */
export function Waveform({ playing, className }: { playing: boolean; className?: string }) {
  return (
    <span className={"wave " + (className ?? "")} data-playing={playing} aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <i key={i} style={{ "--i": i } as React.CSSProperties} />
      ))}
    </span>
  );
}
