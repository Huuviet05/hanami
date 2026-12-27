"use client";
import { useI18n } from "@/i18n/client";
import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { activity, learningDate } from "./data";

export function Activity() {
  const tr = useI18n();
  const [period, setPeriod] = useState(0);
  const [selected, setSelected] = useState<number>();
  const selectRef = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    const initial = Number(selectRef.current?.value);
    if (!Number.isNaN(initial) && initial >= 0 && initial < activity.length && initial !== 0) {
      setPeriod(initial);
    }
  }, []);

  const { values } = activity[period];
  const today = learningDate();
  return (
    <section className="surface activity">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2>{tr("Hoạt động")}</h2>
        <label className="relative -my-2 flex min-h-11 items-center">
          <select
            ref={selectRef}
            className="appearance-none rounded-lg border border-line bg-panel px-3 py-2 pr-7 text-xs text-muted"
            aria-label={tr("Khoảng thời gian")}
            defaultValue={0}
            onChange={(event) => {
              setPeriod(Number(event.target.value));
              setSelected(undefined);
            }}
          >
            {activity.map(({ label }, i) => (
              <option key={label} value={i}>
                {tr(label)}
              </option>
            ))}
          </select>
          <ChevronDown size={14} className="pointer-events-none absolute right-2 text-muted" />
        </label>
      </div>
      <p className="mt-4 mb-5 text-sm text-muted" aria-live="polite">
        <b className="mr-1 text-2xl tracking-tight text-foreground">
          {selected == null ? values.reduce((sum, n) => sum + n, 0) : values[selected]}
        </b>
        {tr("phút")}{" "}
        {selected == null
          ? tr("học")
          : tr("ngày {0}", new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6 + selected - period * 7).toLocaleDateString(tr.locale))}
      </p>
      <div className="plot">
        {[40, 30, 20, 10, 0].map((n) => (
          <div key={n} className="tick" style={{ bottom: (n / 40) * 100 + "%" }}>
            <span>{n}</span>
          </div>
        ))}
        {values.map((n, i) => {
          const day = (today.getDay() + 1 + i) % 7;
          const name = tr.locale === "vi" ? (day ? "T" + (day + 1) : "CN")
            : new Date(2024, 0, 7 + day).toLocaleDateString(tr.locale, { weekday: "short" });
          return (
            <button
              key={i}
              className="bar"
              aria-pressed={i === selected}
              aria-label={name + ", " + n + (" " + tr("phút"))}
              title={n + (" " + tr("phút"))}
              onClick={() => setSelected(i === selected ? undefined : i)}
              data-current={i === (selected ?? (period === 0 ? 6 : -1))}
            >
              <span style={{ transform: `scaleY(${n / 40})` }} />
              <small>{name}</small>
            </button>
          );
        })}
      </div>
    </section>
  );
}
