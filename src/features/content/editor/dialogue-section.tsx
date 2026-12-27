"use client";
import { useI18n } from "@/i18n/client";
import { useState } from "react";
import { ArrowDown, ArrowUp, Library, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LessonFile } from "../schema";
import type { CmsAsset } from "../cms-types";
import type { ContentItem } from "../shared/types";
import { LibraryPickerDialog } from "./library-picker-dialog";

export function DialogueSection({
  lesson,
  audioAssets,
  onChange,
  onLinkItems,
}: {
  lesson: LessonFile;
  audioAssets: CmsAsset[];
  onChange: (next: LessonFile) => void;
  onLinkItems?: (items: ContentItem[]) => void;
}) {
  const tr = useI18n();
  const lines = lesson.dialogue;
  const [pickerOpen, setPickerOpen] = useState(false);

  function handlePicked(picked: ContentItem[]) {
    const added = picked
      .filter((p) => !lines.some((l) => l.id === p.code))
      .map((p) => ({
        id: p.code,
        speaker_vi: String(p.data?.speaker_vi ?? tr("Nhân vật")),
        ja: p.primary_text,
        vi: p.meaning_vi || "—",
        audio_asset_id: p.audio_asset_id ?? null,
        terms: [],
      }));
    if (added.length > 0) {
      onChange({ ...lesson, dialogue: [...lines, ...added] });
      onLinkItems?.(picked);
    }
  }

  function patchLine(index: number, patch: Partial<LessonFile["dialogue"][number]>) {
    onChange({
      ...lesson,
      dialogue: lines.map((l, i) => (i === index ? { ...l, ...patch } : l)),
    });
  }

  function moveLine(index: number, delta: -1 | 1) {
    const dest = index + delta;
    if (dest < 0 || dest >= lines.length) return;
    const copy = [...lines];
    const [item] = copy.splice(index, 1);
    copy.splice(dest, 0, item);
    onChange({ ...lesson, dialogue: copy });
  }

  function addLine() {
    const nextNum = lines.length + 1;
    let id = `s-${String(nextNum).padStart(2, "0")}`;
    let seq = nextNum;
    while (lines.some((l) => l.id === id)) {
      seq += 1;
      id = `s-${String(seq).padStart(2, "0")}`;
    }
    onChange({
      ...lesson,
      dialogue: [
        ...lines,
        { id, speaker_vi: "Nhân vật A", ja: "はい。", vi: "Vâng.", audio_asset_id: null, terms: [] },
      ],
    });
  }

  function removeLine(index: number) {
    if (lines.length <= 1) return;
    onChange({ ...lesson, dialogue: lines.filter((_, i) => i !== index) });
  }

  function addTerm(lineIdx: number) {
    const fallbackSense = lesson.vocabulary[0]?.sense_id ?? "";
    if (!fallbackSense) return;
    const line = lines[lineIdx];
    patchLine(lineIdx, {
      terms: [...line.terms, { surface: "", sense_id: fallbackSense }],
    });
  }

  return (
    <section className="grid gap-4" aria-label={tr("Hội thoại")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2>{tr("Hội thoại (")}{lines.length})</h2>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="small" onClick={() => setPickerOpen(true)}>
            <Library size={15} /> {tr("Chọn từ Kho học liệu")}
          </Button>
          <Button type="button" variant="soft" size="small" onClick={addLine}>
            <Plus size={16} /> {tr("Thêm câu thoại")}
          </Button>
        </div>
      </div>
      <LibraryPickerDialog
        open={pickerOpen}
        type="dialogue"
        existingCodes={new Set(lines.map((l) => l.id))}
        onClose={() => setPickerOpen(false)}
        onPick={handlePicked}
      />

      {lines.map((line, i) => (
        <article key={`${line.id}-${i}`} id={`dialogue-${line.id}`} className="surface grid gap-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            <strong className="tabular">
              {tr("Câu")} {i + 1} · {line.id}
            </strong>
            <div className="flex flex-wrap gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={tr("Đưa câu {0} lên", line.id)}
                disabled={i === 0}
                onClick={() => moveLine(i, -1)}
              >
                <ArrowUp size={16} />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={tr("Đưa câu {0} xuống", line.id)}
                disabled={i === lines.length - 1}
                onClick={() => moveLine(i, 1)}
              >
                <ArrowDown size={16} />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={tr("Xóa câu {0}", line.id)}
                disabled={lines.length <= 1}
                onClick={() => removeLine(i)}
              >
                <Trash2 size={16} className="text-accent" />
              </Button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="setup-field">
              <span>{tr("Mã câu")}</span>
              <input
                className="ops-input"
                value={line.id}
                onChange={(e) => patchLine(i, { id: e.target.value.trim() })}
              />
            </label>
            <label className="setup-field">
              <span>{tr("Vai thoại")}</span>
              <input
                className="ops-input"
                value={line.speaker_vi}
                onChange={(e) => patchLine(i, { speaker_vi: e.target.value })}
              />
            </label>
            <label className="setup-field sm:col-span-2">
              <span>{tr("Lời thoại tiếng Nhật")}</span>
              <input
                lang="ja"
                className="ops-input text-lg"
                value={line.ja}
                onChange={(e) => patchLine(i, { ja: e.target.value })}
              />
            </label>
            <label className="setup-field sm:col-span-2">
              <span>{tr("Bản dịch tiếng Việt")}</span>
              <input
                className="ops-input"
                value={line.vi}
                onChange={(e) => patchLine(i, { vi: e.target.value })}
              />
            </label>
            <label className="setup-field sm:col-span-2">
              <span>{tr("Tệp âm thanh (bucket lesson-audio)")}</span>
              <select
                value={line.audio_asset_id ?? ""}
                onChange={(e) => patchLine(i, { audio_asset_id: e.target.value || null })}
              >
                <option value="">{tr("Chưa gắn bản thu")}</option>
                {line.audio_asset_id && !audioAssets.some((a) => a.name === line.audio_asset_id) && (
                  <option value={line.audio_asset_id}>{line.audio_asset_id} {tr("(chưa có trong kho)")}</option>
                )}
                {audioAssets.map((a) => (
                  <option key={a.name} value={a.name}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid gap-2 border-t pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold">{tr("Từ gắn trong câu (")}{line.terms.length})</span>
              <Button
                type="button"
                variant="outline"
                size="small"
                disabled={lesson.vocabulary.length === 0}
                onClick={() => addTerm(i)}
              >
                <Plus size={14} /> {tr("Gắn từ")}
              </Button>
            </div>
            {line.terms.map((term, tIdx) => (
              <div key={tIdx} className="grid gap-2 rounded-xl bg-soft p-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
                <label className="setup-field">
                  <span className="text-xs">{tr("Mặt chữ xuất hiện")}</span>
                  <input
                    lang="ja"
                    className="ops-input"
                    value={term.surface}
                    onChange={(e) =>
                      patchLine(i, {
                        terms: line.terms.map((t, j) => (j === tIdx ? { ...t, surface: e.target.value } : t)),
                      })
                    }
                  />
                </label>
                <label className="setup-field">
                  <span className="text-xs">{tr("Liên kết sense_id")}</span>
                  <select
                    value={term.sense_id}
                    onChange={(e) =>
                      patchLine(i, {
                        terms: line.terms.map((t, j) => (j === tIdx ? { ...t, sense_id: e.target.value } : t)),
                      })
                    }
                  >
                    {lesson.vocabulary.map((v) => (
                      <option key={v.sense_id} value={v.sense_id}>
                        {v.sense_id} · {v.surface}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="setup-field">
                  <span className="text-xs">{tr("Cách đọc riêng (tùy chọn)")}</span>
                  <input
                    lang="ja"
                    className="ops-input"
                    value={term.reading ?? ""}
                    placeholder="vd: のみます"
                    onChange={(e) =>
                      patchLine(i, {
                        terms: line.terms.map((t, j) =>
                          j === tIdx ? { ...t, reading: e.target.value || undefined } : t,
                        ),
                      })
                    }
                  />
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="self-end"
                  aria-label={tr("Gỡ liên kết từ")}
                  onClick={() =>
                    patchLine(i, { terms: line.terms.filter((_, j) => j !== tIdx) })
                  }
                >
                  <Trash2 size={15} className="text-accent" />
                </Button>
              </div>
            ))}
          </div>
        </article>
      ))}
    </section>
  );
}
