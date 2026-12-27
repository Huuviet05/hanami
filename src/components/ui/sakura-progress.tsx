"use client";
import { useI18n } from "@/i18n/client";
import { useEffect, useId, useState, type CSSProperties } from "react";
import { stagger } from "@/lib/motion";

/**
 * Cành hoa anh đào gắn với tiến độ thật trong ngày (thuần SVG + CSS).
 * `percent` là tỷ lệ phút học chủ động / mục tiêu (có thể >100).
 * `dayKey` là ngày học theo múi giờ hồ sơ, dùng để nhớ lần xem trước trong tab
 * và không phát lại hiệu ứng khi tải lại trang.
 */
const BLOSSOMS = [
  { x: 46, y: 76, s: 0.96, r: -14 },
  { x: 96, y: 58, s: 0.88, r: 18 },
  { x: 148, y: 66, s: 1.04, r: -8 },
  { x: 204, y: 42, s: 0.9, r: 22 },
  { x: 244, y: 80, s: 0.98, r: -20 },
  { x: 288, y: 52, s: 0.86, r: 12 },
  { x: 326, y: 28, s: 0.94, r: -6 },
] as const;

const PETALS = [
  { x: "18%", dx: "-16px", r: "-120deg", d: "0ms" },
  { x: "34%", dx: "14px", r: "140deg", d: "120ms" },
  { x: "52%", dx: "-10px", r: "-80deg", d: "50ms" },
  { x: "66%", dx: "18px", r: "155deg", d: "220ms" },
  { x: "80%", dx: "-14px", r: "-140deg", d: "170ms" },
] as const;

const SAKURA_PETAL_PATH = "M0,-1 C-4.2,-2.2 -5.8,-8.4 -1.7,-12.2 L0,-10.2 L1.7,-12.2 C5.8,-8.4 4.2,-2.2 0,-1 Z";
const BUD_PATH = "M0,2 C-4.2,-0.5 -3.6,-6.2 0,-9.5 C3.6,-6.2 4.2,-0.5 0,2 Z";

type Mode = "pending" | "static" | "bloom";

export function sakuraOpenCount(percent: number) {
  return (Math.min(Math.max(percent, 0), 100) / 100) * BLOSSOMS.length;
}

export function SakuraProgress({ percent, dayKey }: { percent: number; dayKey: string }) {
  const tr = useI18n();
  const gradient = useId();
  const [mode, setMode] = useState<Mode>("pending");
  const [from, setFrom] = useState(percent);
  const [petals, setPetals] = useState(false);
  const storeKey = `hanami:sakura:${dayKey}`;

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let previous: number | null = null;
    try {
      const raw = sessionStorage.getItem(storeKey);
      previous = raw === null ? null : Number(raw);
      sessionStorage.setItem(storeKey, String(percent));
    } catch {
      previous = null;
    }
    const changed = previous !== null && Number.isFinite(previous) && previous < percent;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- đọc sessionStorage chỉ có sau khi gắn vào trình duyệt
    setFrom(changed ? (previous as number) : percent);
    setMode(!reduce && changed ? "bloom" : "static");
    if (!reduce && changed && (previous as number) < 100 && percent >= 100) {
      setPetals(true);
      const timer = window.setTimeout(() => setPetals(false), 2800);
      return () => window.clearTimeout(timer);
    }
  }, [percent, storeKey]);

  const target = sakuraOpenCount(percent);
  const start = mode === "bloom" ? sakuraOpenCount(from) : target;
  const full = percent >= 100;
  const count = Math.floor(target);
  const label = full
    ? tr("Cành hoa nở đủ {0}/{1} bông", BLOSSOMS.length, BLOSSOMS.length)
    : tr("{0}/{1} bông hoa đã nở theo mục tiêu hôm nay", count, BLOSSOMS.length);

  return (
    <div className="sakura-progress" data-state={full ? "full" : count > 0 ? "growing" : "buds"}>
      <svg viewBox="0 0 360 112" role="img" aria-label={label} className="sakura-svg">
        <defs>
          <linearGradient id={gradient} x1="0" x2="1" y1="1" y2="0">
            <stop offset="0" stopColor="var(--edge)" />
            <stop offset="0.6" stopColor="var(--indigo)" stopOpacity="0.65" />
            <stop offset="1" stopColor="var(--blush)" />
          </linearGradient>
          <radialGradient id={`${gradient}-glow`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--sakura)" stopOpacity="0.4" />
            <stop offset="100%" stopColor="var(--sakura)" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* Cành chính + hoa lay nhẹ tự nhiên trong gió */}
        <g className="sakura-branch-sway">
          <path
            d="M4 103 C 58 94, 92 78, 128 67 S 208 56, 248 63 S 314 38, 350 13 C 351 12.2, 352 13.4, 351 14.5 C 316 42, 252 67, 246 66.5 C 208 60, 146 66, 128 71.5 C 92 83, 58 100, 6 108 Z"
            fill={`url(#${gradient})`}
            opacity="0.88"
          />
          {/* Nhánh phụ mảnh */}
          <path
            d="M128 69 C 138 83, 147 90, 162 96 M248 64 C 257 76, 267 82, 281 87 M200 58 C 202 48, 204 44, 204 42 M288 53 C 288 49, 288 45, 289 41"
            fill="none"
            stroke="var(--edge)"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.62"
          />
          {BLOSSOMS.map((b, i) => {
            const was = Math.min(Math.max(start - i, 0), 1);
            const now = Math.min(Math.max(target - i, 0), 1);
            const open = now >= 0.2;
            const blossomStyle = {
              "--s0": String(Math.max(0.42, 0.42 + was * 0.58)),
              "--s1": String(0.42 + now * 0.58),
              "--o0": String(Math.max(0.2, was)),
              "--o1": String(0.35 + now * 0.65),
              "--d": `${Math.round(stagger(i) * 1000)}ms`,
            } as CSSProperties;
            return (
              <g key={i} transform={`translate(${b.x} ${b.y}) scale(${b.s}) rotate(${b.r})`}>
                {/* Đài hoa / nụ khép */}
                <g
                  className="sakura-bud-sway"
                  style={{ "--bd": `${3.8 + (i % 4) * 0.45}s`, "--bdel": `${-i * 0.6}s` } as CSSProperties}
                  opacity={now >= 0.95 ? 0.35 : 0.95}
                >
                  <path d={BUD_PATH} fill={now > 0 ? "var(--blush)" : "var(--soft)"} stroke="var(--blush)" strokeWidth="1" />
                  <path d="M-2.5,2.2 Q0,0.4 2.5,2.2 L0,4.2 Z" fill="var(--sage)" opacity="0.85" />
                </g>
                {/* Bông sakura 5 cánh có khía */}
                {open && (
                  <g
                    className="sakura-flower-bob"
                    style={{ "--fd": `${3.0 + (i % 4) * 0.45}s`, "--fdel": `${-i * 0.55}s` } as CSSProperties}
                  >
                    {now >= 0.8 && (
                      <circle className="sakura-flower-glow" r="18" fill={`url(#${gradient}-glow)`} />
                    )}
                    <g
                      key={mode}
                      className="sakura-blossom"
                      data-bloom={mode === "bloom" ? "true" : undefined}
                      style={blossomStyle}
                    >
                      {[0, 72, 144, 216, 288].map((angle) => (
                        <path
                          key={angle}
                          d={SAKURA_PETAL_PATH}
                          transform={`rotate(${angle})`}
                          fill={now >= 1 ? "var(--sakura)" : "var(--blush)"}
                          opacity={now >= 1 ? 0.94 : 0.78}
                        />
                      ))}
                      <circle r="3" fill="var(--tint)" />
                      <circle r="1.4" fill="var(--accent)" opacity="0.7" />
                    </g>
                  </g>
                )}
              </g>
            );
          })}
        </g>
        {count > 0 && (
          <g className="sakura-ambient-field" aria-hidden="true">
            <path
              className="sakura-ambient-petal amb-1"
              d={SAKURA_PETAL_PATH}
              fill="var(--sakura)"
            />
            <path
              className="sakura-ambient-petal amb-2"
              d={SAKURA_PETAL_PATH}
              fill="var(--blush)"
            />
          </g>
        )}
      </svg>
      {petals && (
        <div className="petal-field" aria-hidden="true">
          {PETALS.map((p, i) => (
            <span
              key={i}
              className="petal"
              style={{ "--x": p.x, "--dx": p.dx, "--r": p.r, "--d": p.d } as CSSProperties}
            />
          ))}
        </div>
      )}
    </div>
  );
}
