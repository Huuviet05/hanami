"use client";
import { useEffect, useState } from "react";

/**
 * `true` chỉ khi kết quả vừa được nộp (trong 30 giây) và chưa phát hiệu ứng trong tab này.
 * Tải lại trang, quay lại sau đó hoặc xem lịch sử không phát lại hiệu ứng.
 */
export function useFreshResult(attemptId: string, submittedAt: string | null | undefined) {
  const [fresh, setFresh] = useState(false);
  useEffect(() => {
    const at = submittedAt ? Date.parse(submittedAt) : NaN;
    if (!Number.isFinite(at) || Date.now() - at > 30_000) return;
    const key = `hanami:seal:${attemptId}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- cần sessionStorage nên chỉ quyết định sau khi gắn vào trình duyệt
    setFresh(true);
  }, [attemptId, submittedAt]);
  return fresh;
}

const PETALS = [
  { x: "14%", dx: "-16px", r: "-130deg", d: "0ms" },
  { x: "30%", dx: "18px", r: "150deg", d: "120ms" },
  { x: "48%", dx: "-12px", r: "-90deg", d: "40ms" },
  { x: "64%", dx: "20px", r: "170deg", d: "220ms" },
  { x: "82%", dx: "-18px", r: "-140deg", d: "160ms" },
];

/** Vòng kết quả: vòng tròn đầy theo tỷ lệ, dấu tích được vẽ khi đã đạt. */
export function CompletionSeal({
  ratio,
  passed,
  play,
}: {
  ratio: number | null;
  passed: boolean;
  play: boolean;
}) {
  const [petals, setPetals] = useState(false);
  useEffect(() => {
    if (!play || !passed) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- đồng bộ với một lần phát hiệu ứng
    setPetals(true);
    const timer = window.setTimeout(() => setPetals(false), 2800);
    return () => window.clearTimeout(timer);
  }, [play, passed]);
  const filled = ratio === null ? 0 : Math.min(Math.max(ratio, 0), 1);
  return (
    <div className="seal" data-play={play || undefined} data-passed={passed || undefined} aria-hidden="true">
      <svg viewBox="0 0 80 80" fill="none" strokeWidth="6" strokeLinecap="round">
        <circle cx="40" cy="40" r="34" stroke="var(--line)" />
        {filled > 0 && (
          <circle
            className={play ? "draw-ring" : undefined}
            cx="40"
            cy="40"
            r="34"
            pathLength="1"
            strokeDasharray={`${filled} 1`}
            stroke={passed ? "var(--success)" : "var(--sakura)"}
            transform="rotate(-90 40 40)"
            style={{ "--d": "80ms" } as React.CSSProperties}
          />
        )}
        {passed && (
          <path
            className={play ? "draw" : undefined}
            d="M27 41.5 l9 9 l17 -19"
            pathLength="1"
            stroke="var(--success)"
            strokeWidth="5.5"
            strokeLinejoin="round"
            style={{ "--d": "460ms" } as React.CSSProperties}
          />
        )}
      </svg>
      {petals && (
        <div className="petal-field">
          {PETALS.map((p, i) => (
            <span
              key={i}
              className="petal"
              style={{ "--x": p.x, "--dx": p.dx, "--r": p.r, "--d": p.d } as React.CSSProperties}
            />
          ))}
        </div>
      )}
    </div>
  );
}
