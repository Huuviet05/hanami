import { useId, type CSSProperties } from "react";

// Authentic Kyoto autumn Momiji (Japanese red maple) palettes: sunlit golden-amber base into deep crimson tips.
const TONES = {
  a: { base: "#ff9b54", mid: "#e23646", tip: "#a91930", stem: "#821828" },
  b: { base: "#ffda7b", mid: "#ed8734", tip: "#cc451c", stem: "#983c20" },
  c: { base: "#ffcb84", mid: "#ed6248", tip: "#bc3041", stem: "#962834" },
} as const;

// 7-lobed Japanese Momiji (Acer palmatum) silhouette with outward-tipped serrations & slender pointed tips.
const MOMIJI_LEAF_PATH =
  "M24 35.4 C20 37.6 15.2 38.2 11.2 36.8 C13.2 34.4 14.8 32.8 16.4 31.6 " +
  "C11.6 30.1 6.8 27.6 3.0 23.0 C7.4 22.0 11.8 22.8 16.0 25.8 " +
  "C13.0 22.0 10.6 18.2 9.2 15.4 L11.0 15.4 C9.6 13.2 8.7 11.0 8.2 8.8 " +
  "C12.2 11.2 16.0 15.4 19.5 21.0 " +
  "C18.6 17.6 18.1 14.8 18.0 12.8 L19.8 12.2 C20.8 8.4 22.2 5.0 24 2.0 " +
  "C25.8 5.0 27.2 8.4 28.2 12.2 L30.0 12.8 C29.9 14.8 29.4 17.6 28.5 21.0 " +
  "C32.0 15.4 35.8 11.2 39.8 8.8 C39.3 11.0 38.4 13.2 37.0 15.4 L38.8 15.4 " +
  "C37.4 18.2 35.0 22.0 32.0 25.8 " +
  "C36.2 22.8 40.6 22.0 45.0 23.0 C41.2 27.6 36.4 30.1 31.6 31.6 " +
  "C33.2 32.8 34.8 34.4 36.8 36.8 C32.8 38.2 28 37.6 24 35.4 Z";

// Stable starting positions keep the animation continuous across hydration.
type Leaf = readonly [
  x: number, size: number, seconds: number, phase: number,
  swing: number, alpha: number, tone: keyof typeof TONES,
];

const distant: Leaf[] = [
  [6, 24, 18, .72, 42, .62, "b"],
  [14, 32, 16, .24, -66, .65, "a"],
  [22, 25, 22, .51, 68, .54, "c"],
  [33, 22, 19, .91, -62, .58, "a"],
  [38, 34, 16, .12, 79, .68, "b"],
  [46, 19, 24, .68, -47, .5, "c"],
  [54, 27, 21, .83, 65, .62, "a"],
  [63, 30, 17, .32, -63, .61, "b"],
  [69, 23, 20, .62, 53, .64, "c"],
  [75, 31, 17, .17, -54, .65, "a"],
  [84, 28, 19, .45, 61, .56, "b"],
  [94, 21, 23, .92, -45, .65, "a"],
];

// Larger, saturated leaves stay in the margins. A few lighter leaves
// cross the scene with a longer glide, avoiding a uniform curtain of motion.
const near: Leaf[] = [
  [1.7, 38, 12.6, .21, 14, .87, "a"],
  [98, 32, 14.8, .39, -19, .82, "b"],
  [97.8, 37, 13.7, .81, 13, .9, "a"],
  [2, 27, 15.3, .91, -18, .78, "b"],
  [2.2, 31, 16.8, .58, -16, .85, "c"],
  [17, 25, 19.3, .45, 87, .34, "a"],
  [75, 24, 16.6, .28, -72, .36, "b"],
  [98.3, 40, 12.1, .11, -15, .88, "c"],
  [36, 23, 18.5, .75, -74, .31, "a"],
  [58, 27, 17.1, .6, 92, .32, "c"],
];

function Layer({ depth }: { depth: "near" | "far" }) {
  const leaves = depth === "near" ? near : distant;
  const uid = useId().replace(/:/g, "");
  return (
    <div className="maple-field" data-depth={depth}>
      {leaves.map(([x, size, seconds, phase, swing, alpha, tone], i) => {
        const gradId = uid + "-maple-" + i;
        const palette = TONES[tone];
        const style = {
          "--lane": x + "%",
          "--size": size + "px",
          "--fall": seconds + "s",
          "--start": -phase * seconds + "s",
          "--swing": swing + "px",
          "--gust": (seconds / (3.2 + (i % 4) * .45)) + "s",
          "--tilt": (i * 53 - 64) + "deg",
          "--alpha": alpha,
        } as CSSProperties;
        return (
          <span key={i} className="home-petal" style={style}>
            <svg viewBox="0 0 48 48" fill="none">
              <defs>
                <radialGradient id={gradId} cx="50%" cy="68%" r="64%">
                  <stop offset="0%" stopColor={palette.base} />
                  <stop offset="44%" stopColor={palette.mid} />
                  <stop offset="100%" stopColor={palette.tip} />
                </radialGradient>
              </defs>
              <path
                d="M24 34.4 Q23.2 40.4 21.4 46.2"
                stroke={palette.stem}
                strokeWidth="1.45"
                strokeLinecap="round"
              />
              <path d={MOMIJI_LEAF_PATH} fill={`url(#${gradId})`} />
              <path d="M24 3L24 35L28 27L26 18Z" fill="#fff4cc" opacity=".18" />
              <path
                d="M24 34.4 L24 6.5 M24 34.4 L11.4 13.2 M24 34.4 L36.6 13.2 M24 34.4 L7.2 24.4 M24 34.4 L40.8 24.4 M24 34.4 L14.4 35.8 M24 34.4 L33.6 35.8"
                stroke="#ffe2c2"
                strokeOpacity="0.42"
                strokeWidth="0.72"
                strokeLinecap="round"
              />
            </svg>
          </span>
        );
      })}
    </div>
  );
}

export function HomePetals() {
  return (
    <div className="home-petals" aria-hidden="true">
      <Layer depth="far" />
      <Layer depth="near" />
    </div>
  );
}
