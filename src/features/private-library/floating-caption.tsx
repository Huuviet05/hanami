"use client";

import { useI18n } from "@/i18n/client";
import { PictureInPicture2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { time, type Cue } from "./captions";
import { Japanese } from "./reading";
import type { Reading } from "./transcript";

type PipWindow = Window & {
  documentPictureInPicture?: { requestWindow: (args: { width: number; height: number }) => Promise<Window> };
};

export function FloatingCaption({
  cue,
  reading,
  showVi,
  controls,
  position,
}: {
  cue?: Cue;
  reading?: Reading[];
  showVi: boolean;
  controls: ReactNode;
  position: number;
}) {
  const tr = useI18n();
  const [floating, setFloating] = useState<Window | null>(null);
  const [error, setError] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(
    () => () => {
      floating?.close();
    },
    [floating],
  );
  async function open() {
    if (floating) {
      floating.close();
      return;
    }
    const api = (window as PipWindow).documentPictureInPicture;
    if (!api) {
      setError("Trình duyệt này chưa hỗ trợ cửa sổ nổi. Hãy đặt hai cửa sổ cạnh nhau.");
      return;
    }
    try {
      const win = await api.requestWindow({ width: 456, height: 270 });
      if (!trigger.current) {
        win.close();
        return;
      }
      win.document.documentElement.lang = tr.locale;
      win.document.title = tr("Phụ đề · Hanami");
      const theme = () => {
        win.document.documentElement.className = document.documentElement.className;
        win.document.documentElement.dataset.theme = document.documentElement.dataset.theme ?? "";
      };
      theme();
      const observer = new MutationObserver(theme);
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
      document.querySelectorAll('link[rel="stylesheet"],style').forEach((sheet) => {
        win.document.head.appendChild(sheet.cloneNode(true));
      });
      win.addEventListener(
        "pagehide",
        () => {
          observer.disconnect();
          setFloating(null);
        },
        { once: true },
      );
      setError("");
      setFloating(win);
    } catch {
      setError("Không mở được phụ đề nổi. Hãy thử đặt hai cửa sổ cạnh nhau.");
    }
  }
  return (
    <>
      <Button ref={trigger} variant="outline" aria-pressed={!!floating} size="small" onClick={() => void open()}>
        <PictureInPicture2 />
        {floating ? tr("Đóng phụ đề nổi") : tr("Phụ đề nổi")}
      </Button>
      {error && (
        <p role="status" className="text-sm text-muted">
          {tr(error)}
        </p>
      )}
      {floating &&
        createPortal(
          <div className="account grid min-h-dvh content-between gap-2 p-4">
            <span className="text-sm font-semibold tabular-nums text-accent">
              Hanami · {time(position).slice(3, 8)}
            </span>
            <div>
              {cue ? (
                <p className="break-words text-xl leading-loose" lang="ja">
                  <Japanese cue={cue} parts={reading} />
                </p>
              ) : (
                <p>{tr("Đang chờ câu tiếp theo…")}</p>
              )}
              {showVi && cue?.vi && <p className="mt-1 break-words text-sm leading-6 text-muted">{cue.vi}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">{controls}</div>
          </div>,
          floating.document.body,
        )}
    </>
  );
}
