const PETAL_PATH = "M22 20C14 16 11 6 19 1l3 4 3-4c8 5 5 15-3 19Z";
const PETAL_ANGLES = [0, 72, 144, 216, 288] as const;

export function HanamiLoadingShell({ label }: { label: string }) {
  return (
    <div
      className="account hanami-loading-stage"
      role="status"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="hanami-loading-bar" aria-hidden="true">
        <span className="hanami-loading-beam" />
      </div>

      <div className="hanami-loading-center">
        <div className="hanami-loading-mark" aria-hidden="true">
          <svg className="hanami-enso-svg" viewBox="0 0 96 96" width="84" height="84" fill="none">
            <circle className="hanami-enso-track" cx="48" cy="48" r="39" strokeWidth="1.5" />
            <circle
              className="hanami-enso-arc"
              cx="48"
              cy="48"
              r="39"
              pathLength={1}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
          <svg className="hanami-blossom-svg" viewBox="0 0 44 44" width="32" height="32">
            {PETAL_ANGLES.map((deg, idx) => (
              <g key={deg} transform={deg === 0 ? undefined : `rotate(${deg} 22 22)`}>
                <path
                  className="hanami-load-petal"
                  d={PETAL_PATH}
                  style={{ ["--p" as string]: idx }}
                />
              </g>
            ))}
          </svg>
        </div>

        <p className="hanami-loading-caption">{label}</p>
      </div>
    </div>
  );
}
