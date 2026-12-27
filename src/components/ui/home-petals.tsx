import { useId, type CSSProperties } from "react";

type MapleLeafSpec = {
  left: string;
  size: number;
  fallDuration: string;
  fallDelay: string;
  swayDuration: string;
  swayX: string;
  swayY: string;
  rotStart: string;
  rotMid: string;
  rotEnd: string;
  opacity: number;
  tone: "a" | "b" | "c";
};

// Authentic Kyoto autumn Momiji (Japanese red maple) palettes: sunlit golden-amber base into deep crimson tips.
const TONES = {
  a: { base: "#ff9b54", mid: "#e23646", tip: "#a91930", stem: "#821828" },
  b: { base: "#ffc064", mid: "#ee5042", tip: "#c4243a", stem: "#942130" },
  c: { base: "#ffd178", mid: "#eb6748", tip: "#c62f42", stem: "#962834" },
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

// 18 deterministic falling Japanese red maple leaves (Momiji) with layered depth & organic breeze drift.
const LEAVES: readonly MapleLeafSpec[] = [
  { left: "2%", size: 28, fallDuration: "13.2s", fallDelay: "-2.1s", swayDuration: "4.6s", swayX: "34px", swayY: "8px", rotStart: "-28deg", rotMid: "18deg", rotEnd: "42deg", opacity: 0.72, tone: "a" },
  { left: "7%", size: 20, fallDuration: "18.6s", fallDelay: "-9.4s", swayDuration: "5.8s", swayX: "-26px", swayY: "6px", rotStart: "22deg", rotMid: "-16deg", rotEnd: "-46deg", opacity: 0.48, tone: "b" },
  { left: "13%", size: 32, fallDuration: "14.6s", fallDelay: "-5.0s", swayDuration: "4.9s", swayX: "38px", swayY: "10px", rotStart: "-34deg", rotMid: "14deg", rotEnd: "38deg", opacity: 0.68, tone: "c" },
  { left: "19%", size: 21, fallDuration: "19.8s", fallDelay: "-13.2s", swayDuration: "6.1s", swayX: "-28px", swayY: "6px", rotStart: "18deg", rotMid: "-22deg", rotEnd: "-40deg", opacity: 0.46, tone: "a" },
  { left: "25%", size: 25, fallDuration: "16.0s", fallDelay: "-1.0s", swayDuration: "5.2s", swayX: "30px", swayY: "8px", rotStart: "-20deg", rotMid: "24deg", rotEnd: "46deg", opacity: 0.56, tone: "b" },
  { left: "31%", size: 19, fallDuration: "21.4s", fallDelay: "-16.0s", swayDuration: "6.4s", swayX: "-24px", swayY: "5px", rotStart: "14deg", rotMid: "-18deg", rotEnd: "-36deg", opacity: 0.4, tone: "c" },
  { left: "38%", size: 23, fallDuration: "17.4s", fallDelay: "-7.1s", swayDuration: "5.4s", swayX: "30px", swayY: "7px", rotStart: "-24deg", rotMid: "20deg", rotEnd: "44deg", opacity: 0.48, tone: "a" },
  { left: "44%", size: 27, fallDuration: "14.8s", fallDelay: "-11.6s", swayDuration: "4.8s", swayX: "-34px", swayY: "9px", rotStart: "26deg", rotMid: "-14deg", rotEnd: "-42deg", opacity: 0.58, tone: "c" },
  { left: "51%", size: 20, fallDuration: "19.2s", fallDelay: "-3.8s", swayDuration: "5.7s", swayX: "26px", swayY: "6px", rotStart: "-28deg", rotMid: "16deg", rotEnd: "36deg", opacity: 0.44, tone: "b" },
  { left: "57%", size: 26, fallDuration: "14.4s", fallDelay: "-8.5s", swayDuration: "4.7s", swayX: "-34px", swayY: "8px", rotStart: "30deg", rotMid: "-16deg", rotEnd: "-44deg", opacity: 0.6, tone: "a" },
  { left: "63%", size: 21, fallDuration: "20.4s", fallDelay: "-17.0s", swayDuration: "6.0s", swayX: "28px", swayY: "6px", rotStart: "-22deg", rotMid: "18deg", rotEnd: "40deg", opacity: 0.46, tone: "c" },
  { left: "69%", size: 33, fallDuration: "12.9s", fallDelay: "-3.0s", swayDuration: "4.4s", swayX: "-40px", swayY: "10px", rotStart: "24deg", rotMid: "-20deg", rotEnd: "-48deg", opacity: 0.74, tone: "a" },
  { left: "75%", size: 24, fallDuration: "16.8s", fallDelay: "-10.6s", swayDuration: "5.1s", swayX: "30px", swayY: "8px", rotStart: "-26deg", rotMid: "22deg", rotEnd: "42deg", opacity: 0.58, tone: "b" },
  { left: "80%", size: 27, fallDuration: "15.6s", fallDelay: "-6.3s", swayDuration: "4.9s", swayX: "-32px", swayY: "9px", rotStart: "20deg", rotMid: "-18deg", rotEnd: "-44deg", opacity: 0.66, tone: "c" },
  { left: "86%", size: 22, fallDuration: "18.2s", fallDelay: "-14.0s", swayDuration: "5.6s", swayX: "-24px", swayY: "7px", rotStart: "-18deg", rotMid: "22deg", rotEnd: "38deg", opacity: 0.54, tone: "a" },
  { left: "91%", size: 30, fallDuration: "14.2s", fallDelay: "-0.7s", swayDuration: "4.5s", swayX: "-34px", swayY: "9px", rotStart: "22deg", rotMid: "-20deg", rotEnd: "-46deg", opacity: 0.7, tone: "b" },
  { left: "95%", size: 20, fallDuration: "19.0s", fallDelay: "-12.5s", swayDuration: "5.9s", swayX: "-22px", swayY: "6px", rotStart: "-20deg", rotMid: "16deg", rotEnd: "36deg", opacity: 0.5, tone: "c" },
  { left: "98%", size: 25, fallDuration: "16.2s", fallDelay: "-4.7s", swayDuration: "5.0s", swayX: "-26px", swayY: "7px", rotStart: "18deg", rotMid: "-18deg", rotEnd: "-40deg", opacity: 0.6, tone: "a" },
];

export function HomePetals() {
  const uid = useId().replace(/:/g, "");

  return (
    <div className="home-petals" aria-hidden="true">
      {LEAVES.map((leaf, idx) => {
        const gradId = `${uid}-m-${idx}`;
        const palette = TONES[leaf.tone];
        return (
          <span
            key={idx}
            className={`home-petal home-petal-${leaf.tone}`}
            style={
              {
                left: leaf.left,
                width: `${leaf.size}px`,
                height: `${leaf.size}px`,
                "--fall-dur": leaf.fallDuration,
                "--fall-delay": leaf.fallDelay,
                "--sway-dur": leaf.swayDuration,
                "--sway-x": leaf.swayX,
                "--sway-y": leaf.swayY,
                "--rot-a": leaf.rotStart,
                "--rot-m": leaf.rotMid,
                "--rot-b": leaf.rotEnd,
                "--petal-alpha": leaf.opacity,
              } as CSSProperties
            }
          >
            <span className="home-petal-leaf">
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
                <path
                  d="M24 34.4 L24 6.5 M24 34.4 L11.4 13.2 M24 34.4 L36.6 13.2 M24 34.4 L7.2 24.4 M24 34.4 L40.8 24.4 M24 34.4 L14.4 35.8 M24 34.4 L33.6 35.8"
                  stroke="#ffe2c2"
                  strokeOpacity="0.42"
                  strokeWidth="0.72"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </span>
        );
      })}
    </div>
  );
}
