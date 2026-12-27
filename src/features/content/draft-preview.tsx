"use client";
import { useI18n } from "@/i18n/client";
import { VoiceCredit } from "@/features/lesson/voice-credit";
import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Languages,
  RotateCcw,
  ShieldAlert,
  Volume2,
  XCircle,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { StepMarker } from "@/components/ui/step-marker";
import { segments } from "@/features/study/text";
import type { LessonFile } from "./schema";

const previewSteps = ["Hội thoại", "Từ vựng", "Ngữ pháp", "Kiểm tra thử"];

/**
 * Purely ephemeral draft preview for editors/admins.
 * NEVER sends heartbeats, bookmarks, FSRS reviews, quiz attempts, or stats mutations.
 */
export function DraftPreview({ id, lesson }: { id: string; lesson: LessonFile }) {
  const tr = useI18n();
  const [step, setStep] = useState(0);
  const [lineIdx, setLineIdx] = useState(0);
  const [showJa, setShowJa] = useState(true);
  const [showVi, setShowVi] = useState(false);
  const [showFuri, setShowFuri] = useState(true);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [graded, setGraded] = useState(false);

  const line = lesson.dialogue[Math.min(lineIdx, Math.max(0, lesson.dialogue.length - 1))];
  const vocabMap = new Map(lesson.vocabulary.map((v) => [v.sense_id, v]));

  const correctCount = lesson.quiz.questions.filter((q) => picked[q.id] === q.correct_option_id).length;

  return (
    <div className="mx-auto grid max-w-4xl gap-5">
      <div className="cms-preview-banner" role="note">
        <ShieldAlert size={19} className="mt-0.5 shrink-0 text-ink-blue" />
        <div className="min-w-0 flex-1 text-sm">
          <strong>{tr("Đang xem trước bản nháp ·")} {lesson.id} {tr("(Bản")} {lesson.revision})</strong>
          <p className="text-xs text-muted">
            {tr("Không ghi nhận tiến độ học thật, không tạo lịch ôn Flashcard, không lưu kết quả quiz và không ảnh hưởng thống kê học viên.")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/quan-tri/hoc-lieu/${id}/sua`} className={buttonVariants({ variant: "soft", size: "small" })}>
            {tr("Sửa bản nháp")}
          </Link>
          <Link href={`/quan-tri/hoc-lieu/${id}`} className={buttonVariants({ variant: "outline", size: "small" })}>
            {tr("Về trang duyệt")}
          </Link>
        </div>
      </div>

      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="kicker">
            {lesson.level} · {lesson.topic ?? tr("Giao tiếp")} {tr("· Bản xem trước nội bộ")}
          </p>
          <h1>{lesson.title_vi}</h1>
        </div>
        <Button type="button" variant="outline" size="small" aria-pressed={showFuri} onClick={() => setShowFuri((f) => !f)}>
          {showFuri ? tr("Ẩn furigana") : tr("Hiện furigana")}
        </Button>
      </header>

      <nav className="step-track" aria-label={tr("Các bước xem trước")}>
        <StepMarker index={step} count={previewSteps.length} />
        {previewSteps.map((label, i) => (
          <button key={label} type="button" aria-current={step === i ? "step" : undefined} onClick={() => setStep(i)}>
            <b>{i + 1}</b>
            <span>
              {tr(label)}
              <small>{tr("Xem trước")}</small>
            </span>
          </button>
        ))}
      </nav>

      {step === 0 && line && (
        <section className="surface reading-pane grid gap-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <b className="text-accent">
              {tr("Câu")} {lineIdx + 1}/{lesson.dialogue.length} · {line.speaker_vi}
            </b>
            <Button type="button" variant="ghost" size="small" onClick={() => setShowJa((s) => !s)}>
              {showJa ? <EyeOff size={16} /> : <Eye size={16} />}
              {showJa ? tr("Ẩn lời Nhật") : tr("Hiện lời Nhật")}
            </Button>
          </div>
          {showJa && (
            <p lang="ja" className="spoken">
              {segments(line.ja, line.terms).map(({ text, term }, idx) => {
                const entry = term ? vocabMap.get(term.sense_id) : undefined;
                if (!entry) return <span key={idx}>{text}</span>;
                const reading = term?.reading ?? (text === entry.surface ? entry.reading : undefined);
                return (
                  <span key={idx} className="phrase" title={entry.gloss_vi}>
                    {showFuri && reading && reading !== text ? (
                      <ruby>
                        {text}
                        <rt>{reading}</rt>
                      </ruby>
                    ) : (
                      text
                    )}
                  </span>
                );
              })}
            </p>
          )}
          {showVi && <p className="translation text-lg text-muted">{line.vi}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="ghost" size="small" onClick={() => setShowVi((s) => !s)}>
              <Languages size={16} />
              {showVi ? tr("Ẩn bản dịch") : tr("Hiện bản dịch")}
            </Button>
            {line.audio_asset_id ? (
              <>
                <audio src={`/am-thanh/${line.audio_asset_id}`} controls preload="none" />
                <VoiceCredit asset={line.audio_asset_id} />
              </>
            ) : (
              <span className="status-badge" data-tone="consolidating">
                <Volume2 size={14} /> {tr("Chưa gắn bản thu thật")}
              </span>
            )}
          </div>
          <div className="flex justify-between border-t pt-4">
            <Button
              type="button"
              variant="ghost"
              disabled={lineIdx === 0}
              onClick={() => {
                setLineIdx((i) => i - 1);
                setShowVi(false);
              }}
            >
              <ArrowLeft size={16} /> {tr("Trước")}
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (lineIdx + 1 < lesson.dialogue.length) {
                  setLineIdx((i) => i + 1);
                  setShowVi(false);
                } else {
                  setStep(1);
                }
              }}
            >
              {lineIdx + 1 < lesson.dialogue.length ? tr("Câu tiếp") : tr("Xem từ vựng")}
              <ArrowRight size={16} />
            </Button>
          </div>
        </section>
      )}

      {step === 1 && (
        <section className="grid gap-3 md:grid-cols-2">
          {lesson.vocabulary.map((v) => (
            <article key={v.sense_id} className="surface grid gap-2 p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span lang="ja" className="text-2xl font-medium">
                  {showFuri && v.reading !== v.surface ? (
                    <ruby>
                      {v.surface}
                      <rt>{v.reading}</rt>
                    </ruby>
                  ) : (
                    v.surface
                  )}
                </span>
                <span className="text-xs text-muted">{v.part_of_speech}</span>
              </div>
              <p className="font-semibold">{v.gloss_vi}</p>
              <div className="border-t pt-2 text-sm">
                <p lang="ja">{v.example_ja}</p>
                <p className="text-muted">{v.example_vi}</p>
              </div>
            </article>
          ))}
        </section>
      )}

      {step === 2 && (
        <section className="grid gap-4">
          {lesson.grammar.length === 0 ? (
            <p className="surface p-6 text-muted">{tr("Bài học này chưa có mục ngữ pháp.")}</p>
          ) : (
            lesson.grammar.map((g) => (
              <article key={g.id} className="surface grid gap-2 p-5 sm:p-6">
                <h2 lang="ja">{g.pattern}</h2>
                <p>{g.explanation_vi}</p>
                {g.formula && (
                  <p className="rounded-lg bg-sky p-3 text-sm text-ink-blue">
                    <strong>{tr("Công thức:")}</strong> {g.formula}
                  </p>
                )}
                {g.context_vi && <p className="text-sm text-muted">{tr("Ngữ cảnh:")} {g.context_vi}</p>}
                {g.note_vi && <p className="text-sm text-muted">{tr("Lưu ý:")} {g.note_vi}</p>}
                {(g.example_ja || g.example_vi) && (
                  <div className="border-t pt-3">
                    {g.example_ja && <p lang="ja" className="text-lg">{g.example_ja}</p>}
                    {g.example_vi && <p className="text-sm text-muted">{g.example_vi}</p>}
                  </div>
                )}
              </article>
            ))
          )}
        </section>
      )}

      {step === 3 && (
        <section className="grid gap-4">
          <div className="surface flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
            <span>
              {tr("Chấm thử cục bộ tại trình duyệt (không lưu kết quả). Đạt từ")}{" "}
              <strong>
                {lesson.quiz.pass_min_correct}/{lesson.quiz.questions.length}
              </strong>{" "}
              {tr("câu.")}
            </span>
            {graded && (
              <Button
                type="button"
                variant="outline"
                size="small"
                onClick={() => {
                  setPicked({});
                  setGraded(false);
                }}
              >
                <RotateCcw size={14} /> {tr("Làm thử lại")}
              </Button>
            )}
          </div>
          {graded && (
            <p role="status" className={`surface p-4 font-semibold ${correctCount >= lesson.quiz.pass_min_correct ? "text-success" : "text-accent"}`}>
              {tr("Kết quả thử:")} {correctCount}/{lesson.quiz.questions.length} {tr("câu đúng (")}
              {Math.round((correctCount * 1000) / Math.max(1, lesson.quiz.questions.length)) / 10}%)
            </p>
          )}
          {lesson.quiz.questions.map((q, idx) => {
            const answer = picked[q.id];
            const isCorrect = answer === q.correct_option_id;
            return (
              <article key={q.id} className="surface grid gap-3 p-5">
                <h3 className="font-semibold">
                  {tr("Câu")} {idx + 1}. {q.prompt}
                </h3>
                {q.prompt_ja && <p lang="ja" className="text-xl">{q.prompt_ja}</p>}
                {q.image_asset_id && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`/hinh-anh/${q.image_asset_id}`}
                    alt={tr("Hình minh họa câu {0}", q.id)}
                    className="max-h-48 w-auto rounded-lg border object-contain"
                  />
                )}
                {q.audio_asset_id && <audio src={`/am-thanh/${q.audio_asset_id}`} controls preload="none" />}
                <VoiceCredit asset={q.audio_asset_id} />
                <div className="grid gap-2">
                  {Object.entries(q.choices).map(([key, val]) => (
                    <label key={key} className="cms-choice-row">
                      <input
                        type="radio"
                        name={`preview-${q.id}`}
                        checked={answer === key}
                        disabled={graded}
                        onChange={() => setPicked((old) => ({ ...old, [q.id]: key }))}
                      />
                      <strong>{key}.</strong>
                      <span lang={/[ぁ-ヿ一-龯]/.test(val) ? "ja" : "vi"}>{val}</span>
                    </label>
                  ))}
                </div>
                {graded && (
                  <div className="grid gap-1 rounded-xl bg-soft p-3 text-sm">
                    <p className={`flex items-center gap-1.5 font-semibold ${isCorrect ? "text-success" : "text-accent"}`}>
                      {isCorrect ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                      {isCorrect ? tr("Đúng") : answer ? tr("Sai (đáp án {0})", q.correct_option_id) : tr("Bỏ trống (đáp án {0})", q.correct_option_id)}
                    </p>
                    <p>{q.explanation_vi}</p>
                    {q.particle && (
                      <div className="mt-1 grid gap-1 border-t pt-2 text-xs text-muted">
                        <p lang="ja" className="text-sm text-foreground">{q.particle.sentence_ja}</p>
                        <p>{q.particle.sentence_vi}</p>
                        <p><strong>{tr("Vai trò:")}</strong> {q.particle.role_vi}</p>
                        {answer && answer !== q.correct_option_id && q.particle.distractor_notes_vi[answer] && (
                          <p className="text-accent">{tr("Lý do loại")} {answer}: {q.particle.distractor_notes_vi[answer]}</p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
          {!graded && (
            <Button type="button" onClick={() => setGraded(true)}>
              {tr("Chấm thử cục bộ")}
            </Button>
          )}
        </section>
      )}
    </div>
  );
}
