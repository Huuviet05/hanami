import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type LightMote = {
  cx: number;
  cy: number;
  r: number;
  dx: number;
  dy: number;
  driftDur: string;
  driftDelay: string;
  glowDur: string;
  glowDelay: string;
  tone: "gold" | "warm";
};

// 16 fireflies with asynchronous slow wandering loops (13-21s) & soft bioluminescent pulses (6-9.5s).
const LIGHT_MOTES: readonly LightMote[] = [
  { cx: 742, cy: 196, r: 8.5, dx: -18, dy: -22, driftDur: "15.2s", driftDelay: "-1.4s", glowDur: "6.8s", glowDelay: "-0.8s", tone: "gold" },
  { cx: 706, cy: 174, r: 6.2, dx: 16, dy: -18, driftDur: "18.4s", driftDelay: "-7.1s", glowDur: "7.9s", glowDelay: "-3.2s", tone: "warm" },
  { cx: 774, cy: 158, r: 7.4, dx: -20, dy: -24, driftDur: "16.6s", driftDelay: "-11.4s", glowDur: "6.4s", glowDelay: "-4.5s", tone: "gold" },
  { cx: 668, cy: 146, r: 5.5, dx: 14, dy: -16, driftDur: "19.8s", driftDelay: "-4.3s", glowDur: "8.6s", glowDelay: "-1.9s", tone: "warm" },
  { cx: 726, cy: 238, r: 7.0, dx: -15, dy: -26, driftDur: "14.8s", driftDelay: "-8.8s", glowDur: "7.2s", glowDelay: "-5.1s", tone: "gold" },
  { cx: 620, cy: 118, r: 5.0, dx: 18, dy: -14, driftDur: "17.4s", driftDelay: "-13.1s", glowDur: "8.1s", glowDelay: "-2.4s", tone: "warm" },
  { cx: 758, cy: 96, r: 6.5, dx: -16, dy: -18, driftDur: "20.2s", driftDelay: "-2.9s", glowDur: "6.9s", glowDelay: "-5.8s", tone: "gold" },
  { cx: 690, cy: 84, r: 4.8, dx: 15, dy: -15, driftDur: "13.9s", driftDelay: "-9.7s", glowDur: "7.6s", glowDelay: "-1.2s", tone: "warm" },
  { cx: 642, cy: 214, r: 6.4, dx: -16, dy: -20, driftDur: "19.0s", driftDelay: "-5.7s", glowDur: "9.1s", glowDelay: "-6.4s", tone: "gold" },
  { cx: 786, cy: 218, r: 5.8, dx: -20, dy: -19, driftDur: "15.8s", driftDelay: "-10.5s", glowDur: "6.5s", glowDelay: "-2.9s", tone: "warm" },
  { cx: 562, cy: 162, r: 5.2, dx: 14, dy: -18, driftDur: "17.9s", driftDelay: "-14.6s", glowDur: "8.4s", glowDelay: "-4.1s", tone: "gold" },
  { cx: 526, cy: 192, r: 4.6, dx: -12, dy: -16, driftDur: "16.1s", driftDelay: "-3.1s", glowDur: "7.3s", glowDelay: "-0.4s", tone: "warm" },
  { cx: 594, cy: 244, r: 6.0, dx: 16, dy: -22, driftDur: "18.7s", driftDelay: "-12.0s", glowDur: "8.8s", glowDelay: "-5.5s", tone: "gold" },
  { cx: 682, cy: 268, r: 7.8, dx: -14, dy: -24, driftDur: "21.0s", driftDelay: "-0.8s", glowDur: "7.5s", glowDelay: "-3.7s", tone: "warm" },
  { cx: 748, cy: 132, r: 9.2, dx: -18, dy: -20, driftDur: "19.4s", driftDelay: "-15.9s", glowDur: "9.4s", glowDelay: "-7.2s", tone: "gold" },
  { cx: 616, cy: 62, r: 4.4, dx: 14, dy: -14, driftDur: "14.4s", driftDelay: "-6.2s", glowDur: "6.2s", glowDelay: "-1.6s", tone: "warm" },
];

const STEAM_PATHS = [
  { d: "M468 248c-13-19 12-32 1-54-7-15 8-27 13-40", cls: "wisp-1", outer: 14, inner: 6 },
  { d: "M504 242c12-20-11-34 3-56 9-15-6-27 5-42", cls: "wisp-2", outer: 15, inner: 6.5 },
  { d: "M538 248c-11-17 13-31 2-51-7-14 7-25 11-37", cls: "wisp-3", outer: 13, inner: 5.5 },
  { d: "M487 236c9-16-10-29 2-47 7-12-5-22 4-34", cls: "wisp-4", outer: 11, inner: 5 },
] as const;

export function HeroBanner({
  className,
  ariaLabel,
  children,
}: {
  className?: string;
  ariaLabel?: string;
  children: ReactNode;
}) {
  const uid = useId().replace(/:/g, "");
  const lanternGradId = `${uid}-lantern`;
  const moteGoldId = `${uid}-mgold`;
  const moteWarmId = `${uid}-mwarm`;
  const steamOuterGradId = `${uid}-souter`;
  const steamInnerGradId = `${uid}-sinner`;
  const moteMaskId = `${uid}-mmask`;
  const moteFadeId = `${uid}-mfade`;

  return (
    <section className={cn("lesson-hero", className)} aria-label={ariaLabel}>
      <div className="hero-art-layer" aria-hidden="true">
        <div className="hero-art-bg" />
        <div className="hero-sun-sweep" />
        <svg
          className="hero-atmosphere"
          viewBox="0 0 800 320"
          preserveAspectRatio="xMaxYMid slice"
          fill="none"
        >
          <defs>
            {/* Pure multi-stop radial gradients: silky diffused glow with zero expensive blur filters */}
            <radialGradient id={lanternGradId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffc270" stopOpacity="0.48" />
              <stop offset="28%" stopColor="#ff8847" stopOpacity="0.3" />
              <stop offset="58%" stopColor="#ff5d3a" stopOpacity="0.11" />
              <stop offset="100%" stopColor="#e8423f" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={moteGoldId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fffce6" stopOpacity="1" />
              <stop offset="32%" stopColor="#ffd77d" stopOpacity="0.72" />
              <stop offset="68%" stopColor="#ff9e4f" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#ff8040" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={moteWarmId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fffef4" stopOpacity="0.98" />
              <stop offset="36%" stopColor="#ffe59c" stopOpacity="0.62" />
              <stop offset="72%" stopColor="#ffb77a" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#ff9d6b" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={steamOuterGradId} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#fffdf9" stopOpacity="0" />
              <stop offset="35%" stopColor="#fffdf9" stopOpacity="0.22" />
              <stop offset="75%" stopColor="#fffaf4" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#fffaf4" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={steamInnerGradId} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#fffdf9" stopOpacity="0" />
              <stop offset="35%" stopColor="#fffdf9" stopOpacity="0.52" />
              <stop offset="75%" stopColor="#fffaf4" stopOpacity="0.26" />
              <stop offset="100%" stopColor="#fffaf4" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={moteFadeId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0.44" stopColor="black" />
              <stop offset="0.6" stopColor="white" />
              <stop offset="1" stopColor="white" />
            </linearGradient>
            <mask id={moteMaskId}>
              <rect width="800" height="320" fill={`url(#${moteFadeId})`} />
            </mask>
          </defs>

          {/* Diffused warm candlelight aura radiating softly from the red lantern */}
          <ellipse
            className="hero-lantern-glow"
            cx="764"
            cy="108"
            rx="118"
            ry="142"
            fill={`url(#${lanternGradId})`}
          />

          {/* Layered translucent rising steam ribbons right above the ramen bowl */}
          <g strokeLinecap="round">
            {STEAM_PATHS.map((s) => (
              <g key={s.cls} className={`hero-steam-wisp ${s.cls}`}>
                <path d={s.d} stroke={`url(#${steamOuterGradId})`} strokeWidth={s.outer} />
                <path d={s.d} stroke={`url(#${steamInnerGradId})`} strokeWidth={s.inner} />
              </g>
            ))}
          </g>

          {/* Slow wandering fireflies with asynchronous gentle bioluminescent breathing */}
          <g mask={`url(#${moteMaskId})`}>
            {LIGHT_MOTES.map((m, idx) => (
              <g
                key={idx}
                className="hero-mote-drift"
                style={{
                  ["--mdx" as string]: `${m.dx}px`,
                  ["--mdy" as string]: `${m.dy}px`,
                  ["--drift-dur" as string]: m.driftDur,
                  ["--drift-delay" as string]: m.driftDelay,
                }}
              >
                <circle
                  className="hero-light-mote"
                  cx={m.cx}
                  cy={m.cy}
                  r={m.r}
                  fill={`url(#${m.tone === "gold" ? moteGoldId : moteWarmId})`}
                  style={{
                    ["--glow-dur" as string]: m.glowDur,
                    ["--glow-delay" as string]: m.glowDelay,
                  }}
                />
              </g>
            ))}
          </g>
        </svg>
      </div>
      <div className="hero-content">{children}</div>
    </section>
  );
}
