"use client";
import { useI18n } from "@/i18n/client";
import { useRef, useState } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Flashcard } from "@/components/ui/flashcard";
import { FujiBackdrop } from "@/components/ui/fuji-backdrop";
import { Japanese } from "@/features/study/workspace";
import { Cue, cueName } from "./cue";
import { ratings, type Answer } from "./model";
import type { Front } from "./plan";
import { revealPractice } from "./actions";

export function Practice({ cards }: { cards: Front[] }) {
  const tr = useI18n();
  const [results, setResults] = useState<number[]>([]);
  const [back, setBack] = useState<Answer | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const lock = useRef(false);
  const current = cards[results.length];
  async function flip() {
    if (back || lock.current) return;
    lock.current = true;
    setBusy(true);
    const data = await revealPractice(current.id, current.version).catch(() => null);
    setFailed(!data);
    setBack(data);
    setBusy(false);
    lock.current = false;
  }
  return (
    <div className="mx-auto max-w-3xl">
      <h1>{tr("Luyện tự do")}</h1>
      <p className="my-4 text-sm text-muted">{tr("Luyện tự do không ảnh hưởng lịch ôn và giới hạn thẻ mới hôm nay.")}</p>
      {current ? <>
        <Flashcard cardKey={current.id} stacked={results.length + 1 < cards.length} flipped={!!back}
          canFlip={!busy} onFlip={() => void flip()} front={<>
            <div className="flash-meta">{tr(cueName(current.kind, current.direction))} · {results.length + 1}/{cards.length}</div>
            <div className="flash-main">
              <div className="mb-4 max-h-44 overflow-auto"><Cue card={current} /></div>
              <Button disabled={busy} onClick={flip}>{tr("Xem đáp án")}</Button>
            </div>
          </>} back={back && <div className="flash-scroll">
            <div className="card-answer">
              <p className="mb-3 text-3xl" lang="ja">{current.kind && current.kind !== "basic" ? back.surface : <Japanese surface={back.surface} reading={back.reading} />}</p>
              <p className="text-xl">{back.gloss}</p>
              {back.examples.map((ex, i) => <div key={i} className="mt-3"><p lang="ja">{ex.ja}</p><p>{ex.vi}</p></div>)}
            </div>
          </div>} />
        {failed && <p role="alert">{tr("Chưa mở được thẻ. Thử lại hoặc chọn lại bộ thẻ.")}</p>}
        <div className="grade-strip">
          {ratings.map((label, i) => <Button key={label} variant="outline" className={"grade grade-" + i}
            disabled={!back || busy} onClick={() => {
              if (!back) return;
              setBack(null);
              setResults([...results, i]);
            }}>{tr(label)}</Button>)}
        </div>
      </> : <section className="goal-view">
        <FujiBackdrop className="fuji-goal-view" />
        <h2>{cards.length ? (tr("Đã luyện") + " ") + results.length + (" " + tr("thẻ")) : tr("Chưa có thẻ phù hợp")}</h2>
        {cards.length > 0 && <div className="my-4 flex flex-wrap gap-4">
          {ratings.map((label, i) => <span key={label}>{tr(label)} · {results.filter((r) => r === i).length}</span>)}
        </div>}
      </section>}
      <Link className={buttonVariants({ variant: "outline", className: "mt-5" })} href="/bo-the">{tr("Về bộ thẻ")}</Link>
    </div>
  );
}
