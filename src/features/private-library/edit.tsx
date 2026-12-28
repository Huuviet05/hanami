"use client";

import { serviceErrorKey, UserFacingError } from "../../i18n/service-errors";
import { useI18n } from "@/i18n/client";
import { libraryFeedback } from "./feedback";
import { useState } from "react";
import { Play, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { checkTrack, milliseconds, time, type Cue } from "./captions";
import { linkedVideo } from "./transcript";
import { readCaptions, send } from "./client";
import type { Source } from "./model";

export function Edit({
  source,
  selected,
  preview,
  close,
  accept,
}: {
  source: Source;
  selected?: Cue;
  preview: (cue: Cue) => void;
  close: () => void;
  accept: (rows: Cue[]) => void;
}) {
  const tr = useI18n();
  const [draft, setDraft] = useState(source.cues);
  const [index, setIndex] = useState(
    Math.max(
      0,
      draft.findIndex((c) => c.id === selected?.id),
    ),
  );
  const [start, setStart] = useState(time(draft[index]?.start ?? 0));
  const [end, setEnd] = useState(time(draft[index]?.end ?? Math.min(3000, source.duration_ms)));
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const current = draft[index];
  function change(rows: Cue[], i: number) {
    setDraft(rows);
    setIndex(i);
    setMessage("");
    setConfirm(false);
    setStart(time(rows[i]?.start ?? 0));
    setEnd(time(rows[i]?.end ?? 0));
  }
  function update(value: Partial<Cue>) {
    setDraft(draft.map((row, i) => (i === index ? { ...row, ...value } : row)));
    setMessage("");
    setConfirm(false);
  }
  function add() {
    const from = draft.at(-1)?.end ?? 0;
    const after = Math.min(source.duration_ms, from + 3000);
    change(
      [
        ...draft,
        { id: crypto.randomUUID(), ja: "", vi: "", start: Math.min(from, Math.max(0, after - 1000)), end: after },
      ],
      draft.length,
    );
  }
  function verified() {
    if (!draft.length && source.kind === "text") throw new UserFacingError("Cần ít nhất một câu.");
    return checkTrack(draft, source.duration_ms);
  }
  async function save() {
    try {
      const warnings = verified();
      if (warnings.length && !confirm) {
        setMessage(warnings[0]);
        setConfirm(true);
        return;
      }
      setBusy(true);
      await send({ action: "edit", id: source.id, version: source.version, cues: draft });
      accept(draft);
    } catch (e) {
      setMessage(serviceErrorKey(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open
      title={tr("Chỉnh phụ đề")}
      description={(tr("Phiên bản") + " ") + source.version + " · " + time(source.duration_ms)}
      onClose={() => {
        if (!busy) close();
      }}
    >
      <fieldset className="private-fields grid min-w-0 gap-3" disabled={busy}>
        <label>
          {tr("Thay bằng SRT hoặc WebVTT")}
          <input
            type="file"
            accept=".srt,.vtt"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                const result = await readCaptions(file, source.duration_ms);
                change(result.rows, 0);
                setMessage(result.warnings[0] ?? "");
              } catch (e) {
                setMessage(serviceErrorKey(e));
              }
            }}
          />
        </label>
        {current && (
          <>
            <label>
              {tr("Câu đang sửa")}
              <select value={index} onChange={(e) => change(draft, Number(e.target.value))}>
                {draft.map((c, i) => (
                  <option key={c.id} value={i}>
                    {i + 1} · {c.ja.slice(0, 22)}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label>
                {tr("Bắt đầu")}
                <input
                  className="tabular-nums"
                  value={start}
                  onChange={(e) => {
                    setStart(e.target.value);
                    update({ start: milliseconds(e.target.value), manualTiming: true, estimated: undefined });
                  }}
                />
              </label>
              <label>
                {tr("Kết thúc")}
                <input
                  className="tabular-nums"
                  value={end}
                  onChange={(e) => {
                    setEnd(e.target.value);
                    update({ end: milliseconds(e.target.value), manualTiming: true, estimated: undefined });
                  }}
                />
              </label>
            </div>
            <label>
              {tr("Lời Nhật")}
              <textarea
                lang="ja"
                maxLength={500}
                value={current.ja}
                onChange={(e) => update({ ja: e.target.value, autoJa: false, readings: undefined })}
              />
            </label>
            <label>
              {tr("Dịch Việt")}
              <textarea
                maxLength={700}
                value={current.vi}
                onChange={(e) => update({ vi: e.target.value, autoVi: false })}
              />
            </label>
          </>
        )}
        <div className="flex flex-wrap gap-2">
          {current && (source.kind !== "text" || !!linkedVideo(source)) && (
            <Button
              variant="soft"
              onClick={() => {
                try {
                  const warnings = verified();
                  setMessage(warnings[0] ?? "");
                  preview(current);
                } catch (e) {
                  setMessage(serviceErrorKey(e));
                }
              }}
            >
              <Play />
              {tr("Nghe thử")}
            </Button>
          )}
          <Button variant="outline" onClick={add}>
            <Plus />
            {tr("Thêm câu")}
          </Button>
          {current && (
            <Button
              variant="ghost"
              aria-label={tr("Bỏ câu đang sửa")}
              onClick={() =>
                change(
                  draft.filter((_, i) => i !== index),
                  Math.max(0, index - 1),
                )
              }
            >
              <Trash2 />
            </Button>
          )}
        </div>
        <p className="text-sm leading-6 text-muted">
          {tr("Khi lưu phiên bản mới, các thẻ cũ giữ chữ và lịch ôn nhưng dừng phát đoạn cũ.")}
        </p>
        {message && (
          <p role="alert" className="text-sm text-accent">
            {libraryFeedback(tr, message)} {confirm && tr("Kiểm tra lại hoặc xác nhận giữ mốc.")}
          </p>
        )}
        <Button onClick={() => void save()}>
          {busy ? tr("Đang lưu…") : confirm ? tr("Xác nhận giữ mốc") : tr("Lưu phiên bản")}
        </Button>
      </fieldset>
    </Dialog>
  );
}
