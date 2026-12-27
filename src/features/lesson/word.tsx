"use client";

import { useI18n } from "@/i18n/client";
import { useState } from "react";
import { Bookmark, BookmarkCheck, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePointerMotion } from "@/components/ui/motion-provider";
import { useSession } from "@/features/progress/store";
import { Speech } from "./speech";
import type { Lesson } from "./model";

export function WordDetail({ word }: { word: Lesson["word"] }) {
  const tr = useI18n();
  const { data, update } = useSession();
  const pointer = usePointerMotion();
  const [ripple, setRipple] = useState(0);
  return (
    <div className="word-detail" data-large={data.large}>
      <div className="word-heading">
        <div className="flex items-center gap-4">
          <span
            className="kanji ripple-host"
            lang="ja"
            onPointerDown={() => {
              if (pointer) setRipple((n) => n + 1);
            }}
          >
            {word.word}
            {ripple > 0 && (
              <span key={ripple} aria-hidden="true">
                <span className="ripple" />
                <span className="ripple second" />
              </span>
            )}
          </span>
          <div>
            <p lang="ja" className="text-xl">
              {word.reading}
            </p>
            <b>{word.meaning}</b>
          </div>
        </div>
        <Speech text={word.reading} label={tr("cách đọc")} />
      </div>
      <div className="example">
        <div className="text-sm font-medium text-muted">{tr("Ví dụ")}</div>
        <p lang="ja" className="mt-1 text-xl">
          {word.example}
        </p>
        <p className="mt-1 text-sm">{word.translation}</p>
      </div>
      <Button
        variant={data.saved ? "soft" : "outline"}
        className="w-full disabled:opacity-100"
        disabled={data.saved}
        onClick={() => update({ saved: true })}
      >
        {data.saved ? (
          <>
            <BookmarkCheck key="saved" className="check-pop" />
            {tr("Đã lưu vào bộ thẻ")}
          </>
        ) : (
          <>
            <Bookmark key="plain" />
            {tr("Lưu vào bộ thẻ")}
          </>
        )}
      </Button>
    </div>
  );
}

export function WordPreview({ word, onOpen }: { word: Lesson["word"]; onOpen: () => void }) {
  const tr = useI18n();
  return (
    <div>
      <button className="flex w-full items-center gap-4 py-4 text-left hover:text-accent" onClick={onOpen}>
        <span className="kanji" lang="ja">
          {word.word}
        </span>
        <span className="flex-1 text-sm font-medium">{tr("Xem nghĩa")}</span>
        <ChevronRight size={20} />
      </button>
      <p className="text-sm leading-6 text-muted">
        {tr("Chạm vào từ gạch chân trong câu để xem cách đọc và ví dụ.")}
      </p>
    </div>
  );
}
