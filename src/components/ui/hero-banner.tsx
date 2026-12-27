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
  path: "a" | "b" | "c";
  glow: "a" | "b" | "c" | "d";
  tone: "gold" | "warm" | "amber";
};

// 24 organic fireflies: 3 distinct wandering paths × 4 asymmetrical bioluminescent rhythms × coprime periods.
const LIGHT_MOTES: readonly LightMote[] = [
  { cx: 742, cy: 196, r: 8.8, dx: -22, dy: -24, driftDur: "15.7s", driftDelay: "-1.3s", glowDur: "11.3s", glowDelay: "-0.7s", path: "a", glow: "a", tone: "gold" },
  { cx: 706, cy: 170, r: 6.8, dx: 18, dy: -19, driftDur: "19.3s", driftDelay: "-7.4s", glowDur: "13.7s", glowDelay: "-4.1s", path: "b", glow: "b", tone: "warm" },
  { cx: 774, cy: 154, r: 7.8, dx: -24, dy: -22, driftDur: "17.9s", driftDelay: "-12.1s", glowDur: "9.7s", glowDelay: "-5.3s", path: "c", glow: "c", tone: "amber" },
  { cx: 668, cy: 142, r: 6.2, dx: 16, dy: -17, driftDur: "22.7s", driftDelay: "-4.8s", glowDur: "14.9s", glowDelay: "-2.2s", path: "a", glow: "d", tone: "gold" },
  { cx: 726, cy: 242, r: 7.4, dx: -17, dy: -26, driftDur: "14.9s", driftDelay: "-9.2s", glowDur: "8.9s", glowDelay: "-6.1s", path: "b", glow: "a", tone: "amber" },
  { cx: 620, cy: 114, r: 5.8, dx: 20, dy: -15, driftDur: "18.1s", driftDelay: "-13.6s", glowDur: "12.7s", glowDelay: "-2.8s", path: "c", glow: "b", tone: "warm" },
  { cx: 758, cy: 92, r: 7.0, dx: -18, dy: -20, driftDur: "21.1s", driftDelay: "-3.1s", glowDur: "10.3s", glowDelay: "-7.4s", path: "a", glow: "c", tone: "gold" },
  { cx: 690, cy: 78, r: 5.4, dx: 17, dy: -16, driftDur: "13.7s", driftDelay: "-10.1s", glowDur: "15.1s", glowDelay: "-1.5s", path: "b", glow: "d", tone: "warm" },
  { cx: 642, cy: 214, r: 6.8, dx: -18, dy: -21, driftDur: "20.3s", driftDelay: "-5.9s", glowDur: "16.3s", glowDelay: "-8.9s", path: "c", glow: "b", tone: "gold" },
  { cx: 786, cy: 222, r: 6.4, dx: -22, dy: -20, driftDur: "16.3s", driftDelay: "-10.8s", glowDur: "7.9s", glowDelay: "-3.2s", path: "a", glow: "a", tone: "amber" },
  { cx: 562, cy: 158, r: 5.8, dx: 15, dy: -19, driftDur: "18.7s", driftDelay: "-15.2s", glowDur: "13.1s", glowDelay: "-4.6s", path: "b", glow: "c", tone: "gold" },
  { cx: 526, cy: 194, r: 5.2, dx: -14, dy: -17, driftDur: "16.7s", driftDelay: "-3.4s", glowDur: "10.9s", glowDelay: "-0.4s", path: "c", glow: "d", tone: "warm" },
  { cx: 594, cy: 248, r: 6.4, dx: 18, dy: -23, driftDur: "19.9s", driftDelay: "-12.7s", glowDur: "14.3s", glowDelay: "-6.7s", path: "a", glow: "b", tone: "gold" },
  { cx: 682, cy: 270, r: 8.2, dx: -16, dy: -25, driftDur: "23.3s", driftDelay: "-0.9s", glowDur: "11.9s", glowDelay: "-4.9s", path: "b", glow: "a", tone: "amber" },
  { cx: 748, cy: 128, r: 9.4, dx: -20, dy: -21, driftDur: "21.7s", driftDelay: "-16.4s", glowDur: "17.3s", glowDelay: "-9.1s", path: "c", glow: "b", tone: "gold" },
  { cx: 616, cy: 58, r: 5.0, dx: 16, dy: -15, driftDur: "14.3s", driftDelay: "-6.6s", glowDur: "8.3s", glowDelay: "-1.9s", path: "a", glow: "d", tone: "warm" },
  // Extra 8 fireflies tucked along the indigo noren curtain, lantern rim & warm lower wood for richer depth.
  { cx: 698, cy: 112, r: 7.6, dx: -15, dy: -18, driftDur: "17.3s", driftDelay: "-8.3s", glowDur: "12.1s", glowDelay: "-3.7s", path: "b", glow: "c", tone: "gold" },
  { cx: 654, cy: 88, r: 6.0, dx: 19, dy: -14, driftDur: "24.1s", driftDelay: "-14.1s", glowDur: "9.3s", glowDelay: "-5.8s", path: "c", glow: "b", tone: "amber" },
  { cx: 718, cy: 56, r: 5.6, dx: -14, dy: -16, driftDur: "15.1s", driftDelay: "-4.2s", glowDur: "13.9s", glowDelay: "-10.2s", path: "a", glow: "a", tone: "warm" },
  { cx: 632, cy: 172, r: 5.4, dx: 17, dy: -20, driftDur: "22.1s", driftDelay: "-17.8s", glowDur: "10.7s", glowDelay: "-2.1s", path: "b", glow: "d", tone: "gold" },
  { cx: 766, cy: 268, r: 7.2, dx: -19, dy: -24, driftDur: "16.9s", driftDelay: "-2.7s", glowDur: "15.7s", glowDelay: "-6.3s", path: "c", glow: "b", tone: "amber" },
  { cx: 578, cy: 96, r: 4.8, dx: -13, dy: -14, driftDur: "19.1s", driftDelay: "-11.2s", glowDur: "7.3s", glowDelay: "-4.4s", path: "a", glow: "c", tone: "warm" },
  { cx: 736, cy: 162, r: 6.6, dx: 14, dy: -17, driftDur: "25.3s", driftDelay: "-9.9s", glowDur: "11.7s", glowDelay: "-0.3s", path: "b", glow: "b", tone: "gold" },
  { cx: 672, cy: 226, r: 5.8, dx: -16, dy: -19, driftDur: "18.3s", driftDelay: "-6.1s", glowDur: "16.9s", glowDelay: "-11.4s", path: "c", glow: "a", tone: "warm" },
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
  const moteAmberId = `${uid}-mamber`;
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
            {/* Pure multi-stop radial gradients: crisp firefly cores + silky halos, zero blur filters */}
            <radialGradient id={lanternGradId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffc270" stopOpacity="0.48" />
              <stop offset="28%" stopColor="#ff8847" stopOpacity="0.3" />
              <stop offset="58%" stopColor="#ff5d3a" stopOpacity="0.11" />
              <stop offset="100%" stopColor="#e8423f" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={moteGoldId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="24%" stopColor="#fff2a8" stopOpacity="0.94" />
              <stop offset="56%" stopColor="#ffbe4f" stopOpacity="0.46" />
              <stop offset="100%" stopColor="#ff8c38" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={moteWarmId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fffef8" stopOpacity="1" />
              <stop offset="28%" stopColor="#ffe89e" stopOpacity="0.86" />
              <stop offset="62%" stopColor="#ffb45e" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#ff944d" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={moteAmberId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fff8dc" stopOpacity="1" />
              <stop offset="26%" stopColor="#ffd26e" stopOpacity="0.9" />
              <stop offset="58%" stopColor="#ff983c" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#f26b32" stopOpacity="0" />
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

          {/* Slow wandering fireflies with non-uniform organic bioluminescent glow rhythms */}
          <g mask={`url(#${moteMaskId})`}>
            {LIGHT_MOTES.map((m, idx) => (
              <g
                key={idx}
                className={`hero-mote-drift firefly-path-${m.path}`}
                style={{
                  ["--mdx" as string]: `${m.dx}px`,
                  ["--mdy" as string]: `${m.dy}px`,
                  ["--drift-dur" as string]: m.driftDur,
                  ["--drift-delay" as string]: m.driftDelay,
                }}
              >
                <circle
                  className={`hero-light-mote firefly-glow-${m.glow}`}
                  cx={m.cx}
                  cy={m.cy}
                  r={m.r}
                  fill={`url(#${m.tone === "gold" ? moteGoldId : m.tone === "amber" ? moteAmberId : moteWarmId})`}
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
