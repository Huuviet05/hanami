"use client";

import { localizedError } from "@/i18n/service-errors";
import { useI18n } from "@/i18n/client";
import {useFocus} from "../quiz-journal/use-focus";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Info,
  Loader2,
  RotateCcw,
  Send,
  Volume2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { VoiceCreditFooter } from "@/features/lesson/voice-credit";
import { ReportContentButton } from "@/features/reports/report-dialog";
import { SaveStatusBadge } from "@/features/sync/save-status";
import { useOnline } from "@/features/sync/use-online";
import { isImeComposing } from "./engine";
import { isJapaneseText, modeLabels, type QuizItem, type QuizMode, type QuizResult } from "./model";
import { useAnswerSync } from "./use-answer-sync";

export function QuizRunner({
  attemptId,
  mode,
  items,
  initialIndex = 0,
  passMin,
  disabled = false,
  disabledReason,
  onSubmitted,
  onIndexChange,
}: {
  attemptId: string;
  mode: QuizMode;
  items: QuizItem[];
  initialIndex?: number;
  passMin?: number | null;
  disabled?: boolean;
  disabledReason?: string;
  onSubmitted: (result: QuizResult) => void;
  onIndexChange?: (index: number) => void;
}) {
  const tr = useI18n();
  const [index, setIndex] = useState(Math.min(Math.max(0, initialIndex), Math.max(0, items.length - 1)));
  const [dir, setDir] = useState<"next" | "prev" | "none">("none");
  const [imgError, setImgError] = useState<Record<string, boolean>>({});
  const [audioError, setAudioError] = useState<Record<string, boolean>>({});
  const online = useOnline();

  const initialChoices = Object.fromEntries(items.map((item) => [item.item_id, item.selected_option_id]));
  const initialSequences = Object.fromEntries(items.map((item) => [item.item_id, item.answer_sequence]));

  const sync = useAnswerSync({
    attemptId,
    initialChoices,
    initialSequences,
    finished: false,
  });

  const safeIndex = Math.min(Math.max(0, index), Math.max(0, items.length - 1));
  const current = items[safeIndex];
  const [flushing,setFlushing]=useState(false);
  const busy=sync.submitting||flushing;
  const flush=useFocus(current?.item_id??"",busy||disabled||sync.submitUnconfirmed,attemptId);
  const answeredCount = items.filter((item) => sync.choices[item.item_id] != null).length;
  const progressRatio = items.length ? (safeIndex + 1) / items.length : 0;

  function goTo(next: number) {
    if (next < 0 || next >= items.length) return;
    setDir(next > safeIndex ? "next" : next < safeIndex ? "prev" : "none");
    setIndex(next);
    onIndexChange?.(next);
  }

  async function handleSubmit() {
    if (disabled || busy) return;
    setFlushing(true);
    try{
      if(!sync.submitUnconfirmed)await flush();
      const result=await sync.submitAttempt();
      if(result)onSubmitted(result);
    }finally{setFlushing(false);}
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && isImeComposing(e.nativeEvent)) {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  if (!current) {
    return (
      <div className="surface p-6 text-center">
        <p className="text-muted">{tr("Chưa có câu hỏi trong lượt làm này.")}</p>
      </div>
    );
  }

  const orderedKeys =
    current.option_order.length === Object.keys(current.choices).length
      ? current.option_order
      : Object.keys(current.choices);

  const isLast = safeIndex === items.length - 1;
  const selectedForCurrent = sync.choices[current.item_id] ?? null;

  return (
    <div className="quiz-shell" onKeyDown={handleKeyDown}>
      {mode === "jlpt" && (
        <div className="quiz-banner" role="note">
          <p className="flex items-start gap-2">
            <Info size={18} className="mt-0.5 text-ink-blue" />
            <span>
              <strong>{tr("Bài luyện Hanami")} · {tr("Bài luyện tập rút gọn {0}.", current.level)}</strong> {tr("Không phải đề thi JLPT chính thức. Kết quả chỉ báo số câu đúng và tỷ lệ luyện tập nội bộ.")}
            </span>
          </p>
        </div>
      )}

      {disabledReason && (
        <div className="quiz-banner" role="alert">
          <p className="text-accent">{disabledReason}</p>
        </div>
      )}

      <div className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-semibold">
            {tr(modeLabels[mode])} {tr("· Câu")} {safeIndex + 1}/{items.length}
            {typeof passMin === "number" ? (" " + tr("· Đạt từ {0}/{1}", passMin, items.length)) : ""}
          </span>
          <SaveStatusBadge
            status={
              sync.status === "stale"
                ? "conflict"
                : sync.submitUnconfirmed
                  ? "unconfirmed"
                  : !online && sync.status === "failed"
                    ? "offline"
                    : sync.status === "failed"
                      ? "unsaved"
                      : sync.status === "saving"
                        ? "saving"
                        : "saved"
            }
            detail={
              sync.status === "ok" && !sync.submitUnconfirmed
                ? tr("({0}/{1} câu)", answeredCount, items.length)
                : sync.status === "stale"
                  ? tr("Lượt đã thay đổi trên thiết bị khác.")
                  : undefined
            }
            incidentCode={sync.incidentCode}
            onRetry={sync.status === "failed" ? () => void sync.flush() : undefined}
            retryLabel="Thử lưu lại"
            onReload={sync.status === "stale" ? () => location.reload() : undefined}
            reloadLabel="Tải lại"
          />
        </div>

        <div className="quiz-progress-bar" aria-hidden="true">
          <div className="quiz-progress-fill" style={{ transform: `scaleX(${progressRatio})` }} />
        </div>

        <nav className="quiz-nav-grid" aria-label={tr("Điều hướng câu hỏi")}>
          {items.map((item, i) => {
            const answered = sync.choices[item.item_id] != null;
            return (
              <button
                key={item.item_id}
                type="button"
                className="quiz-pill"
                disabled={busy}
                aria-current={i === safeIndex ? "step" : undefined}
                data-answered={answered ? "true" : "false"}
                aria-label={tr("Câu {0}{1}", i + 1, answered ? tr(", đã chọn") : tr(", chưa làm"))}
                onClick={() => goTo(i)}
              >
                {i + 1}
              </button>
            );
          })}
        </nav>
      </div>

      <section className="surface quiz-card" aria-label={tr("Câu hỏi {0}", safeIndex + 1)}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-soft px-2.5 py-1 font-semibold text-foreground">
              {current.level}
            </span>
            <span>{current.topic}</span>
            {current.source_label && <span>· {current.source_label}</span>}
          </div>
          <ReportContentButton
            contentType="question"
            contentId={current.question_code}
            lessonId={current.lesson_id ?? null}
            lessonRevisionId={current.lesson_revision_id ?? null}
            questionRevisionId={current.question_revision_id ?? null}
            contentVersion={current.content_version ?? 1}
            defaultReason="wrong_answer"
            label={tr("Báo lỗi câu hỏi")}
          />
        </div>

        <fieldset
          key={current.item_id}
          className="quiz-fieldset"
          data-motion={mode === "jlpt" ? "off" : "on"}
          data-dir={dir}
          disabled={busy || sync.status === "stale"}
        >
          <legend className="text-lg font-semibold leading-snug sm:text-xl">
            {safeIndex + 1}. {current.prompt}
          </legend>

          {current.prompt_ja && (
            <p lang="ja" className="quiz-prompt-ja">
              {current.prompt_ja}
            </p>
          )}

          {current.image_asset_id && !imgError[current.item_id] && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={"/hinh-anh/" + current.image_asset_id}
              alt={tr("Hình minh họa cho câu hỏi")}
              className="quiz-media-img"
              onError={() => setImgError((prev) => ({ ...prev, [current.item_id]: true }))}
            />
          )}
          {current.image_asset_id && imgError[current.item_id] && (
            <p className="mt-3 text-sm text-accent">{tr("Không tải được hình minh họa. Bạn vẫn có thể chọn đáp án.")}</p>
          )}

          {current.audio_asset_id && (
            <div className="mt-4 rounded-xl bg-soft p-3">
              <p className="mb-2 flex items-center gap-2 text-sm font-medium">
                <Volume2 size={17} className="text-accent" />
                {tr("Nghe câu hỏi")}
              </p>
              <audio
                controls
                preload="none"
                aria-label={(tr("Nghe âm thanh câu") + " ") + (safeIndex + 1)}
                src={"/am-thanh/" + current.audio_asset_id}
                onError={() => setAudioError((prev) => ({ ...prev, [current.item_id]: true }))}
              />
              {audioError[current.item_id] && (
                <p className="mt-2 text-sm text-accent">{tr("Chưa phát được tệp âm thanh. Thử tải lại trang.")}</p>
              )}
            </div>
          )}

          <div className="quiz-choices">
            {orderedKeys.map((optionId, visualIdx) => {
              const label = current.choices[optionId]!;
              const checked = selectedForCurrent === optionId;
              const isJa = isJapaneseText(label);
              return (
                <label className="quiz-option" key={current.item_id + ":" + optionId}>
                  <input
                    type="radio"
                    name={"q-" + current.item_id}
                    value={optionId}
                    checked={checked}
                    onChange={() => sync.select(current.item_id, optionId)}
                  />
                  <span className="quiz-option-index" aria-hidden="true">
                    <span className="quiz-option-number">{visualIdx + 1}</span>
                    <svg className="quiz-tick" viewBox="0 0 24 24" fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M6.5 12.5l3.7 3.7 7.3-8" pathLength="1" />
                    </svg>
                  </span>
                  <span className="quiz-option-text" lang={isJa ? "ja" : "vi"}>
                    {label}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {selectedForCurrent && (
          <div className="mt-3">
            <Button
              type="button"
              variant="ghost"
              size="small"
              disabled={busy || sync.status === "stale"}
              onClick={() => sync.select(current.item_id, null)}
            >
              {tr("Bỏ chọn câu này")}
            </Button>
          </div>
        )}
      </section>

      {sync.submitError && (
        <div role="alert" className="rounded-xl bg-tint p-4 text-sm text-accent">
          {localizedError(tr, sync.submitError)}
          {sync.incidentCode && (
            <span className="ml-2 font-semibold tabular">{tr("(Mã hỗ trợ:")} {sync.incidentCode})</span>
          )}
        </div>
      )}

      <div className="quiz-footer">
        <Button
          type="button"
          variant="outline"
          disabled={safeIndex === 0 || busy}
          onClick={() => goTo(safeIndex - 1)}
        >
          <ArrowLeft />
          {tr("Câu trước")}
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          {!isLast && (
            <Button type="button" variant="soft" disabled={busy} onClick={() => goTo(safeIndex + 1)}>
              {tr("Câu tiếp")}
              <ArrowRight />
            </Button>
          )}
          <Button
            type="button"
            variant={isLast ? "default" : "ink"}
            disabled={disabled || busy || sync.status === "stale"}
            onClick={() => void handleSubmit()}
          >
            {busy ? (
              <>
                <Loader2 size={17} className="motion-safe:animate-spin" />
                {tr("Đang chấm…")}
              </>
            ) : sync.hasPendingRequest() ? (
              <>
                <RotateCcw />
                {tr("Gửi lại")}
              </>
            ) : (
              <>
                <Send />
                {tr("Nộp bài")}
              </>
            )}
          </Button>
        </div>
      </div>

      <p className="text-sm text-muted">
        {tr("Đã chọn")} {answeredCount}/{items.length} {tr("câu")}
      </p>
      <VoiceCreditFooter assets={items.map((item) => item.audio_asset_id)} className="!mt-2" />
    </div>
  );
}
