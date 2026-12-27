import { useI18n } from "@/i18n/client";
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, CircleX, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSession } from "@/features/progress/store";
import { submitQuiz } from "./actions";
import type { Lesson, Result, Selection } from "./model";

const japanese = /([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}。、「」＿ー]+)/u;
function Text({ value }: { value: string }) {
  return value.split(japanese).map((part, i) =>
    i % 2 ? (
      <span lang="ja" key={i}>
        {part}
      </span>
    ) : (
      part
    ),
  );
}

type Props = { lesson: Lesson; go: (i: number) => void };
type Attempt = { result: Result; answers: Selection };

function Feedback({ result, answers, lesson, go, reset }: Attempt & Props & { reset: () => void }) {
  const tr = useI18n();
  const { data } = useSession();
  const pass = result.correct >= lesson.passMark;
  return (
    <div>
      <div className="score">
        <div role="status">
          <h2>
            {result.correct}/{result.total} {tr("câu đúng (")}{result.percent}%)
          </h2>
          <p className="text-sm text-muted">
            {result.wrong} sai · {result.blank} {tr("bỏ trống")}
          </p>
        </div>
        <Button variant={pass ? "outline" : "ink"} onClick={reset}>
          <RotateCcw />
          {tr("Luyện lại")}
        </Button>
      </div>
      <div className="score-note">
        {!pass ? (
          tr("Bạn cần đúng ít nhất {0}/{1} câu. Xem lời giải rồi thử lại nhé.", lesson.passMark, result.total)
        ) : !data.read ? (
          <Button onClick={() => go(0)}>{tr("Đọc hội thoại để hoàn thành bài")}</Button>
        ) : !data.opened ? (
          <Button onClick={() => go(1)}>{tr("Tra từ để hoàn thành bài")}</Button>
        ) : (
          <p className="flex items-center gap-2 font-semibold text-success">
            <CheckCircle2 size={20} />
            {tr("Đã hoàn thành bài")} {lesson.title}
          </p>
        )}
      </div>
      {result.details.map(({ id, answer, explanation }, i) => {
        const item = lesson.questions[i];
        const selected = answers[id];
        const correct = selected === answer;
        return (
          <article key={id} className="border-t py-4">
            <h3 className="mb-2 font-semibold">
              {i + 1}. <Text value={item.prompt} />
            </h3>
            <p className={correct ? "result-line text-success" : "result-line text-accent"}>
              {correct ? <CheckCircle2 size={16} /> : <CircleX size={16} />}
              {!selected ? (
                tr("Bỏ trống")
              ) : (
                <>
                  {correct ? tr("Đúng") : tr("Sai")} · <Text value={item.choices[selected]} />
                </>
              )}
            </p>
            {!correct && (
              <p>
                {tr("Đáp án đúng là")} <Text value={item.choices[answer]} />
              </p>
            )}
            <p className="text-sm leading-6 text-muted">
              <Text value={explanation} />
            </p>
          </article>
        );
      })}
    </div>
  );
}

export function Quiz({ lesson, go }: Props) {
  const tr = useI18n();
  const { data, update, record } = useSession();
  const [feedback, setFeedback] = useState<Attempt>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const lock = useRef(false);
  const { draft, question: index, attempts } = data;
  const { questions } = lesson;
  const current = questions[index];
  const submitted = feedback !== undefined;
  async function submit(answers: Selection, replay = false) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(false);
    try {
      const result = await submitQuiz(answers);
      if (!result) {
        setError(true);
        return;
      }
      if (!replay) record(result, answers);
      setFeedback({ result, answers });
      window.scrollTo(0, 0);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  return (
    <section className="surface reader-body quiz">
      {feedback ? (
        <Feedback
          {...feedback}
          lesson={lesson}
          go={go}
          reset={() => {
            setFeedback(undefined);
            update({ draft: {}, question: 0 });
          }}
        />
      ) : (
        <>
          <div className="quiz-head">
            <h2 aria-live="polite">
              {tr("Câu")} {index + 1}/{questions.length}
            </h2>
            <div className="question-picker">
              {questions.map((q, i) => (
                <Button
                  key={q.id}
                  size="icon"
                  aria-label={tr("Câu {0}{1}", i + 1, draft[q.id] ? tr(", đã chọn") : "")}
                  aria-current={i === index ? "step" : undefined}
                  disabled={busy}
                  variant={i === index ? "default" : draft[q.id] ? "soft" : "outline"}
                  onClick={() => update({ question: i })}
                >
                  {i + 1}
                </Button>
              ))}
            </div>
          </div>
          {index === 0 && (
            <p lang="ja" className="quiz-example">
              {lesson.dialogue[0].ja}
            </p>
          )}
          <fieldset className="options" disabled={busy}>
            <legend className="font-semibold">
              <Text value={current.prompt} />
            </legend>
            {Object.entries(current.choices).map(([id, value]) => (
              <label key={current.id + id} className="choice">
                <input
                  type="radio"
                  name={current.id}
                  value={id}
                  checked={draft[current.id] === id}
                  onChange={() => update({ draft: { ...draft, [current.id]: id } })}
                />
                <span className="option-id">{id}</span>
                <span>
                  <Text value={value} />
                </span>
              </label>
            ))}
          </fieldset>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              variant="outline"
              size="small"
              disabled={busy}
              onClick={() => (index ? update({ question: index - 1 }) : go(2))}
            >
              <ArrowLeft />
              {tr("Quay lại")}
            </Button>
            {index < questions.length - 1 ? (
              <Button disabled={busy} onClick={() => update({ question: index + 1 })}>
                {tr("Câu tiếp")}
                <ArrowRight />
              </Button>
            ) : (
              <Button disabled={busy} onClick={() => submit(draft)}>
                {busy ? tr("Đang chấm…") : tr("Nộp bài")}
              </Button>
            )}
          </div>
          <p className="mt-4 text-sm text-muted">
            {tr("Đã chọn")} {Object.keys(draft).length}/{questions.length} {tr("câu. Cần đúng ít nhất")} {lesson.passMark} {tr("câu để đạt.")}
          </p>
        </>
      )}
      {error && (
        <p role="alert" className="mt-4 text-accent">
          {tr("Chưa chấm được bài. Kiểm tra kết nối rồi thử lại.")}
        </p>
      )}
      {!!attempts.length && (
        <details className="mt-5 border-t pt-3" open={!submitted && !Object.keys(draft).length}>
          <summary className="min-h-11 py-3 text-sm font-semibold">
            {tr("Lịch sử kiểm tra (")}{attempts.length})
          </summary>
          {attempts
            .map((a, n) => (
              <Button
                className="w-full justify-between"
                variant="ghost"
                key={n}
                disabled={busy}
                onClick={() => submit(a.answers, true)}
              >
                {tr("Lượt")} {n + 1} · {a.correct}/{a.total} <span>{tr("Xem lời giải")}</span>
              </Button>
            ))
            .reverse()}
        </details>
      )}
    </section>
  );
}
