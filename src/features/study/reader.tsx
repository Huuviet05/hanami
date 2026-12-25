"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, ArrowLeft, Check, CloudCheck } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ActionForm, Submit } from "@/components/ui/action-form";
import { QuizRunner } from "@/features/quiz/runner";
import { QuizResultView } from "@/features/quiz/result";
import type { QuizItem, QuizResult } from "@/features/quiz/model";
import { type Attempt, steps } from "./model";
import { Dialogue } from "./dialogue";
import { Quiz } from "./quiz";
import { Grammar } from "./grammar";
import { Japanese } from "./workspace";
import { Definition } from "./word";
import { finish } from "./actions";
import { useBookmark } from "./use-bookmark";

function toQuizItems(lesson: Attempt): QuizItem[] {
  return lesson.questions.map((q, idx) => ({
    item_id: q.item_id ?? q.id,
    position: idx,
    question_code: q.id,
    level: lesson.level,
    topic: lesson.title,
    skill: q.skill ?? "vocab",
    jlpt_group: "vocab",
    source_label: lesson.title,
    lesson_id: lesson.lesson_id ?? null,
    prompt: q.prompt,
    prompt_ja: q.prompt_ja ?? null,
    image_asset_id: q.image_asset_id ?? null,
    audio_asset_id: q.audio_asset_id ?? null,
    choices: q.choices,
    option_order: q.option_order ?? Object.keys(q.choices),
    selected_option_id: (lesson.finished ? q.picked : q.selected_option_id) ?? null,
    answer_sequence: q.answer_sequence ?? 0,
    has_linked_vocab: Boolean(q.sense_snapshot),
    correct_option_id: q.answer,
    explanation_vi: q.note,
    outcome:
      q.outcome ??
      (lesson.finished
        ? q.picked == null
          ? "blank"
          : q.picked === q.answer
            ? "correct"
            : "wrong"
        : undefined),
    is_correct: lesson.finished ? q.picked === q.answer : undefined,
    particle: q.particle ?? null,
    sense_snapshot: q.sense_snapshot ?? null,
  }));
}

export function Reader({ id, lesson, timezone = "Asia/Ho_Chi_Minh" }: { id: string; lesson: Attempt; timezone?: string }) {
  const router = useRouter();
  const { step, position, move, status, seen, opened, flush } = useBookmark(id, lesson);
  const [revealed, setRevealed] = useState<string | null>(lesson.opened);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const required = [
    lesson.required.includes("read_dialogue"),
    lesson.required.includes("open_word"),
    false,
    lesson.required.includes("pass_quiz"),
  ];
  const counts = [lesson.dialogue.length, lesson.vocabulary.length, Math.max(1, lesson.grammar.length)];
  const line = lesson.dialogue[position];
  const word = lesson.vocabulary[position];
  const grammar = lesson.grammar[position];
  const unread = lesson.dialogue.findIndex((l) => !seen.includes(l.id));
  const missing = required[0] && unread >= 0 ? 0 : required[1] && !opened ? 1 : null;
  const done = [unread < 0, !!opened, false, false];
  const last = position === counts[step] - 1;
  const hasUnifiedQuiz = lesson.questions.every((q) => Boolean(q.item_id));

  if (lesson.finished) {
    if (lesson.score !== null && hasUnifiedQuiz) {
      const items = toQuizItems(lesson);
      const total = items.length;
      const computedResult: QuizResult = lesson.result ?? {
        attempt_id: id,
        status: "submitted",
        mode: "lesson",
        correct: lesson.score,
        wrong: items.filter((i) => i.outcome === "wrong").length,
        blank: items.filter((i) => i.outcome === "blank").length,
        total,
        percent: total ? Math.round((lesson.score * 1000) / total) / 10 : null,
        pass_min: lesson.pass,
        lesson_completed: lesson.completed,
        mistake_item_ids: items.filter((i) => i.outcome !== "correct").map((i) => i.question_code),
        mistake_updates: [],
        submitted_at: new Date().toISOString(),
        submitted_local_day: "",
      };
      return (
        <QuizResultView
          mode="lesson"
          result={computedResult}
          items={items}
          timezone={timezone}
          lessonId={lesson.lesson_id}
          everCompleted={lesson.ever_completed ?? lesson.completed}
          history={lesson.history ?? []}
        />
      );
    }
    return (
      <div className="mx-auto grid max-w-2xl gap-6">
        <h2>
          {lesson.completed ? "Đã hoàn thành" : "Chưa đạt"}
          {lesson.score !== null && " · " + lesson.score + "/" + lesson.questions.length + " câu đúng"}
        </h2>
        {lesson.score !== null && <Quiz id={id} lesson={lesson} disabled onPosition={() => {}} />}
        <Link href="/bai-hoc" className={buttonVariants()}>
          Về danh sách bài
        </Link>
      </div>
    );
  }
  return (
    <>
      <nav className="step-track" aria-label="Các bước học">
        {steps.map((name, i) => (
          <button key={i} aria-current={step === i ? "step" : undefined} onClick={() => move(i)}>
            <b>{done[i] ? <Check size={17} /> : i + 1}</b>
            <span>
              {name}
              <small>{required[i] ? "Bắt buộc" : "Tự chọn"}</small>
            </span>
          </button>
        ))}
      </nav>
      <div className="mx-auto max-w-3xl">
        <div className="my-5 flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
          <span>
            {step === 3
              ? "Đạt từ " + lesson.pass + "/" + lesson.questions.length + " câu"
              : steps[step] + " · " + (position + 1) + " / " + counts[step]}
          </span>
          <span role="status" className="flex items-center gap-2">
            {status === "ok" ? (
              <>
                <CloudCheck size={18} />
                Đã lưu
              </>
            ) : status === "saving" ? (
              "Đang lưu…"
            ) : status === "failed" ? (
              <>
                Chưa lưu
                <Button size="small" variant="outline" onClick={flush}>
                  Thử lưu lại
                </Button>
              </>
            ) : (
              <>
                Lượt đã thay đổi.{" "}
                <button className="min-h-11 underline" onClick={() => location.reload()}>
                  Tải lại
                </button>
              </>
            )}
          </span>
        </div>
        {step === 0 && (
          <Dialogue
            key={line.id}
            line={line}
            words={lesson.vocabulary}
            id={id}
            onOpen={(sense) => {
              setRevealed(sense);
              move(step, position, { sense });
            }}
          />
        )}
        {step === 1 && (
          <div className="surface reading-pane">
            {revealed === word.sense_id ? (
              <Definition
                word={word}
                attempt={id}
                key={word.sense_id}
                line={lesson.dialogue.find((l) => l.terms.some((t) => t.sense_id === word.sense_id))}
              />
            ) : (
              <div className="grid justify-items-start gap-6">
                <div className="spoken">
                  <Japanese surface={word.surface} reading={word.reading} />
                </div>
                <Button
                  variant="soft"
                  onClick={() => {
                    setRevealed(word.sense_id);
                    move(1, position, { sense: word.sense_id });
                  }}
                >
                  Xem nghĩa và cách đọc
                </Button>
              </div>
            )}
          </div>
        )}
        {step === 2 &&
          (grammar ? (
            <Grammar item={grammar} />
          ) : (
            <p className="surface p-6">Bài này không có mẫu ngữ pháp riêng. Bạn có thể sang bước kiểm tra.</p>
          ))}
        {step === 3 && (
          <>
            {missing !== null && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-tint p-4 text-accent">
                <p>{missing === 0 ? "Bạn còn câu chưa đọc." : "Bạn cần mở nghĩa ít nhất một từ."}</p>
                <Button variant="outline" onClick={() => move(missing, missing === 0 ? unread : 0)}>
                  Quay lại {steps[missing].toLowerCase()}
                </Button>
              </div>
            )}
            {hasUnifiedQuiz ? (
              <QuizRunner
                attemptId={id}
                mode="lesson"
                items={toQuizItems(lesson)}
                initialIndex={lesson.positions[3] ?? 0}
                passMin={lesson.pass}
                disabled={missing !== null || status !== "ok"}
                onIndexChange={(idx) => move(3, idx)}
                onSubmitted={() => router.refresh()}
              />
            ) : (
              <Quiz
                lesson={lesson}
                id={id}
                selected={choices}
                onPosition={(index, key) => {
                  setChoices((old) => ({ ...old, [lesson.questions[index].id]: key }));
                  move(3, index);
                }}
                disabled={missing !== null || status !== "ok"}
              />
            )}
            {!required[3] && (
              <ActionForm className="mt-4" action={finish.bind(null, id)}>
                <Submit disabled={missing !== null || status !== "ok"}>Kết thúc không làm kiểm tra</Submit>
              </ActionForm>
            )}
          </>
        )}
        {step < 3 && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
            <Button
              variant="ghost"
              size="small"
              disabled={step === 0 && position === 0}
              onClick={() => (position ? move(step, position - 1) : move(step - 1))}
            >
              <ArrowLeft />
              Trước
            </Button>
            <Button
              onClick={() => {
                const dest = last ? step + 1 : step;
                move(dest, last ? undefined : position + 1, step === 0 ? { line: line.id } : {});
              }}
            >
              {step === 0 && !seen.includes(line.id) ? "Đã đọc · " : null}
              {last ? steps[step + 1] : step === 0 ? "Câu tiếp" : "Tiếp"}
              <ArrowRight />
            </Button>
          </div>
        )}
      </div>
    </>
  );
}
