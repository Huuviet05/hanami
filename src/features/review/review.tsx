"use client";

import { useI18n } from "@/i18n/client";
import Link from "next/link";
import { useRef, useState, useEffect } from "react";
import { ArrowRight, CheckCircle2, Layers, RotateCw } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Flashcard } from "@/components/ui/flashcard";
import { useSession } from "@/features/progress/store";
import { lessonPath, stepLinks, type Card } from "@/features/lesson/model";
import { revealCard } from "@/features/lesson/actions";

const ratings = ["Quên", "Khó", "Nhớ", "Dễ"];
type Front = Pick<Card, "id" | "word">;

export function Review({ cards, savedId }: { cards: Front[]; savedId: string }) {
  const tr = useI18n();
  const { data, update, ready, due } = useSession();
  const [back, setBack] = useState<Card>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const rated = useRef<string | null>(null);
  const current = cards.find((c) => (c.id !== savedId || data.saved) && !data.ratings[c.id]);
  const visible = current && current.id === back?.id;
  const total = cards.length - Number(!data.saved);

  function rate(value: number) {
    if (!visible || rated.current === current.id) return;
    rated.current = current.id;
    update({ ratings: { ...data.ratings, [current.id]: value } });
    setBack(undefined);
  }
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        !visible ||
        e.repeat ||
        e.isComposing ||
        e.keyCode === 229 ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        !/^[1-4]$/.test(e.key) ||
        document.querySelector('[role="dialog"]') ||
        (e.target instanceof HTMLElement && e.target.closest("input,textarea,select,[contenteditable]"))
      )
        return;
      e.preventDefault();
      rate(Number(e.key));
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  });
  async function flip(id: string) {
    setBusy(true);
    setError(false);
    try {
      const answer = await revealCard(id);
      if (answer) setBack(answer);
      else setError(true);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  if (!ready) return <p role="status">{tr("Đang tải thẻ…")}</p>;
  return (
    <div className="review mx-auto max-w-2xl">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-3xl font-bold">{tr("Ôn thẻ")}</h1>
        <span className="tabular text-sm text-muted" role="status">
          {total - due}/{total} {tr("thẻ đã ôn")}
        </span>
      </div>
      <section className="review-sheet text-center">
        {current ? (
          <>
            <div className="review-top">
              <span>
                <Layers size={18} />
                {tr("Từ vựng")}
              </span>
              <div aria-hidden="true" className="deck-progress">
                {cards.slice(0, total).map((c, i) => (
                  <i key={c.id} data-done={i < total - due} />
                ))}
              </div>
            </div>
            <Flashcard
              cardKey={current.id}
              flipped={!!visible}
              stacked={due > 1}
              canFlip={!busy && !visible}
              onFlip={() => void flip(current.id)}
              front={<div className="flash-main"><p lang="ja" className="review-word">{current.word}</p></div>}
              back={
                visible && (
                  <div className="flash-scroll" tabIndex={0}>
                    <div className="card-answer review-answer">
                      <p className="flash-prompt-mini" lang="ja">
                        {current.word}
                      </p>
                      <p lang="ja" className="text-2xl text-accent">
                        {back.reading}
                      </p>
                      <p className="text-xl">{back.meaning}</p>
                    </div>
                  </div>
                )
              }
            />
            <div className="my-4 grid min-h-12 place-items-center">
              {visible ? (
                <p>{tr("Bạn nhớ từ này đến đâu?")}</p>
              ) : (
                <Button variant="ink" onClick={() => flip(current.id)} disabled={busy}>
                  <RotateCw />
                  {busy ? tr("Đang mở…") : tr("Xem đáp án")}
                </Button>
              )}
            </div>
            <div className="ratings grid grid-cols-4 gap-2">
              {ratings.map((label, n) => (
                <Button
                  key={label}
                  variant="outline"
                  disabled={!visible}
                  aria-keyshortcuts={String(n + 1)}
                  className="flex-col px-0 sm:flex-row"
                  onClick={() => rate(n + 1)}
                >
                  {tr(label)}
                  <kbd className="text-xs text-muted">{n + 1}</kbd>
                </Button>
              ))}
            </div>
            {error && (
              <p role="alert" className="mt-3 text-accent">
                {tr("Không tải được thẻ. Hãy thử mở lại.")}
              </p>
            )}
          </>
        ) : (
          <div className="grid justify-items-center gap-5 py-10">
            <CheckCircle2 size={44} className="text-success" />
            <h2>{tr("Đã ôn hết")} {total} {tr("thẻ hôm nay")}</h2>
            {data.attempts.at(-1)?.missed.length ? (
              <Link href={stepLinks[3]} className={buttonVariants()}>
                {tr("Xem lại lỗi")}
                <ArrowRight />
              </Link>
            ) : (
              <Link href={lessonPath} className={buttonVariants()}>
                {tr("Tiếp tục học")}
                <ArrowRight />
              </Link>
            )}
          </div>
        )}
      </section>
      <p className="mt-7 text-center text-sm leading-6 text-muted">
        {tr("Kết quả lưu trên thiết bị này. Bộ thẻ mẫu chưa có lịch ôn tự động.")}
      </p>
    </div>
  );
}
