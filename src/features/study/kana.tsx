"use client";
import { useI18n } from "@/i18n/client";
import { useId, useState } from "react";
import { LayoutGroup, motion } from "motion/react";
import { usePointerMotion } from "@/components/ui/motion-provider";
import { spring } from "@/lib/motion";
import { Button } from "@/components/ui/button";
import { Speech } from "@/features/lesson/speech";
import { KanaPractice } from "@/features/quiz/kana-practice";
import { Japanese, useReading } from "./workspace";
import { kana } from "./kana-data";
import { normalize } from "./text";
import type { Word } from "./model";
export function Kana({ words, initialTab = "chart" }: { words: Word[]; initialTab?: "chart" | "practice" }) {
  const tr = useI18n();
  const [tab, setTab] = useState<"chart" | "practice">(initialTab);
  const [script, setScript] = useState<"h" | "k">("h");
  const [active, setActive] = useState(kana[0]!);
  const groupId = useId();
  const pointer = usePointerMotion();
  const { romaji } = useReading();
  const example =
    words.find((w) => normalize(w.reading).startsWith(active.h)) ??
    words.find((w) => normalize(w.reading).includes(active.h));
  const letter = active[script];
  return (
    <div className="grid gap-5">
      <div className="mode-tabs" role="group" aria-label={tr("Chế độ bảng chữ")}>
        <button type="button" aria-pressed={tab === "chart"} onClick={() => setTab("chart")}>
          {tr("Bảng chữ tương tác")}
        </button>
        <button type="button" aria-pressed={tab === "practice"} onClick={() => setTab("practice")}>
          {tr("Luyện nhận mặt chữ")}
        </button>
      </div>
      {tab === "practice" ? (
        <KanaPractice />
      ) : (
        <div className="kana-layout">
      <div className="surface kana-info">
        <div className="mb-4 grid grid-cols-2 gap-2">
          {(["h", "k"] as const).map((k) => (
            <Button
              key={k}
              variant={script === k ? "soft" : "ghost"}
              size="small"
              aria-pressed={script === k}
              onClick={() => setScript(k)}
            >
              {k === "h" ? "Hiragana" : "Katakana"}
            </Button>
          ))}
        </div>
        <div className="flex items-center justify-between gap-3">
          <div aria-live="polite" className="flex items-center gap-4">
            <b key={letter} lang="ja" className="kana-hero">
              {letter}
            </b>
            <strong className="text-2xl text-muted">{active.roman}</strong>
          </div>
          <Speech key={letter} text={letter} label={letter} />
        </div>
        {example ? (
          <div key={letter} className="kana-example mt-3 border-t pt-3">
            <Japanese surface={example.surface} reading={example.reading} /> · {example.gloss_vi}
            <p lang="ja">{example.example_ja}</p>
            <p className="text-sm text-muted">{example.example_vi}</p>
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted">{tr("Chưa có ví dụ đã duyệt cho âm này.")}</p>
        )}
      </div>
      <LayoutGroup id={groupId}>
      <div className="kana-grid">
        {kana.map((item, i) =>
          item ? (
            <button
              key={item.h}
              aria-label={item[script]}
              aria-pressed={active === item}
              onClick={() => setActive(item)}
            >
              {active === item && (
                <motion.span
                  layoutId="kana-mark"
                  className="kana-mark"
                  transition={pointer ? spring.snap : { duration: 0 }}
                  aria-hidden="true"
                />
              )}
              <span lang="ja">{item[script]}</span>
              {romaji && <small>{item.roman}</small>}
            </button>
          ) : (
            <div key={i} />
          ),
        )}
      </div>
      </LayoutGroup>
      </div>
      )}
    </div>
  );
}
