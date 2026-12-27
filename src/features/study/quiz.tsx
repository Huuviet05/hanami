"use client";
import { useI18n } from "@/i18n/client";
import { ActionForm, Submit } from "@/components/ui/action-form";
import { submit } from "@/features/content/study";
import type { Attempt } from "./model";

export function Quiz({
  lesson,
  id,
  disabled,
  selected = {},
  onPosition,
}: {
  lesson: Attempt;
  id: string;
  disabled: boolean;
  selected?: Record<string, string>;
  onPosition: (index: number, key: string) => void;
}) {
  const tr = useI18n();
  return (
    <ActionForm action={submit.bind(null, id)} className="grid gap-6">
      {lesson.questions.map((q, i) => (
        <fieldset className="surface grid min-w-0 gap-3 p-5" key={q.id} id={"question-" + i}>
          <legend className="sr-only">{tr("Câu")} {i + 1}</legend>
          <p className="mb-2 font-semibold">
            {i + 1}. {q.prompt}
          </p>
          {q.prompt_ja && !q.prompt.includes(q.prompt_ja) && <p lang="ja">{q.prompt_ja}</p>}
          {Object.entries(q.choices).map(([key, value]) => (
            <label key={key}>
              <input
                type="radio"
                className="size-5 shrink-0 accent-primary"
                name={"q:" + q.id}
                value={key}
                required
                checked={(lesson.finished ? q.picked : selected[q.id]) === key}
                disabled={lesson.finished}
                onChange={() => onPosition(i, key)}
              />
              {key}. <span lang={/[ぁ-ヿ一-龯]/.test(value) ? "ja" : "vi"}>{value}</span>
            </label>
          ))}
          {lesson.finished && (
            <p>
              <b className={q.picked === q.answer ? "text-success" : "text-accent"}>
                {q.picked === q.answer ? tr("Đúng") : (tr("Sai · Đáp án") + " ") + q.answer}
              </b>{" "}
              · {q.note}
            </p>
          )}
        </fieldset>
      ))}
      {!lesson.finished && <Submit disabled={disabled}>{tr("Nộp bài")}</Submit>}
    </ActionForm>
  );
}
