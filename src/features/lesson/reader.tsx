"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, Check, Search, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { completion, useSession } from "@/features/progress/store";
import { Dialogue } from "./dialogue";
import { Quiz } from "./quiz";
import { steps, type Lesson } from "./model";
import { WordDetail } from "./word";

export function LessonReader({ lesson, initial }: { lesson: Lesson; initial?: number }) {
  const { data, update, ready, open } = useSession();
  const [chosen, setChosen] = useState(initial);
  const reduce = useReducedMotion();
  const [keyboard, setKeyboard] = useState(false);
  const step = chosen ?? data.step;
  const { passed, complete } = completion(data, lesson.passMark);
  const checks = [data.read, data.opened, false, passed];
  useEffect(() => {
    if (ready && (data.step !== step || (step === 1 && !data.opened))) {
      update({ step, opened: data.opened || step === 1, read: data.read || step === 0 });
    }
  }, [data, step, update, ready]);
  function go(index: number) {
    setKeyboard(!document.documentElement.hasAttribute("data-pointer"));
    window.history.replaceState(null, "", `?buoc=${index}`);
    setChosen(index);
    window.scrollTo(0, 0);
  }
  if (!ready) return <p role="status">Đang mở bài học…</p>;
  return (
    <div className="reader" data-large={data.large} data-step={step}>
      <div className="reader-header">
        <div className="flex items-center gap-4">
          <div className="lesson-cover" aria-hidden="true" />
          <div>
            <div className="text-sm font-medium text-accent">
              JLPT {lesson.level}
              {complete && " · Đã hoàn thành"}
            </div>
            <h1 className="mt-1 text-3xl font-bold">{lesson.title}</h1>
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button variant="outline" size="small" onClick={() => open("search")} aria-label="Tra từ">
            <Search />
            <span className="hidden sm:inline">Tra từ</span>
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Tùy chọn chữ Nhật"
            onClick={() => open("settings")}
          >
            <Settings2 />
          </Button>
        </div>
      </div>
      <nav className="steps" aria-label="Các bước học">
        {steps.map((name, i) => (
          <button key={name} aria-current={i === step ? "step" : undefined} onClick={() => go(i)}>
            <span>{checks[i] ? <Check size={16} aria-label="Đã xong" /> : i + 1}</span>
            {name}
          </button>
        ))}
        <motion.i
          aria-hidden="true"
          className="step-marker"
          initial={false}
          animate={{ transform: `translateX(${step * 100}%)` }}
          transition={{ duration: reduce || keyboard ? 0 : 0.2, ease: [0.77, 0, 0.175, 1] }}
        />
      </nav>
      {step === 0 && <Dialogue lesson={lesson} />}
      {step === 1 && (
        <section className="surface reader-body study-sheet">
          <h2 className="mb-6">Từ vựng</h2>
          <WordDetail word={lesson.word} />
          <p className="mt-4 text-sm text-muted">Lưu thẻ là bước tự chọn.</p>
        </section>
      )}
      {step === 2 && (
        <section className="surface reader-body study-sheet">
          <div className="flex items-center justify-between">
            <h2>Ngữ pháp</h2>
            <span className="text-sm text-muted">Tự chọn</span>
          </div>
          <p className="sentence mt-6 font-semibold text-accent" lang="ja">
            {lesson.grammar.pattern}
          </p>
          <p className="mt-4 leading-7">{lesson.grammar.note}</p>
          <div className="mt-6 border-t pt-4">
            <p className="sentence" lang="ja">
              {lesson.word.example}
            </p>
            <p className="text-muted">{lesson.word.translation}</p>
          </div>
        </section>
      )}
      {step === 3 && <Quiz lesson={lesson} go={go} />}
      {step < 3 && (
        <div className="reader-footer">
          {step > 0 ? (
            <Button variant="ghost" size="small" onClick={() => go(step - 1)}>
              <ArrowLeft />
              Quay lại
            </Button>
          ) : (
            <span className="text-sm text-muted">{data.opened ? "Đã tra từ" : "Cần tra 1 từ"}</span>
          )}
          <Button onClick={() => go(step + 1)}>
            {steps[step + 1]}
            <ArrowRight />
          </Button>
        </div>
      )}
    </div>
  );
}
