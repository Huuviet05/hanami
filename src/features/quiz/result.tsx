"use client";
import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  CircleMinus,
  CircleX,
  Info,
  NotebookPen,
  RotateCcw,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { CompletionSeal, useFreshResult } from "@/components/ui/completion-seal";
import { ActionForm, Submit } from "@/components/ui/action-form";
import { Editor } from "@/features/cards/editor";
import { ReportContentButton } from "@/features/reports/report-dialog";
import { retryLesson } from "./actions";
import {
  formatDateTime,
  formatPercent,
  isJapaneseText,
  mistakeStatusLabels,
  modeLabels,
  type QuizItem,
  type QuizMode,
  type QuizResult,
} from "./model";

type Filter = "all" | "correct" | "wrong" | "blank";

function OutcomeBadge({ outcome, fresh = false }: { outcome: "correct" | "wrong" | "blank"; fresh?: boolean }) {
  if (outcome === "correct")
    return (
      <span className="status-badge" data-tone="correct">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9.5" />
          <path d="M8.5 12.2l2.4 2.4 4.8-5.1" pathLength="1" className={fresh ? "draw" : undefined} style={fresh ? ({ "--d": "140ms" } as React.CSSProperties) : undefined} />
        </svg>
        Đúng
      </span>
    );
  if (outcome === "blank")
    return (
      <span className="status-badge" data-tone="blank">
        <CircleMinus size={15} />
        Bỏ trống
      </span>
    );
  return (
    <span className="status-badge" data-tone="wrong">
      <CircleX size={15} />
      Sai
    </span>
  );
}

export function ParticleBreakdown({
  particle,
  picked,
  choices,
  correctId,
}: {
  particle: NonNullable<QuizItem["particle"]>;
  picked: string | null | undefined;
  choices: Record<string, string>;
  correctId: string;
}) {
  const wrongNote =
    picked && picked !== correctId ? particle.distractor_notes_vi[picked] : undefined;
  return (
    <div className="particle-box">
      <p className="text-xs font-semibold text-ink-blue">Phân tích trợ từ</p>
      <p className="particle-sentence" lang="ja">
        {particle.sentence_ja}
      </p>
      <p className="text-sm text-muted">{particle.sentence_vi}</p>
      <p className="mt-1 text-sm">
        <strong>Vai trò của <span lang="ja">{choices[correctId]}</span>:</strong> {particle.role_vi}
      </p>
      {wrongNote && (
        <div className="particle-distractor">
          <strong>Vì sao <span lang="ja">{choices[picked!]}</span> chưa phù hợp:</strong> {wrongNote}
        </div>
      )}
    </div>
  );
}

export function QuizResultView({
  mode,
  result,
  items,
  timezone,
  lessonId,
  everCompleted,
  history = [],
  retryHref,
}: {
  mode: QuizMode;
  result: QuizResult;
  items: QuizItem[];
  timezone: string;
  lessonId?: string | null;
  everCompleted?: boolean;
  history?: { id: string; revision: number; score: number | null; total: number; percent: number | null; completed: boolean; submitted_at: string }[];
  retryHref?: string;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const percentText = formatPercent(result.percent, result.total);
  const filtered = items.filter((item) => filter === "all" || item.outcome === filter);
  const isLesson = mode === "lesson";
  const passed = isLesson ? Boolean(result.lesson_completed) : null;
  const fresh = useFreshResult(result.attempt_id, result.submitted_at);

  return (
    <div className="quiz-shell">
      <section className="result-hero" role="region" aria-label="Kết quả bài làm" data-play={fresh || undefined}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="result-title">
            <CompletionSeal
              ratio={result.total > 0 ? result.correct / result.total : null}
              passed={passed === true}
              play={fresh}
            />
          <div role="status">
            <p className="kicker">{modeLabels[mode]}</p>
            <h2 className="text-[clamp(1.6rem,4vw,2.2rem)] font-bold">
              {result.total === 0 ? "Chưa có dữ liệu" : `${result.correct}/${result.total} câu đúng · ${percentText}`}
            </h2>
            {isLesson && (
              <p className="mt-2 text-sm">
                {passed ? (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-success">
                    <CheckCircle2 size={17} />
                    Đã đạt và hoàn thành bài học
                    {typeof result.pass_min === "number" ? ` (ngưỡng ${result.pass_min}/${result.total})` : ""}.
                  </span>
                ) : (
                  <span className="text-accent">
                    Chưa đạt ngưỡng {result.pass_min ?? ""}/{result.total}. Hãy xem lời giải và làm lại bằng lượt
                    mới.
                    {everCompleted && (
                      <span className="ml-1 text-foreground">
                        Trạng thái hoàn thành trước đó vẫn được giữ nguyên.
                      </span>
                    )}
                  </span>
                )}
              </p>
            )}
          </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {isLesson && lessonId ? (
              <ActionForm action={retryLesson.bind(null, lessonId)}>
                <Submit>
                  <RotateCcw />
                  Làm lại kiểm tra
                </Submit>
              </ActionForm>
            ) : retryHref ? (
              <Link href={retryHref} className={buttonVariants()}>
                <RotateCcw />
                Luyện lại
              </Link>
            ) : null}
            <Link href="/so-loi" className={buttonVariants({ variant: "outline" })}>
              <NotebookPen />
              Mở sổ lỗi
            </Link>
            <Link href="/bai-hoc" className={buttonVariants({ variant: "ghost" })}>
              Về trang học tập
              <ArrowRight />
            </Link>
          </div>
        </div>

        <div className="result-metrics">
          <div className="result-metric" data-tone="success">
            <strong>{result.correct}</strong>
            <span>Đúng</span>
          </div>
          <div className="result-metric" data-tone="accent">
            <strong>{result.wrong}</strong>
            <span>Sai</span>
          </div>
          <div className="result-metric" data-tone="blue">
            <strong>{result.blank}</strong>
            <span>Bỏ trống</span>
          </div>
          <div className="result-metric">
            <strong>{result.total}</strong>
            <span>Tổng hợp lệ</span>
          </div>
        </div>

        {mode === "jlpt" && (
          <div className="quiz-banner" role="note">
            <p className="flex items-start gap-2">
              <Info size={18} className="mt-0.5 text-ink-blue" />
              <span>
                <strong>Bài luyện tập rút gọn.</strong> Chỉ hiển thị số câu đúng ({result.correct}/{result.total})
                và tỷ lệ luyện tập ({percentText}). Không quy đổi sang điểm JLPT chính thức.
              </span>
            </p>
          </div>
        )}

        {mode === "mistake" && result.mistake_updates.length > 0 && (
          <div className="rounded-xl bg-soft p-4">
            <p className="mb-2 text-sm font-semibold">Tiến độ khắc phục lỗi sau lượt này</p>
            <div className="flex flex-wrap gap-2">
              {result.mistake_updates.map((u) => (
                <span key={u.question_code} className="status-badge" data-tone={u.status}>
                  {u.question_code} · {mistakeStatusLabels[u.status]} ({u.streak}/2 ngày)
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      <div className="result-detail-list grid gap-4">
        <div className="filter-tabs" role="group" aria-label="Lọc câu trả lời">
          {(
            [
              ["all", "Tất cả", result.total],
              ["correct", "Đúng", result.correct],
              ["wrong", "Sai", result.wrong],
              ["blank", "Bỏ trống", result.blank],
            ] as const
          ).map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              className="filter-tab"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
            >
              {label} ({count})
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <p className="surface p-6 text-center text-muted">Không có câu nào trong nhóm này.</p>
        ) : (
          filtered.map((item) => {
            const outcome = item.outcome ?? "blank";
            const pickedLabel = item.selected_option_id ? item.choices[item.selected_option_id] : null;
            const correctLabel = item.correct_option_id ? item.choices[item.correct_option_id] : null;
            return (
              <article className="surface grid gap-3 p-5 sm:p-6" key={item.item_id}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <OutcomeBadge outcome={outcome} fresh={fresh} />
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                    <span>
                      Câu {item.position + 1} · {item.question_code} · {item.source_label}
                    </span>
                    {!item.removed && (
                      <ReportContentButton
                        contentType="explanation"
                        contentId={item.question_code}
                        lessonId={item.lesson_id ?? lessonId ?? null}
                        lessonRevisionId={item.lesson_revision_id ?? null}
                        questionRevisionId={item.question_revision_id ?? null}
                        contentVersion={item.content_version ?? 1}
                        defaultReason="wrong_explanation"
                        label="Báo lỗi"
                      />
                    )}
                  </div>
                </div>
                {item.removed ? (
                  <p className="removed-notice">
                    {item.removed_notice_vi ??
                      "Nội dung câu hỏi đã được gỡ khỏi hệ thống. Điểm đã chốt của lượt này không thay đổi."}
                  </p>
                ) : (
                  <>
                <h3 className="text-base font-semibold leading-snug sm:text-lg">{item.prompt}</h3>
                {item.prompt_ja && (
                  <p lang="ja" className="text-xl font-medium">
                    {item.prompt_ja}
                  </p>
                )}
                <div className="grid gap-1 text-sm">
                  <p>
                    <span className="text-muted">Bạn chọn: </span>
                    {pickedLabel ? (
                      <strong lang={isJapaneseText(pickedLabel) ? "ja" : "vi"}>{pickedLabel}</strong>
                    ) : (
                      <strong className="text-ink-blue">Bỏ trống</strong>
                    )}
                  </p>
                  {correctLabel && (
                    <p>
                      <span className="text-muted">Đáp án đúng: </span>
                      <strong className="text-success" lang={isJapaneseText(correctLabel) ? "ja" : "vi"}>
                        {correctLabel}
                      </strong>
                    </p>
                  )}
                </div>
                {item.particle && item.correct_option_id && (
                  <ParticleBreakdown
                    particle={item.particle}
                    picked={item.selected_option_id}
                    choices={item.choices}
                    correctId={item.correct_option_id}
                  />
                )}
                {item.explanation_vi && <p className="text-sm leading-6 text-muted">{item.explanation_vi}</p>}
                {item.sense_snapshot && (
                  <div className="border-t pt-3">
                    <p className="text-xs font-semibold text-muted">Từ vựng liên kết</p>
                    <p className="mt-1 text-sm">
                      <strong lang="ja">{item.sense_snapshot.surface}</strong>{" "}
                      <span lang="ja" className="text-accent">
                        ({item.sense_snapshot.reading})
                      </span>{" "}
                      — {item.sense_snapshot.gloss_vi}
                    </p>
                    <Editor
                      source={{
                        word: {
                          sense_id: item.sense_snapshot.sense_id,
                          surface: item.sense_snapshot.surface,
                          reading: item.sense_snapshot.reading,
                          gloss_vi: item.sense_snapshot.gloss_vi,
                          part_of_speech: item.sense_snapshot.part_of_speech,
                          example_ja: item.sense_snapshot.example_ja,
                          example_vi: item.sense_snapshot.example_vi,
                        },
                        questionItemId: item.item_id,
                        questionCode: item.question_code,
                        sourceLabel: item.source_label,
                      }}
                    />
                  </div>
                )}
                  </>
                )}
              </article>
            );
          })
        )}

        {isLesson && history.length > 0 && (
          <details className="surface p-5">
            <summary className="min-h-11 py-2 text-sm font-semibold">
              Lịch sử kiểm tra bài học ({history.length} lượt)
            </summary>
            <div className="mt-2 divide-y">
              {history.map((h) => (
                <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <div>
                    <strong>
                      {h.score ?? 0}/{h.total} ({formatPercent(h.percent, h.total)})
                    </strong>
                    <span className="ml-2 text-muted">
                      · Bản {h.revision} · {formatDateTime(h.submitted_at, timezone)}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={h.completed ? "font-semibold text-success" : "font-semibold text-accent"}>
                      {h.completed ? "Đạt" : "Chưa đạt"}
                    </span>
                    <Link href={"/luot-hoc/" + h.id} className="text-accent underline">
                      Xem lại
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </details>
        )}
      </div>
    </div>
  );
}
