import { useI18n } from "@/i18n/client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { validRange, type Range, type Settings } from "./timeline";

export function Controls({ at, duration, settings, change, selectRange, offset, sync }: {
  at: number; duration: number; settings: Settings; change: (s: Settings) => void;
  selectRange: (range: Range | null) => void; offset: number; sync: (n: number) => void;
}) {
  const tr = useI18n();
  const [a, setA] = useState("0");
  const [b, setB] = useState("");
  const end = Math.floor(duration * 100) / 100;
  const candidate = { a: Number(a), b: Number(b) };
  const valid = a !== "" && b !== "" && validRange(candidate, duration);
  return <details className="mt-4 border-t">
    <summary className="cursor-pointer py-4 text-sm font-semibold">{tr("Lặp A–B và đồng bộ lời thoại")}</summary>
    <div className="grid grid-cols-2 gap-3">
      {(["A", "B"] as const).map(marker => {
        const first = marker === "A", set = first ? setA : setB;
        return <div key={marker}>
          <label>{tr("Mốc")} {marker} {tr("(giây)")}
            <input type="number" step="0.01" min={0} max={end} value={first ? a : b}
              placeholder={first ? "0" : String(end)} onChange={e => set(e.target.value)} />
          </label>
          <Button size="small" variant="ghost" onClick={() => set(String(Math.min(end, Number(at.toFixed(2)))))}>
            {tr("Đặt")} {marker} {tr("tại đây")}
          </Button>
        </div>;
      })}
    </div>
    {b && !valid && <p className="my-2 text-sm text-accent" role="alert">{tr("Cần 0 ≤ A < B trong thời lượng bài.")}</p>}
    <div className="mb-4 flex flex-wrap gap-2">
      <Button variant="soft" disabled={!valid} onClick={() => selectRange(candidate)}>{tr("Chọn đoạn A–B")}</Button>
    </div>
    <div className="grid grid-cols-2 gap-3">
      <label>{tr("Nghỉ giữa lượt")}
        <select value={settings.gap} onChange={e => change({ ...settings, gap: Number(e.target.value) })}>
          {[0, 1, 2, 3, 5, 10].map(n => <option key={n} value={n}>{n} {tr("giây")}</option>)}
        </select>
      </label>
      <label>{tr("Trễ phụ đề (giây)")}
        <select value={offset} onChange={e => sync(Number(e.target.value))}>
          {[-2,-1,-0.5,-0.25,-0.1,0,0.1,0.25,0.5,1,2].map(n => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
    </div>
  </details>;
}
