"use client";
import { useI18n } from "@/i18n/client";
import type { LessonFile } from "../schema";

const stepOptions: { value: LessonFile["required_steps"][number]; label: string }[] = [
  { value: "read_dialogue", label: "Đọc đủ hội thoại" },
  { value: "open_word", label: "Mở nghĩa ít nhất một từ" },
  { value: "pass_quiz", label: "Đạt bài kiểm tra cuối bài" },
];

export function GeneralSection({
  lesson,
  isExisting,
  onChange,
}: {
  lesson: LessonFile;
  isExisting: boolean;
  onChange: (next: LessonFile) => void;
}) {
  const tr = useI18n();
  function toggleStep(step: LessonFile["required_steps"][number]) {
    const has = lesson.required_steps.includes(step);
    const nextSteps = has
      ? lesson.required_steps.filter((s) => s !== step)
      : [...lesson.required_steps, step];
    if (nextSteps.length === 0) return;
    onChange({ ...lesson, required_steps: nextSteps });
  }

  return (
    <section className="surface grid gap-5 p-5 sm:p-6" aria-label={tr("Thông tin chung")}>
      <h2>{tr("Thông tin chung")}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="setup-field">
          <span>{tr("Mã bài học")}</span>
          <input
            className="ops-input"
            value={lesson.id}
            disabled={isExisting}
            onChange={(e) => onChange({ ...lesson, id: e.target.value.trim() })}
            placeholder="LES-N5-002"
          />
        </label>
        <label className="setup-field">
          <span>{tr("Phiên bản (revision)")}</span>
          <input
            className="ops-input tabular"
            type="number"
            min={1}
            max={1000000}
            disabled={isExisting}
            value={lesson.revision}
            onChange={(e) => onChange({ ...lesson, revision: Math.max(1, Number(e.target.value) || 1) })}
          />
        </label>
        <label className="setup-field sm:col-span-2" id="field-title-vi">
          <span>{tr("Tên bài học (tiếng Việt)")}</span>
          <input
            className="ops-input"
            value={lesson.title_vi}
            onChange={(e) => onChange({ ...lesson, title_vi: e.target.value })}
            placeholder="Chào hỏi"
          />
        </label>
        <label className="setup-field">
          <span>{tr("Cấp độ JLPT")}</span>
          <select
            value={lesson.level}
            onChange={(e) => onChange({ ...lesson, level: e.target.value as LessonFile["level"] })}
          >
            {["N5", "N4", "N3", "N2", "N1"].map((lv) => (
              <option key={lv} value={lv}>
                {lv}
              </option>
            ))}
          </select>
        </label>
        <label className="setup-field">
          <span>{tr("Chủ đề")}</span>
          <input
            className="ops-input"
            value={lesson.topic ?? ""}
            onChange={(e) => onChange({ ...lesson, topic: e.target.value || undefined })}
            placeholder={tr("Giao tiếp")}
          />
        </label>
        <label className="setup-field sm:col-span-2">
          <span>{tr("Nguồn biên soạn")}</span>
          <input
            className="ops-input"
            value={lesson.source}
            onChange={(e) => onChange({ ...lesson, source: e.target.value })}
            placeholder="Tình huống tự biên soạn cho Hanami"
          />
        </label>
        <label className="setup-field" id="field-rights">
          <span>{tr("Quyền sử dụng")}</span>
          <select
            value={lesson.rights_status}
            onChange={(e) =>
              onChange({ ...lesson, rights_status: e.target.value as LessonFile["rights_status"] })
            }
          >
            <option value="pending_editor_review">{tr("Chờ xác nhận bản quyền")}</option>
            <option value="approved">{tr("Đã xác nhận quyền sử dụng")}</option>
          </select>
        </label>
        <label className="setup-field">
          <span>{tr("Bài khuyến nghị học trước (mã cách nhau dấu phẩy)")}</span>
          <input
            className="ops-input"
            value={(lesson.recommended_before ?? []).join(", ")}
            onChange={(e) => {
              const list = e.target.value
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)
                .slice(0, 10);
              onChange({ ...lesson, recommended_before: list.length ? list : undefined });
            }}
            placeholder="LES-N5-001"
          />
        </label>
      </div>

      <fieldset className="grid gap-2 border-t pt-4">
        <legend className="text-sm font-semibold">{tr("Bước học bắt buộc")}</legend>
        <div className="flex flex-wrap gap-4">
          {stepOptions.map((opt) => (
            <label key={opt.value} className="ops-check">
              <input
                type="checkbox"
                className="accent-primary"
                checked={lesson.required_steps.includes(opt.value)}
                onChange={() => toggleStep(opt.value)}
              />
              <span>{tr(opt.label)}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </section>
  );
}
