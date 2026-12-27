"use client";
import { useI18n } from "@/i18n/client";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  Check,
  RotateCw,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Flashcard } from "@/components/ui/flashcard";
import { Editor } from "@/features/cards/editor";
import { Japanese } from "@/features/study/workspace";
import { formatUnitLessonTitle, posLabelVi, type WordSetCard } from "./model";

export function WordSetStudyDeck({
  title,
  subtitle,
  cards: initialCards,
  initialIndex = 0,
  onBack,
  onProgress,
}: {
  title: string;
  subtitle?: string;
  cards: WordSetCard[];
  initialIndex?: number;
  onBack: () => void;
  onProgress?: () => void;
}) {
  const tr = useI18n();
  const [cards, setCards] = useState(initialCards);
  const [index, setIndex] = useState(Math.min(Math.max(0, initialIndex), Math.max(0, initialCards.length - 1)));
  const [flipped, setFlipped] = useState(false);
  const [progressError, setProgressError] = useState("");
  const current = cards[index];

  const markSeen = useCallback(
    async (placementId: string) => {
      try {
        const res = await fetch("/api/v1/word-sets/progress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ placement_id: placementId }),
        });
        if (!res.ok) {
          setProgressError("Chưa lưu được tiến độ xem thẻ. Bạn vẫn có thể học tiếp.");
          return;
        }
        setProgressError("");
        setCards((prev) =>
          prev.map((c) =>
            c.placement_id === placementId ? { ...c, seen: true, seen_count: c.seen_count + 1 } : c,
          ),
        );
        onProgress?.();
      } catch {
        setProgressError("Mất kết nối khi lưu tiến độ xem thẻ.");
      }
    },
    [onProgress],
  );

  const handleFlip = useCallback(() => {
    if (!current) return;
    setFlipped((prev) => {
      const next = !prev;
      if (next) void markSeen(current.placement_id);
      return next;
    });
  }, [current, markSeen]);

  const goTo = useCallback(
    (nextIndex: number) => {
      if (nextIndex < 0 || nextIndex >= cards.length) return;
      setFlipped(false);
      setIndex(nextIndex);
      setProgressError("");
    },
    [cards.length],
  );

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.closest("input, textarea, select, button, a, audio, [role='dialog']") ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        handleFlip();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        goTo(index - 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goTo(index + 1);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleFlip, goTo, index]);

  if (!current) {
    return (
      <section className="surface grid gap-3 p-6">
        <p>{tr("Không có thẻ từ vựng nào trong mục này.")}</p>
        <div>
          <Button variant="outline" onClick={onBack}>
            <ArrowLeft size={16} /> {tr("Quay lại danh sách")}
          </Button>
        </div>
      </section>
    );
  }

  const seenCount = cards.filter((c) => c.seen).length;
  const savedCount = cards.filter((c) => Boolean(c.saved_note_id)).length;
  const unitLabel = formatUnitLessonTitle(
    current.unit_number,
    current.group_name,
    current.lesson_number,
    current.source_range,
  );
  const posLabel = Object.hasOwn(posLabelVi, current.part_of_speech)
    ? posLabelVi[current.part_of_speech]
    : current.part_of_speech;
  const sourceLabel = `${current.collection_name} · ${current.level} · ${unitLabel}`;

  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft size={16} /> {tr("Danh sách bộ")}
        </Button>
        <p className="text-sm text-muted tabular">
          {tr("Thẻ")} {index + 1}/{cards.length} {tr("· Đã xem")} {seenCount}/{cards.length} {tr("· Đã lưu")} {savedCount}
        </p>
      </div>

      <div>
        <h2 className="text-xl font-semibold">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>

      <Flashcard
        cardKey={current.placement_id}
        stacked={index + 1 < cards.length}
        flipped={flipped}
        canFlip
        onFlip={handleFlip}
        label={tr("Thẻ từ vựng số {0}: {1}", current.source_order, current.surface)}
        front={
          <>
            <div className="flash-meta tabular">
              <span>
                {unitLabel} · #{current.source_order}
              </span>
              {current.saved_note_id && (
                <span className="inline-flex items-center gap-1 text-success">
                  <BookmarkCheck size={14} /> {tr("Đã lưu")}
                </span>
              )}
            </div>
            <div className="flash-main">
              <p lang="ja" className="mb-6 text-4xl font-semibold tracking-tight sm:text-5xl">
                {current.surface}
              </p>
              <Button type="button" onClick={handleFlip}>
                <RotateCw size={16} /> {tr("Xem đáp án")}
              </Button>
            </div>
          </>
        }
        back={
          <div className="flash-scroll">
            <div className="card-answer grid gap-3 text-left">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted tabular">
                <span>
                  {posLabel} · {unitLabel} · #{current.source_order}
                </span>
                <span>{current.level}</span>
              </div>
              <div>
                <p className="text-3xl font-semibold" lang="ja">
                  {current.reading ? (
                    <Japanese surface={current.surface} reading={current.reading} />
                  ) : (
                    current.surface
                  )}
                </p>
                {current.reading && (
                  <p lang="ja" className="mt-1 text-base text-muted">
                    {current.reading}
                  </p>
                )}
              </div>
              <p className="text-xl font-semibold">{current.gloss_vi}</p>
              {(current.example_ja || current.example_vi) && (
                <div className="border-t border-line pt-3">
                  {current.example_ja && (
                    <p lang="ja" className="text-base leading-7">
                      {current.example_ja}
                    </p>
                  )}
                  {current.example_vi && (
                    <p className="mt-1 text-sm leading-6 text-muted">{current.example_vi}</p>
                  )}
                </div>
              )}
              {current.note_vi && (
                <p className="rounded-lg bg-soft px-3 py-2 text-sm leading-6 text-muted">
                  {current.note_vi}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-muted">
                {current.has_audio && current.audio_asset_id ? (
                  <div className="grid gap-1">
                    <span className="inline-flex items-center gap-1 font-medium text-ink">
                      <Volume2 size={14} /> {tr("Nghe phát âm")}
                    </span>
                    <audio
                      controls
                      preload="none"
                      aria-label={tr("Nghe phát âm {0}", current.surface)}
                      src={`/am-thanh/${current.audio_asset_id}`}
                    />
                  </div>
                ) : (
                  <span className="inline-flex items-center gap-1.5">
                    <VolumeX size={14} aria-hidden="true" /> {tr("Chưa có âm thanh")}
                  </span>
                )}
                <span>{tr("Nguồn:")} {current.source}</span>
              </div>
            </div>
          </div>
        }
      />

      {progressError && (
        <p role="alert" className="text-sm text-accent">
          {progressError}
        </p>
      )}

      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:justify-between">
        <div className="contents sm:flex sm:gap-2">
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={index === 0}
            onClick={() => goTo(index - 1)}
          >
            <ArrowLeft size={16} /> {tr("Trước")}
          </Button>
          <Button
            type="button"
            variant="soft"
            className="min-h-11"
            onClick={handleFlip}
          >
            <RotateCw size={16} /> {flipped ? tr("Úp thẻ") : tr("Lật thẻ")}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={index >= cards.length - 1}
            onClick={() => goTo(index + 1)}
          >
            {tr("Sau")} <ArrowRight size={16} />
          </Button>
        </div>
        <div className="flex items-center justify-end gap-2">
          <Editor
            className="min-h-11"
            source={{
              word: {
                sense_id: current.sense_id,
                surface: current.surface,
                reading: current.reading || current.surface,
                gloss_vi: current.gloss_vi,
                part_of_speech: current.part_of_speech,
                example_ja: current.example_ja,
                example_vi: current.example_vi,
              },
              contentItemId: current.item_id,
              placementId: current.placement_id,
              sourceLabel,
              onSaved: ({ id, directions }) => {
                setCards((prev) =>
                  prev.map((c) =>
                    c.item_id === current.item_id
                      ? {
                          ...c,
                          saved_note_id: id,
                          saved_directions: [...new Set([...c.saved_directions, ...directions])],
                        }
                      : c,
                  ),
                );
                onProgress?.();
              },
            }}
          />
        </div>
      </div>

      <p className="text-xs text-muted">
        {tr("Nhấn phím cách hoặc Enter để lật thẻ. Dùng phím mũi tên trái và phải để chuyển thẻ.")}
      </p>

      <section className="surface grid gap-2 p-4 sm:p-5" aria-label={tr("Thứ tự từ trong bài")}>
        <h3 className="text-sm font-semibold">{tr("Thứ tự từ gốc (")}{cards.length})</h3>
        <ol className="divide-y divide-line">
          {cards.map((c, idx) => (
            <li key={c.placement_id}>
              <button
                type="button"
                className="flex min-h-11 w-full items-center justify-between gap-3 px-2 py-2 text-left text-sm transition-colors hover:bg-soft"
                aria-current={idx === index ? "true" : undefined}
                onClick={() => goTo(idx)}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="w-8 shrink-0 text-xs text-muted tabular">#{c.source_order}</span>
                  <span lang="ja" className={idx === index ? "font-semibold text-accent" : "font-medium"}>
                    {c.surface}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2 text-xs text-muted">
                  {c.seen && (
                    <span className="inline-flex items-center gap-1 text-success">
                      <Check size={13} aria-hidden="true" /> {tr("Đã xem")}
                    </span>
                  )}
                  {c.saved_note_id && (
                    <span className="inline-flex items-center gap-1 text-ink-blue">
                      <BookmarkCheck size={13} aria-hidden="true" /> {tr("Đã lưu")}
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
