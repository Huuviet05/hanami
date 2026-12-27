"use client";
import { useI18n } from "@/i18n/client";
import { useState } from "react";
import { Library, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LessonFile } from "../schema";
import type { ContentItem } from "../shared/types";
import { LibraryPickerDialog } from "./library-picker-dialog";

export function VocabSection({
  lesson,
  onChange,
  onLinkItems,
}: {
  lesson: LessonFile;
  onChange: (next: LessonFile) => void;
  onLinkItems?: (items: ContentItem[]) => void;
}) {
  const tr = useI18n();
  const items = lesson.vocabulary;
  const [pickerOpen, setPickerOpen] = useState(false);

  function handlePicked(picked: ContentItem[]) {
    const added = picked
      .filter((p) => !items.some((v) => v.sense_id === p.code))
      .map((p) => ({
        sense_id: p.code,
        surface: p.primary_text,
        reading: p.reading_text || p.primary_text,
        gloss_vi: p.meaning_vi || "—",
        part_of_speech: String(p.data?.part_of_speech ?? p.subtype ?? "noun"),
        example_ja: String(p.data?.example_ja ?? p.primary_text),
        example_vi: String(p.data?.example_vi ?? p.meaning_vi ?? "—"),
      }));
    if (added.length > 0) {
      onChange({ ...lesson, vocabulary: [...items, ...added] });
      onLinkItems?.(picked);
    }
  }

  function patch(index: number, next: Partial<LessonFile["vocabulary"][number]>) {
    onChange({
      ...lesson,
      vocabulary: items.map((v, i) => (i === index ? { ...v, ...next } : v)),
    });
  }

  function add() {
    let seq = items.length + 1;
    let sense_id = `w-${String(seq).padStart(2, "0")}`;
    while (items.some((v) => v.sense_id === sense_id)) {
      seq += 1;
      sense_id = `w-${String(seq).padStart(2, "0")}`;
    }
    onChange({
      ...lesson,
      vocabulary: [
        ...items,
        {
          sense_id,
          surface: "",
          reading: "",
          gloss_vi: "",
          part_of_speech: "noun",
          example_ja: "",
          example_vi: "",
        },
      ],
    });
  }

  return (
    <section className="grid gap-4" aria-label={tr("Từ vựng")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2>{tr("Từ vựng (")}{items.length})</h2>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="small" onClick={() => setPickerOpen(true)}>
            <Library size={15} /> {tr("Chọn từ Kho học liệu")}
          </Button>
          <Button type="button" variant="soft" size="small" onClick={add}>
            <Plus size={16} /> {tr("Thêm từ vựng")}
          </Button>
        </div>
      </div>
      <LibraryPickerDialog
        open={pickerOpen}
        type="vocabulary"
        existingCodes={new Set(items.map((v) => v.sense_id))}
        onClose={() => setPickerOpen(false)}
        onPick={handlePicked}
      />
      {items.map((v, i) => (
        <article key={`${v.sense_id}-${i}`} id={`vocab-${v.sense_id}`} className="surface grid gap-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
            <strong className="tabular">{v.sense_id || tr("Từ {0}", i + 1)}</strong>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={items.length <= 1}
              aria-label={tr("Xóa từ {0}", v.sense_id)}
              onClick={() => onChange({ ...lesson, vocabulary: items.filter((_, j) => j !== i) })}
            >
              <Trash2 size={15} className="text-accent" />
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="setup-field">
              <span>{tr("Mã nghĩa (sense_id)")}</span>
              <input
                className="ops-input"
                value={v.sense_id}
                onChange={(e) => patch(i, { sense_id: e.target.value.trim() })}
              />
            </label>
            <label className="setup-field">
              <span>{tr("Loại từ")}</span>
              <input
                className="ops-input"
                value={v.part_of_speech}
                placeholder="noun / verb / expression"
                onChange={(e) => patch(i, { part_of_speech: e.target.value })}
              />
            </label>
            <label className="setup-field">
              <span>{tr("Mặt chữ (Nhật)")}</span>
              <input
                lang="ja"
                className="ops-input text-lg"
                value={v.surface}
                onChange={(e) => patch(i, { surface: e.target.value })}
              />
            </label>
            <label className="setup-field">
              <span>{tr("Cách đọc (kana / furigana)")}</span>
              <input
                lang="ja"
                className="ops-input"
                value={v.reading}
                placeholder="みず"
                onChange={(e) => patch(i, { reading: e.target.value })}
              />
            </label>
            <label className="setup-field sm:col-span-2">
              <span>{tr("Nghĩa tiếng Việt theo ngữ cảnh")}</span>
              <input
                className="ops-input"
                value={v.gloss_vi}
                onChange={(e) => patch(i, { gloss_vi: e.target.value })}
              />
            </label>
            <label className="setup-field">
              <span>{tr("Ví dụ tiếng Nhật")}</span>
              <input
                lang="ja"
                className="ops-input"
                value={v.example_ja}
                onChange={(e) => patch(i, { example_ja: e.target.value })}
              />
            </label>
            <label className="setup-field">
              <span>{tr("Dịch ví dụ tiếng Việt")}</span>
              <input
                className="ops-input"
                value={v.example_vi}
                onChange={(e) => patch(i, { example_vi: e.target.value })}
              />
            </label>
          </div>
        </article>
      ))}
    </section>
  );
}
