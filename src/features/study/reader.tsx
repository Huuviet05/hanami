"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowLeft, Check, CloudCheck } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ActionForm, Submit } from "@/components/ui/action-form";
import { type Attempt, steps } from "./model";
import { Dialogue } from "./dialogue";
import { Quiz } from "./quiz";
import { Grammar } from "./grammar";
import { Japanese } from "./workspace";
import { Definition } from "./word";
import { finish } from "./actions";
import { useBookmark } from "./use-bookmark";

export function Reader({ id, lesson }: { id: string; lesson: Attempt }) {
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
  useEffect(() => {
    if (lesson.step === 3 && !lesson.finished && lesson.positions[3] > 0)
      document.getElementById("question-" + lesson.positions[3])?.scrollIntoView({ block: "center" });
  }, [lesson]);
  if (lesson.finished)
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
                audio={
                  lesson.dialogue.find((l) => l.terms.some((t) => t.sense_id === word.sense_id))
                    ?.audio_asset_id
                }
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
