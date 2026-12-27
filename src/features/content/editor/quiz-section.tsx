"use client";
import { useI18n } from "@/i18n/client";
import { useState } from "react";
import { Library, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LessonFile } from "../schema";
import type { CmsAsset } from "../cms-types";
import type { ContentItem } from "../shared/types";
import { LibraryPickerDialog } from "./library-picker-dialog";

const choiceLetters = ["A", "B", "C", "D"];

export function QuizSection({
  lesson,
  audioAssets,
  mediaAssets,
  onChange,
  onLinkItems,
}: {
  lesson: LessonFile;
  audioAssets: CmsAsset[];
  mediaAssets: CmsAsset[];
  onChange: (next: LessonFile) => void;
  onLinkItems?: (items: ContentItem[]) => void;
}) {
  const tr = useI18n();
  const { quiz } = lesson;
  const [pickerOpen, setPickerOpen] = useState(false);

  function handlePicked(picked: ContentItem[]) {
    const added = picked
      .filter((p) => !quiz.questions.some((q) => q.id === p.code))
      .map((p) => {
        const d = p.data ?? {};
        const choices = (d.choices as Record<string, string> | undefined) ?? { A: "A", B: "B" };
        const rawGroup = String(d.jlpt_group ?? "vocab");
        const jlpt_group =
          rawGroup === "grammar" || rawGroup === "reading" || rawGroup === "listening" ? rawGroup : "vocab";
        return {
          id: p.code,
          level: p.level,
          skill: String(d.skill ?? "vocab"),
          jlpt_group: jlpt_group as "vocab" | "grammar" | "reading" | "listening",
          topic: p.topic,
          type: "single_choice" as const,
          prompt: p.primary_text,
          ...(p.reading_text ? { prompt_ja: p.reading_text } : {}),
          ...(p.audio_asset_id ? { audio_asset_id: p.audio_asset_id } : {}),
          ...(p.image_asset_id ? { image_asset_id: p.image_asset_id } : {}),
          choices,
          correct_option_id: String(d.correct_option_id ?? "A"),
          explanation_vi: String(d.explanation_vi ?? p.meaning_vi ?? "—"),
        };
      });
    if (added.length > 0) {
      patchQuiz({ questions: [...quiz.questions, ...added] });
      onLinkItems?.(picked);
    }
  }

  function patchQuiz(patch: Partial<LessonFile["quiz"]>) {
    onChange({ ...lesson, quiz: { ...quiz, ...patch } });
  }

  function patchQuestion(
    index: number,
    patch: Partial<LessonFile["quiz"]["questions"][number]>,
  ) {
    patchQuiz({
      questions: quiz.questions.map((q, i) => (i === index ? { ...q, ...patch } : q)),
    });
  }

  function addQuestion() {
    let seq = quiz.questions.length + 1;
    let id = `q-${String(seq).padStart(2, "0")}`;
    while (quiz.questions.some((q) => q.id === id)) {
      seq += 1;
      id = `q-${String(seq).padStart(2, "0")}`;
    }
    patchQuiz({
      questions: [
        ...quiz.questions,
        {
          id,
          level: lesson.level,
          skill: "vocab",
          jlpt_group: "vocab",
          topic: lesson.topic,
          type: "single_choice",
          prompt: "",
          choices: { A: "", B: "", C: "" },
          correct_option_id: "A",
          explanation_vi: "",
        },
      ],
    });
  }

  return (
    <section className="grid gap-4" aria-label={tr("Câu hỏi kiểm tra")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2>{tr("Câu hỏi kiểm tra (")}{quiz.questions.length})</h2>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="small" onClick={() => setPickerOpen(true)}>
            <Library size={15} /> {tr("Chọn từ Kho học liệu")}
          </Button>
          <Button type="button" variant="soft" size="small" onClick={addQuestion}>
            <Plus size={16} /> {tr("Thêm câu hỏi")}
          </Button>
        </div>
      </div>
      <LibraryPickerDialog
        open={pickerOpen}
        type="question"
        existingCodes={new Set(quiz.questions.map((q) => q.id))}
        onClose={() => setPickerOpen(false)}
        onPick={handlePicked}
      />

      <div className="surface grid gap-3 p-5 sm:grid-cols-2">
        <label className="setup-field">
          <span>{tr("Mã bộ câu hỏi")}</span>
          <input
            className="ops-input"
            value={quiz.id}
            onChange={(e) => patchQuiz({ id: e.target.value.trim() })}
          />
        </label>
        <label className="setup-field">
          <span>{tr("Số câu đúng tối thiểu để đạt")}</span>
          <input
            className="ops-input tabular"
            type="number"
            min={1}
            max={Math.max(1, quiz.questions.length)}
            value={quiz.pass_min_correct}
            onChange={(e) =>
              patchQuiz({
                pass_min_correct: Math.min(
                  Math.max(1, quiz.questions.length),
                  Math.max(1, Number(e.target.value) || 1),
                ),
              })
            }
          />
        </label>
      </div>

      {quiz.questions.map((q, i) => {
        const keys = Object.keys(q.choices).sort();
        return (
          <article key={`${q.id}-${i}`} id={`quiz-${q.id}`} className="surface grid gap-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
              <strong className="tabular">
                {tr("Câu")} {i + 1} · {q.id}
              </strong>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={quiz.questions.length <= 1}
                aria-label={tr("Xóa câu hỏi {0}", q.id)}
                onClick={() =>
                  patchQuiz({
                    questions: quiz.questions.filter((_, j) => j !== i),
                    pass_min_correct: Math.min(quiz.pass_min_correct, Math.max(1, quiz.questions.length - 1)),
                  })
                }
              >
                <Trash2 size={15} className="text-accent" />
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="setup-field">
                <span>{tr("Mã câu")}</span>
                <input
                  className="ops-input"
                  value={q.id}
                  onChange={(e) => patchQuestion(i, { id: e.target.value.trim() })}
                />
              </label>
              <label className="setup-field">
                <span>{tr("Kỹ năng")}</span>
                <input
                  className="ops-input"
                  value={q.skill}
                  onChange={(e) => patchQuestion(i, { skill: e.target.value.trim() })}
                />
              </label>
              <label className="setup-field">
                <span>{tr("Nhóm JLPT")}</span>
                <select
                  value={q.jlpt_group ?? "vocab"}
                  onChange={(e) =>
                    patchQuestion(i, {
                      jlpt_group: e.target.value as "vocab" | "grammar" | "reading" | "listening",
                    })
                  }
                >
                  <option value="vocab">{tr("Từ vựng")}</option>
                  <option value="grammar">{tr("Ngữ pháp")}</option>
                  <option value="reading">{tr("Đọc hiểu")}</option>
                  <option value="listening">{tr("Nghe hiểu")}</option>
                </select>
              </label>
              <label className="setup-field sm:col-span-3">
                <span>{tr("Câu hỏi (tiếng Việt)")}</span>
                <input
                  className="ops-input"
                  value={q.prompt}
                  onChange={(e) => patchQuestion(i, { prompt: e.target.value })}
                />
              </label>
              <label className="setup-field sm:col-span-3">
                <span>{tr("Ngữ liệu tiếng Nhật trong đề (tùy chọn)")}</span>
                <input
                  lang="ja"
                  className="ops-input"
                  value={q.prompt_ja ?? ""}
                  onChange={(e) => patchQuestion(i, { prompt_ja: e.target.value || undefined })}
                />
              </label>
              <label className="setup-field">
                <span>{tr("Liên kết từ vựng")}</span>
                <select
                  value={q.sense_id ?? ""}
                  onChange={(e) => patchQuestion(i, { sense_id: e.target.value || undefined })}
                >
                  <option value="">{tr("Không gắn")}</option>
                  {lesson.vocabulary.map((v) => (
                    <option key={v.sense_id} value={v.sense_id}>
                      {v.sense_id} · {v.surface}
                    </option>
                  ))}
                </select>
              </label>
              <label className="setup-field">
                <span>{tr("Âm thanh câu hỏi")}</span>
                <select
                  value={q.audio_asset_id ?? ""}
                  onChange={(e) => patchQuestion(i, { audio_asset_id: e.target.value || null })}
                >
                  <option value="">{tr("Không dùng")}</option>
                  {q.audio_asset_id && !audioAssets.some((a) => a.name === q.audio_asset_id) && (
                    <option value={q.audio_asset_id}>{q.audio_asset_id} {tr("(chưa có trong kho)")}</option>
                  )}
                  {audioAssets.map((a) => (
                    <option key={a.name} value={a.name}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="setup-field">
                <span>{tr("Hình ảnh câu hỏi")}</span>
                <select
                  value={q.image_asset_id ?? ""}
                  onChange={(e) => patchQuestion(i, { image_asset_id: e.target.value || null })}
                >
                  <option value="">{tr("Không dùng")}</option>
                  {q.image_asset_id && !mediaAssets.some((a) => a.name === q.image_asset_id) && (
                    <option value={q.image_asset_id}>{q.image_asset_id} {tr("(chưa có trong kho)")}</option>
                  )}
                  {mediaAssets.map((a) => (
                    <option key={a.name} value={a.name}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <fieldset className="grid gap-2 border-t pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <legend className="text-sm font-semibold">{tr("Phương án (chọn duy nhất 1 đáp án đúng)")}</legend>
                {keys.length < 4 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="small"
                    onClick={() => {
                      const nextKey = choiceLetters.find((l) => !keys.includes(l));
                      if (!nextKey) return;
                      patchQuestion(i, { choices: { ...q.choices, [nextKey]: "" } });
                    }}
                  >
                    <Plus size={14} /> {tr("Thêm phương án")}
                  </Button>
                )}
              </div>
              {keys.map((key) => (
                <div key={key} className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
                  <label className="ops-check min-w-14">
                    <input
                      type="radio"
                      name={`correct-${i}-${q.id}`}
                      checked={q.correct_option_id === key}
                      onChange={() => patchQuestion(i, { correct_option_id: key })}
                    />
                    <strong>{key}</strong>
                  </label>
                  <input
                    className="ops-input !mt-0"
                    value={q.choices[key]}
                    placeholder={tr("Nội dung phương án {0}", key)}
                    onChange={(e) =>
                      patchQuestion(i, { choices: { ...q.choices, [key]: e.target.value } })
                    }
                  />
                  {keys.length > 2 ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={tr("Xóa phương án {0}", key)}
                      onClick={() => {
                        const rest = { ...q.choices };
                        delete rest[key];
                        const remaining = Object.keys(rest).sort();
                        patchQuestion(i, {
                          choices: rest,
                          correct_option_id:
                            q.correct_option_id === key ? remaining[0] : q.correct_option_id,
                        });
                      }}
                    >
                      <Trash2 size={14} className="text-accent" />
                    </Button>
                  ) : (
                    <span className="w-11" aria-hidden="true" />
                  )}
                </div>
              ))}
            </fieldset>

            <label className="setup-field">
              <span>{tr("Giải thích đáp án (tiếng Việt)")}</span>
              <textarea
                className="ops-textarea"
                rows={2}
                value={q.explanation_vi}
                onChange={(e) => patchQuestion(i, { explanation_vi: e.target.value })}
              />
            </label>
          </article>
        );
      })}
    </section>
  );
}
