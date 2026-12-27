"use client";
import { useI18n } from "@/i18n/client";
import { useState } from "react";
import { Search } from "lucide-react";
import { usePointerMotion } from "@/components/ui/motion-provider";
import { Japanese } from "./workspace";
import { search } from "./text";
import type { Library } from "./model";
import { Editor, type Source } from "@/features/cards/editor";
import { VoiceCreditFooter } from "@/features/lesson/voice-credit";
import { ReportContentButton } from "@/features/reports/report-dialog";

const parts: Record<string, string> = {
  noun: "Danh từ",
  verb: "Động từ",
  adjective: "Tính từ",
  adverb: "Trạng từ",
  particle: "Trợ từ",
  expression: "Cụm từ",
};
export function Definition({
  word,
  line,
  code,
  attempt,
  lessonId,
  lessonRevisionId,
  contentVersion,
}: Source & { lessonId?: string | null; lessonRevisionId?: string | null; contentVersion?: number }) {
  const tr = useI18n();
  const audio = line?.audio_asset_id;
  const pointer = usePointerMotion();
  const [ripple, setRipple] = useState(pointer ? 1 : 0);
  return (
    <div className="definition">
      <p className="mb-3 text-sm font-semibold text-accent">
        {Object.hasOwn(parts, word.part_of_speech) ? parts[word.part_of_speech] : word.part_of_speech}
      </p>
      <h2 className="ripple-host mb-1" onPointerDown={() => setRipple((n) => n + 1)}>
        <span lang="ja">{word.surface}</span>
        {ripple > 0 && (
          <span key={ripple} aria-hidden="true">
            <span className="ripple" />
            <span className="ripple second" />
          </span>
        )}
      </h2>
      <p lang="ja" className="text-muted">
        {word.reading}
      </p>
      <p className="my-4 text-xl font-semibold">{word.gloss_vi}</p>
      <div className="border-t pt-4">
        <p lang="ja">{word.example_ja}</p>
        <p className="mt-1 text-muted">{word.example_vi}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Editor source={{ word, line, code, attempt }} />
        <ReportContentButton
          contentType="vocabulary"
          contentId={word.sense_id}
          lessonId={lessonId ?? code ?? null}
          lessonRevisionId={lessonRevisionId ?? null}
          contentVersion={contentVersion ?? 1}
          defaultReason="wrong_meaning"
          className="mt-4"
        />
      </div>
      {audio && (
        <div className="mt-4">
          <p className="mb-2 text-sm text-muted">{tr("Nghe câu chứa từ")}</p>
          <audio controls preload="none" aria-label={tr("Nghe câu chứa từ")} src={"/am-thanh/" + audio} />
        </div>
      )}
    </div>
  );
}
export function Dictionary({ books }: { books: Library }) {
  const tr = useI18n();
  const words = books.flatMap((b) =>
    b.words.map((w) => ({
      ...w,
      key: b.code + ":" + w.sense_id,
      source: b.title,
      code: b.code,
      line: b.lines.find((l) => l.terms.some((t) => t.sense_id === w.sense_id)),
    })),
  );
  const [q, setQ] = useState("");
  const results = search(words, q);
  const [key, setKey] = useState("");
  const selected = results.find((w) => w.key === key) ?? results[0];
  return (
    <>
      <label className="relative">
        <span className="sr-only">{tr("Tìm từ")}</span>
        <Search className="absolute top-4 left-3 text-muted" size={20} />
        <input
          type="search"
          className="!pl-11"
          placeholder={tr("Nhập kanji, kana hoặc nghĩa tiếng Việt")}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setKey("");
          }}
        />
      </label>
      <p role="status" className="my-4 text-sm text-muted">
        {results.length
          ? results.length + (" " + tr("mục từ"))
          : words.length
            ? tr("Không tìm thấy từ phù hợp.")
            : tr("Chưa có từ vựng đã xuất bản.")}
      </p>
      {selected && (
        <div className="dictionary-layout">
          <div className="dict-list">
            {results.map((w) => (
              <button key={w.key} onClick={() => setKey(w.key)} aria-pressed={selected.key === w.key}>
                <Japanese surface={w.surface} reading={w.reading} />
                <span className="text-sm">{w.gloss_vi}</span>
              </button>
            ))}
          </div>
          <div aria-live="polite" className="surface min-w-0 p-6 sm:p-8">
            <Definition key={selected.key} word={selected} line={selected.line} code={selected.code} />
            <p className="mt-5 text-sm text-muted">{tr("Bài học ·")} {selected.source}</p>
          </div>
        </div>
      )}
      <VoiceCreditFooter assets={books.flatMap((b) => b.lines.map((l) => l.audio_asset_id))} />
    </>
  );
}
