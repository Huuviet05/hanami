"use client";
import { useI18n } from "@/i18n/client";
import { useEffect, useEffectEvent, useState } from "react";
import { Timer } from "lucide-react";
import type { Queue } from "./model";

// Mount only for an empty queue. A wake-up never replaces a card mid-answer.
export function Waiting({ batch, resume, paused }: {
  batch: Queue; resume: () => void; paused: boolean;
}) {
  const tr = useI18n();
  const [remaining, setRemaining] = useState<number>();
  const onReady = useEffectEvent(resume);
  const blocked = useEffectEvent(() => paused);
  useEffect(() => {
    const at = batch.next ? Date.parse(batch.next) : Infinity;
    const reset = batch.tomorrow ? Date.parse(batch.tomorrow) : Infinity;
    const target = Math.min(at, reset);
    if (!Number.isFinite(target)) return;
    const start = Date.now();
    const duration = target - (batch.server_now ? Date.parse(batch.server_now) : start);
    let timer: ReturnType<typeof setTimeout>;
    let fired = false;
    const tick = () => {
      clearTimeout(timer);
      if (fired) return;
      const ms = duration - (Date.now() - start);
      if (ms <= 0 && !blocked() && !document.hidden && navigator.onLine) {
        fired = true;
        onReady();
        return;
      }
      if (target === at && ms <= 3600000) setRemaining(Math.max(0, Math.ceil(ms / 1000)));
      timer = setTimeout(tick, Math.max(ms <= 0 ? 2000 : 50, Math.min(ms, ms > 3600000 ? 60000 : 1000)));
    };
    timer = setTimeout(tick, 0);
    window.addEventListener("online", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("online", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [batch]);
  if (remaining === undefined) return null;
  return (
    <p role="timer" className="mt-3 flex items-center gap-2 text-sm font-semibold text-accent tabular-nums">
      <Timer size={18} />{remaining ? (tr("Tự mở thẻ sau") + " ") + Math.floor(remaining / 60) + ":" +
        String(remaining % 60).padStart(2, "0") : tr("Chờ cập nhật hàng đợi…")}
    </p>
  );
}
