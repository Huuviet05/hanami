import { useId } from "react";

const PINES = [
  { x: 288, y: 104, cls: "pine-1" },
  { x: 305, y: 93, cls: "pine-2" },
  { x: 315, y: 96, cls: "pine-3" },
  { x: 324, y: 88, cls: "pine-4" },
  { x: 330, y: 91, cls: "pine-5" },
  { x: 338, y: 78, cls: "pine-6" },
] as const;

const WATER_RIPPLES = [
  { d: "M189 127h36", cls: "ripple-1" },
  { d: "M221 132h29", cls: "ripple-2" },
  { d: "M260 127h16", cls: "ripple-3" },
  { d: "M237 150h19", cls: "ripple-4" },
  { d: "M250 156h31", cls: "ripple-5" },
  { d: "M185 153h20", cls: "ripple-6" },
] as const;

const WATER_SPARKLES = [
  { cx: 244, cy: 130, r: 2.2, cls: "spark-1" },
  { cx: 267, cy: 136, r: 2.6, cls: "spark-2" },
  { cx: 215, cy: 144, r: 1.9, cls: "spark-3" },
  { cx: 256, cy: 148, r: 2.1, cls: "spark-4" },
] as const;

const SKY_MOTES = [
  { cx: 298, cy: 36, r: 3.8, dx: -10, dy: -10, driftDur: "15.7s", driftDelay: "-1.8s", glowDur: "11.3s", glowDelay: "-0.9s", path: "a", glow: "b" },
  { cx: 254, cy: 28, r: 3.2, dx: 9, dy: -9, driftDur: "18.1s", driftDelay: "-6.6s", glowDur: "13.7s", glowDelay: "-3.4s", path: "b", glow: "a" },
  { cx: 322, cy: 58, r: 3.6, dx: -9, dy: -11, driftDur: "16.3s", driftDelay: "-10.9s", glowDur: "9.7s", glowDelay: "-4.8s", path: "c", glow: "d" },
  { cx: 234, cy: 52, r: 3.0, dx: 8, dy: -8, driftDur: "14.3s", driftDelay: "-3.7s", glowDur: "12.1s", glowDelay: "-1.5s", path: "a", glow: "c" },
  { cx: 288, cy: 86, r: 3.4, dx: -8, dy: -10, driftDur: "19.9s", driftDelay: "-12.3s", glowDur: "14.9s", glowDelay: "-5.7s", path: "b", glow: "b" },
  { cx: 268, cy: 68, r: 3.1, dx: 7, dy: -9, driftDur: "21.1s", driftDelay: "-8.4s", glowDur: "10.3s", glowDelay: "-6.2s", path: "c", glow: "a" },
  { cx: 310, cy: 96, r: 3.5, dx: -7, dy: -8, driftDur: "17.3s", driftDelay: "-4.9s", glowDur: "15.7s", glowDelay: "-2.3s", path: "a", glow: "d" },
] as const;

// Japanese cranes glide with their necks extended and feet trailing.
// The two wings hinge at the same shoulder, independently of the flight path.
const CRANES = [
  { x: 207, y: 31, scale: 0.67, tilt: -8 },
  { x: 307, y: 23, scale: 0.7, tilt: -3 },
  { x: 262, y: 2, scale: 1.19, tilt: -6 },
];

function Cranes() {
  return (
    <g className="fuji-flock" strokeLinejoin="round" strokeLinecap="round">
      {CRANES.map(({ x, y, scale, tilt }, index) => (
        <g key={x} className="crane-route" transform={`translate(${x} ${y})`}>
          <g className="crane-glide">
            <g transform={`scale(${scale}) rotate(${tilt})`}>
              <g className={`fuji-bird-flight bird-${index + 1}`}>
                <g className="fuji-wing fuji-wing-r" fill="var(--wing-shadow)">
                  <path d="M-5 1Q-4-8 0-12L-4-23Q1-21 5-14Q7-10 5 0Z" />
                  <path fill="currentColor" d="M-1-12L-7-22L-3-20L-5-24Q3-21 5-14L3-15L3-12L1-14Z" />
                </g>
                <path d="M-9 1L-29 4M-9 2L-26 6" stroke="var(--crane-feet, currentColor)" strokeWidth="1.2" />
                <path stroke="var(--crane-rim, none)" strokeWidth=".65" fill="currentColor" d="M-18 2Q-11-5 2-3L9-1Q12-1 18-6Q20-9 23-7L30-6L23-5Q20-5 17-2Q11 3 4 3Q-2 6-10 3L-16 5L-13 2Z" />
                <path fill="#fff8e7" d="M-12 0Q-7-6 5-2L7 1Q2 5-9 2L-6 1Z" />
                <path d="M6-2Q12 0 19-7" stroke="#fffaf0" strokeWidth=".95" />
                <path d="M19-7Q21-10 24-7L22-6.3Z" fill="#da4944" />
                <g className="fuji-wing fuji-wing-l">
                  <path fill="currentColor" d="M4 1Q1-10-9-16Q-17-22-25-21L-20-18L-26-19L-20-15L-25-16L-19-12L-23-12Q-19-8-13-7L-16-6L-11-4L-13-3Q-6 2 4 1Z" />
                  <path fill="#fff9eb" d="M3.5 0Q0-10-10-16L-19-19L-13-14L-18-15L-11-10L-15-11L-9-6L-12-6Q-7-1 3.5 0Z" />
                  <path fill="var(--wing-shadow)" d="M2-1L-11-14L-7-8L-10-9L-5-4L-8-5Z" />
                </g>
              </g>
            </g>
          </g>
        </g>
      ))}
    </g>
  );
}

export function FujiBackdrop({ className, panorama = false }: { className?: string; panorama?: boolean }) {
  const frame = className ? `fuji-backdrop ${className}` : "fuji-backdrop";
  const uid = useId().replace(/:/g, "");
  const pineId = `${uid}-pine`;
  const mistId = `${uid}-mist`;
  const fadeId = `${uid}-fade`;
  const haloId = `${uid}-halo`;
  const sunGradId = `${uid}-sun`;
  const mistBandId = `${uid}-mband`;
  const skyMoteId = `${uid}-smote`;

  const landscape = (
    <svg
      className={panorama ? undefined : frame}
      viewBox="0 -42 340 208"
      preserveAspectRatio="xMaxYMax meet"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <path
          id={pineId}
          d="M0 0 -3 7 -2 7 -6 13 -4 13 -8 20 -3 19 -3 24 3 24 3 19 8 20 4 13 6 13 2 7 3 7Z"
        />
        <mask id={mistId}>
          <rect width="340" height="166" fill={`url(#${fadeId})`} />
        </mask>
        <linearGradient id={fadeId}>
          <stop offset=".32" stopColor="black" />
          <stop offset=".6" stopColor="white" />
        </linearGradient>
        <radialGradient id={haloId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffd7b8" stopOpacity="0.72" />
          <stop offset="52%" stopColor="#fb9787" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#fb9787" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={sunGradId} cx="38%" cy="34%" r="68%">
          <stop offset="0%" stopColor="#ffc5a6" />
          <stop offset="55%" stopColor="#fb9787" />
          <stop offset="100%" stopColor="#ec7468" />
        </radialGradient>
        <linearGradient id={mistBandId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#fffaf5" stopOpacity="0" />
          <stop offset="45%" stopColor="#fffaf5" stopOpacity="0.58" />
          <stop offset="100%" stopColor="#fffaf5" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={skyMoteId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fffdf2" stopOpacity="1" />
          <stop offset="40%" stopColor="#ffdfa8" stopOpacity="0.68" />
          <stop offset="100%" stopColor="#ffb494" stopOpacity="0" />
        </radialGradient>
      </defs>

      <g className="fuji-landscape" mask={`url(#${mistId})`}>
        <circle className="fuji-sun-halo" cx="278" cy="59" r="62" fill={`url(#${haloId})`} />
        <circle className="fuji-sun" cx="278" cy="59" r="31" fill={`url(#${sunGradId})`} />

        {/* Dual-layer drifting clouds */}
        <g className="fuji-clouds-back" stroke="#fff8ed" strokeLinecap="round" strokeWidth="2.8" opacity="0.9">
          <path d="M180 64h31m-10-5h16" />
          <path d="M265 39h14" />
        </g>
        <g className="fuji-clouds-front" stroke="#fff8ed" strokeLinecap="round" strokeWidth="3">
          <path d="M288 45h45" />
          <path d="M260 75h60" />
        </g>

        {/* Soft sunlit firefly motes drifting slowly in the sunrise sky */}
        {SKY_MOTES.map((m, idx) => (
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
              className={`fuji-sky-mote firefly-glow-${m.glow}`}
              cx={m.cx}
              cy={m.cy}
              r={m.r}
              fill={`url(#${skyMoteId})`}
              style={{
                ["--glow-dur" as string]: m.glowDur,
                ["--glow-delay" as string]: m.glowDelay,
              }}
            />
          </g>
        ))}

        {/* Mt. Fuji & mountain ridges */}
        <g className="fuji-mountain">
          <path
            fill="#c6d6e6"
            d="m126 97 33-10 11 1 29-13 31 13 30-6 36 2 26-16 23-3v62H120Z"
          />
          <path
            fill="#849ebf"
            d="M132 125q55-27 91-70l12-2 12 1q36 46 100 60v35H132Z"
          />
          <path
            fill="#657fa6"
            d="m244 56 4 14 4 6-14-14 7 19 14 16-20-21 9 20 31 23h61v-7q-57-12-93-58Z"
          />
          <path
            fill="#d1dfed"
            d="m222 61-7 14-20 21 27-21 6-14-10 29 18-32Z"
          />
          <path
            fill="#fffaf5"
            d="m197 81 26-26 12-2 12 1 22 24-14-8 4 7-13-11 3 9-9-11-5 11-2-8-9 11 2-11-16 14 6-10Z"
          />
          <rect
            className="fuji-mist-band"
            x="160"
            y="95"
            width="136"
            height="13"
            rx="6.5"
            fill={`url(#${mistBandId})`}
          />
          <path
            fill="#58779d"
            d="m136 101 22-9 10 2 20 4 18 10 23 5 23-10 26 5 15-14 21-2 26-9v83H118Z"
          />
          <path
            fill="#3d5d87"
            d="M146 104q30-5 50 6t41 8c27-2 40-11 61-10l42-10v68H140Z"
          />
        </g>

        {/* Sunlit lake with staggered shimmering ripples & twinkling sunlight glints */}
        <g className="fuji-water-group">
          <path fill="#a1bad3" d="M139 121h201v45H139Z" />
          <ellipse
            className="fuji-lake-glint"
            cx="268"
            cy="134"
            rx="46"
            ry="12"
            fill="#ffd6c4"
          />
          <g stroke="#fffaf4" strokeLinecap="round" strokeWidth="1.7">
            {WATER_RIPPLES.map((r) => (
              <path key={r.cls} className={`fuji-ripple ${r.cls}`} d={r.d} />
            ))}
          </g>
          <g fill="#fffdf6">
            {WATER_SPARKLES.map((s) => (
              <circle key={s.cls} className={`fuji-sparkle ${s.cls}`} cx={s.cx} cy={s.cy} r={s.r} />
            ))}
          </g>
        </g>

        {/* Lakeside pine silhouette swaying gently in the wind */}
        <g className="fuji-pines" fill="#2f4d78">
          <path d="m260 128 36-10 44-15v63h-46l-11-12 16-14-15-9Z" />
          {PINES.map((p) => (
            <g key={p.cls} transform={`translate(${p.x} ${p.y})`}>
              <use href={`#${pineId}`} className={`fuji-pine-tree ${p.cls}`} />
            </g>
          ))}
        </g>
      </g>
      {!panorama && <Cranes />}
    </svg>
  );

  if (!panorama) return landscape;
  // The mountain keeps its aspect ratio. The birds use the full card's
  // viewport so percentage translations reach both edges at every width.
  return (
    <svg className={frame} fill="none" aria-hidden="true">
      {landscape}
      <Cranes />
    </svg>
  );
}
