"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Workspace } from "@/features/study/workspace";
import type { Preferences } from "@/features/study/model";
import { QuizRunner } from "./runner";
import { QuizResultView } from "./result";
import type { QuizAttempt, QuizResult } from "./model";

export function QuizSession({ initial, prefs }: { initial: QuizAttempt; prefs: Preferences }) {
  const router = useRouter();
  const [attempt, setAttempt] = useState(initial);

  async function handleSubmitted(res: QuizResult) {
    // Re-fetch authoritative reviewed attempt from server so answers, explanations & particle notes come strictly from server.
    const fetched = await fetch(`/api/v1/attempts/${attempt.id}`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<QuizAttempt>) : null))
      .catch(() => null);
    if (fetched) {
      setAttempt(fetched);
    } else {
      setAttempt((prev) => ({ ...prev, finished: true, result: res }));
      router.refresh();
    }
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  const retryHref =
    attempt.mode === "particle"
      ? "/luyen-tap/tro-tu"
      : attempt.mode === "jlpt"
        ? "/jlpt"
        : attempt.mode === "kana"
          ? "/bang-chu?tab=luyen"
          : attempt.mode === "mistake"
            ? "/so-loi"
            : "/luyen-tap";

  return (
    <Workspace
      initial={prefs}
      title={
        attempt.mode === "jlpt"
          ? "Luyện tập N5 rút gọn"
          : attempt.mode === "particle"
            ? "Bài tập trợ từ"
            : attempt.mode === "kana"
              ? "Luyện nhận mặt chữ"
              : attempt.mode === "mistake"
                ? "Luyện lại câu sai"
                : "Luyện nhanh"
      }
      eyebrow={attempt.finished ? "Kết quả và lời giải" : `${attempt.items.length} câu hỏi`}
    >
      {attempt.finished && attempt.result ? (
        <QuizResultView
          mode={attempt.mode}
          result={attempt.result}
          items={attempt.items}
          timezone={attempt.timezone}
          retryHref={retryHref}
        />
      ) : (
        <QuizRunner
          attemptId={attempt.id}
          mode={attempt.mode}
          items={attempt.items}
          onSubmitted={(res) => void handleSubmitted(res)}
        />
      )}
    </Workspace>
  );
}
