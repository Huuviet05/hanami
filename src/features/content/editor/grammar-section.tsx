"use client";
import { useI18n } from "@/i18n/client";
import { useState } from "react";
import { Library, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LessonFile } from "../schema";
import type { ContentItem } from "../shared/types";
import { LibraryPickerDialog } from "./library-picker-dialog";

export function GrammarSection({
  lesson,
  onChange,
  onLinkItems,
}: {
  lesson: LessonFile;
  onChange: (next: LessonFile) => void;
  onLinkItems?: (items: ContentItem[]) => void;
}) {
  const tr = useI18n();
  const items = lesson.grammar;
  const [pickerOpen, setPickerOpen] = useState(false);

  function handlePicked(picked: ContentItem[]) {
    const added = picked
      .filter((p) => !items.some((g) => g.id === p.code))
      .map((p) => ({
        id: p.code,
        pattern: p.primary_text,
        explanation_vi: p.meaning_vi || "—",
        formula: String(p.data?.formula ?? p.reading_text ?? ""),
        context_vi: String(p.data?.context_vi ?? ""),
        note_vi: String(p.data?.note_vi ?? ""),
        example_ja: String(p.data?.example_ja ?? ""),
        example_vi: String(p.data?.example_vi ?? ""),
      }));
    if (added.length > 0) {
      onChange({ ...lesson, grammar: [...items, ...added] });
      onLinkItems?.(picked);
    }
  }

  function patch(index: number, next: Partial<LessonFile["grammar"][number]>) {
    onChange({
      ...lesson,
      grammar: items.map((g, i) => (i === index ? { ...g, ...next } : g)),
    });
  }

  function add() {
    let seq = items.length + 1;
    let id = `g-${String(seq).padStart(2, "0")}`;
    while (items.some((g) => g.id === id)) {
      seq += 1;
      id = `g-${String(seq).padStart(2, "0")}`;
    }
    onChange({
      ...lesson,
      grammar: [
        ...items,
        {
          id,
          pattern: "",
          explanation_vi: "",
          formula: "",
          context_vi: "",
          note_vi: "",
          example_ja: "",
          example_vi: "",
        },
      ],
    });
  }

  return (
    <section className="grid gap-4" aria-label={tr("Ngữ pháp")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2>{tr("Ngữ pháp (")}{items.length})</h2>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="small" onClick={() => setPickerOpen(true)}>
            <Library size={15} /> {tr("Chọn từ Kho học liệu")}
          </Button>
          <Button type="button" variant="soft" size="small" onClick={add}>
            <Plus size={16} /> {tr("Thêm mẫu ngữ pháp")}
          </Button>
        </div>
      </div>
      <LibraryPickerDialog
        open={pickerOpen}
        type="grammar"
        existingCodes={new Set(items.map((g) => g.id))}
        onClose={() => setPickerOpen(false)}
        onPick={handlePicked}
      />
      <p className="text-sm text-muted">
        {tr("Khi xuất bản, mỗi mẫu bắt buộc đủ 5 trường: công thức, ngữ cảnh, lưu ý, ví dụ tiếng Nhật và ví dụ tiếng Việt.")}
      </p>
      {items.map((g, i) => (
        <article key={`${g.id}-${i}`} id={`grammar-${g.id}`} className="surface grid gap-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
            <strong className="tabular">{g.id || tr("Mẫu {0}", i + 1)}</strong>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={tr("Xóa mẫu {0}", g.id)}
              onClick={() => onChange({ ...lesson, grammar: items.filter((_, j) => j !== i) })}
            >
              <Trash2 size={15} className="text-accent" />
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="setup-field">
              <span>{tr("Mã mẫu ngữ pháp")}</span>
              <input
                className="ops-input"
                value={g.id}
                onChange={(e) => patch(i, { id: e.target.value.trim() })}
              />
            </label>
            <label className="setup-field">
              <span>{tr("Mẫu câu (pattern)")}</span>
              <input
                lang="ja"
                className="ops-input"
                value={g.pattern}
                onChange={(e) => patch(i, { pattern: e.target.value })}
              />
            </label>
            <label className="setup-field sm:col-span-2">
              <span>{tr("Giải thích tiếng Việt")}</span>
              <textarea
                className="ops-textarea"
                rows={2}
                value={g.explanation_vi}
                onChange={(e) => patch(i, { explanation_vi: e.target.value })}
              />
            </label>
            <label className="setup-field sm:col-span-2">
              <span>{tr("Công thức (bắt buộc khi xuất bản)")}</span>
              <input
                className="ops-input"
                value={g.formula ?? ""}
                onChange={(e) => patch(i, { formula: e.target.value || undefined })}
              />
            </label>
            <label className="setup-field">
              <span>{tr("Ngữ cảnh sử dụng (bắt buộc)")}</span>
              <textarea
                className="ops-textarea"
                rows={2}
                value={g.context_vi ?? ""}
                onChange={(e) => patch(i, { context_vi: e.target.value || undefined })}
              />
            </label>
            <label className="setup-field">
              <span>{tr("Lưu ý (bắt buộc)")}</span>
              <textarea
                className="ops-textarea"
                rows={2}
                value={g.note_vi ?? ""}
                onChange={(e) => patch(i, { note_vi: e.target.value || undefined })}
              />
            </label>
            <label className="setup-field">
              <span>{tr("Ví dụ tiếng Nhật (bắt buộc)")}</span>
              <input
                lang="ja"
                className="ops-input"
                value={g.example_ja ?? ""}
                onChange={(e) => patch(i, { example_ja: e.target.value || undefined })}
              />
            </label>
            <label className="setup-field">
              <span>{tr("Dịch ví dụ tiếng Việt (bắt buộc)")}</span>
              <input
                className="ops-input"
                value={g.example_vi ?? ""}
                onChange={(e) => patch(i, { example_vi: e.target.value || undefined })}
              />
            </label>
          </div>
        </article>
      ))}
    </section>
  );
}
