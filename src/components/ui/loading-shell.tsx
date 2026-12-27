import type { ReactNode } from "react";

const PETAL_PATH = "M22 20C14 16 11 6 19 1l3 4 3-4c8 5 5 15-3 19Z";
const PETAL_ANGLES = [0, 72, 144, 216, 288] as const;

export function HanamiLoadingShell({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div
      className="account hanami-loading-shell mx-auto grid hanami-frame gap-6 pb-14 pt-6 sm:pt-8"
      aria-busy="true"
    >
      <div className="hanami-loading-bar" aria-hidden="true">
        <span className="hanami-loading-beam" />
      </div>

      <div className="hanami-loading-head" role="status" aria-live="polite">
        <span className="hanami-loading-emblem" aria-hidden="true">
          <svg viewBox="0 0 44 44" width="28" height="28">
            <g className="hanami-load-blossom">
              {PETAL_ANGLES.map((deg, idx) => (
                <g key={deg} transform={deg === 0 ? undefined : `rotate(${deg} 22 22)`}>
                  <path
                    className="hanami-load-petal"
                    d={PETAL_PATH}
                    style={{ ["--p" as string]: idx }}
                  />
                </g>
              ))}
            </g>
          </svg>
        </span>
        <span className="hanami-loading-text">{label}</span>
        <span className="hanami-loading-dots" aria-hidden="true">
          <i style={{ ["--i" as string]: 0 }} />
          <i style={{ ["--i" as string]: 1 }} />
          <i style={{ ["--i" as string]: 2 }} />
        </span>
      </div>

      {children}
    </div>
  );
}
