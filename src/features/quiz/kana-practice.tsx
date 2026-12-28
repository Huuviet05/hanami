"use client";

import { localizedError } from "@/i18n/service-errors";
import { useI18n } from "@/i18n/client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { kanaRows, type KanaDirection, type KanaScript } from "./kana-generator";

const counts = [5, 10, 20] as const;

export function KanaPractice() {
  const tr = useI18n();
  const router = useRouter();
  const [script, setScript] = useState<KanaScript>("hiragana");
  const [direction, setDirection] = useState<KanaDirection>("char_to_sound");
  const [rows, setRows] = useState<string[]>(["a", "ka"]);
  const [count, setCount] = useState<5 | 10 | 20>(5);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [insufficient, setInsufficient] = useState<{ available: number; requested: number } | null>(null);

  const selectedChars = kanaRows
    .filter((r) => rows.includes(r.id))
    .flatMap((r) => r.chars);
  const uniqueSounds = new Set(
    selectedChars.map((c) => (direction === "char_to_sound" ? c.roman : script === "hiragana" ? c.h : c.k)),
  ).size;

  function toggleRow(id: string) {
    setInsufficient(null);
    setError("");
    setRows((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function start(allowFewer = false) {
    if (busy) return;
    if (rows.length === 0) {
      setError("Chọn ít nhất một hàng chữ.");
      return;
    }
    setBusy(true);
    setError("");
    setInsufficient(null);
    try {
      const res = await fetch("/api/v1/attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "kana",
          script,
          direction,
          rows,
          count,
          allow_fewer: allowFewer,
          request_id: crypto.randomUUID(),
        }),
      });
      const body = (await res.json().catch(() => null)) as
        | { attempt_id?: string; code?: string; available?: number; requested?: number; message_vi?: string }
        | null;
      if (res.status === 409 && body?.code === "INSUFFICIENT_QUESTIONS") {
        setInsufficient({ available: body.available ?? uniqueSounds, requested: body.requested ?? count });
        return;
      }
      if (!res.ok || !body?.attempt_id) {
        setError(body?.message_vi ?? "Chưa tạo được lượt luyện chữ. Hãy thử lại.");
        return;
      }
      router.push("/luyen-tap/" + body.attempt_id);
    } catch {
      setError("Mất kết nối. Hãy thử lại.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="surface grid gap-6 p-5 sm:p-7">
      <div>
        <h2>{tr("Luyện nhận mặt chữ")}</h2>
        <p className="mt-1 text-sm text-muted">
          {tr("Chọn bảng chữ và các hàng bạn muốn ôn.")}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <p className="mb-2 text-sm font-semibold">{tr("Bảng chữ")}</p>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["hiragana", "Hiragana"],
                ["katakana", "Katakana"],
              ] as const
            ).map(([id, label]) => (
              <Button
                key={id}
                type="button"
                variant={script === id ? "soft" : "outline"}
                aria-pressed={script === id}
                onClick={() => {
                  setScript(id);
                  setInsufficient(null);
                }}
              >
                {tr(label)}
              </Button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 text-sm font-semibold">{tr("Chiều luyện")}</p>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["char_to_sound", "Chữ → Âm"],
                ["sound_to_char", "Âm → Chữ"],
              ] as const
            ).map(([id, label]) => (
              <Button
                key={id}
                type="button"
                variant={direction === id ? "soft" : "outline"}
                aria-pressed={direction === id}
                onClick={() => {
                  setDirection(id);
                  setInsufficient(null);
                }}
              >
                {tr(label)}
              </Button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 text-sm font-semibold">{tr("Số câu")}</p>
          <div className="grid grid-cols-3 gap-2">
            {counts.map((n) => (
              <Button
                key={n}
                type="button"
                variant={count === n ? "soft" : "outline"}
                aria-pressed={count === n}
                onClick={() => {
                  setCount(n);
                  setInsufficient(null);
                }}
              >
                {n}
              </Button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold">{tr("Chọn hàng chữ ({0} hàng · {1} chữ khác nhau)", rows.length, uniqueSounds)}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="ghost"
              size="small"
              onClick={() => setRows(kanaRows.filter((r) => r.group === "basic").map((r) => r.id))}
            >
              {tr("Cơ bản")}
            </Button>
            <Button type="button" variant="ghost" size="small" onClick={() => setRows(kanaRows.map((r) => r.id))}>
              {tr("Tất cả")}
            </Button>
            <Button type="button" variant="ghost" size="small" onClick={() => setRows([])}>
              {tr("Bỏ chọn")}
            </Button>
          </div>
        </div>
        <div className="kana-row-grid">
          {kanaRows.map((row) => {
            const active = rows.includes(row.id);
            const sample = row.chars.map((c) => (script === "hiragana" ? c.h : c.k)).join(" ");
            return (
              <button
                key={row.id}
                type="button"
                className="kana-row-chip"
                aria-pressed={active}
                onClick={() => toggleRow(row.id)}
              >
                <span className="flex w-full items-center justify-between gap-1">
                  {row.id === "n" ? tr("Chữ {0}", sample[0]) : tr("Hàng {0}", sample[0])}
                  {active && <Check size={15} />}
                </span>
                <small lang="ja">{sample}</small>
              </button>
            );
          })}
        </div>
      </div>

      {uniqueSounds < 4 && (
        <p role="alert" className="flex items-start gap-2 rounded-xl bg-tint p-3.5 text-sm text-accent">
          <AlertCircle size={18} className="mt-0.5" />
          <span>
            {tr("Cần tối thiểu 4 chữ có âm đọc khác nhau để tạo 4 phương án không trùng. Hiện có {0} — hãy chọn thêm hàng chữ.", uniqueSounds)}
          </span>
        </p>
      )}

      {insufficient && (
        <div role="alert" className="grid gap-3 rounded-xl bg-tint p-4 text-sm">
          <p className="text-accent">
            {tr("Chỉ có {0} câu khác nhau trong phạm vi đã chọn (bạn chọn {1} câu).", insufficient.available, insufficient.requested)}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={busy} onClick={() => void start(true)}>
              {tr("Làm {0} câu", insufficient.available)}
            </Button>
            <Button type="button" variant="outline" onClick={() => setInsufficient(null)}>
              {tr("Chọn thêm hàng")}
            </Button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm font-medium text-accent">
          {localizedError(tr, error)}
        </p>
      )}

      <div className="flex justify-end border-t pt-4">
        <Button type="button" disabled={busy || uniqueSounds < 4} onClick={() => void start(false)}>
          <Play />
          {busy ? tr("Đang tạo…") : tr("Bắt đầu luyện chữ")}
        </Button>
      </div>
    </section>
  );
}
