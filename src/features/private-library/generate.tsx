"use client";

import { serviceErrorKey } from "../../i18n/service-errors";
import { useI18n } from "@/i18n/client";
import { libraryFeedback } from "./feedback";
import { useEffect, useRef, useState } from "react";
import { Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { fromLibrary, translateMissing } from "./local-ai";
import { time, checkTrack, type Cue } from "./captions";
import { send } from "./client";
import type { Source } from "./model";
import { localNotice } from "./importer";

export function Generate({
  source,
  accept,
  pause,
}: {
  source: Source;
  accept: (rows: Cue[]) => void;
  pause: () => void;
}) {
  const tr = useI18n();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Cue[]>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const job = useRef<AbortController | null>(null);
  useEffect(() => () => job.current?.abort(), []);
  if (source.cues.length && source.cues.every((c) => c.vi)) return null;
  const title = source.cues.length ? tr("Dịch câu còn thiếu") : tr("Tạo phụ đề tự động");
  async function run(save: boolean) {
    if (job.current) return;
    const controller = new AbortController();
    job.current = controller;
    const task = { signal: controller.signal, status: setStatus };
    setBusy(true);
    setError("");
    try {
      if (save && draft) {
        setStatus("Đang lưu…");
        await send({ action: "edit", id: source.id, version: source.version, cues: draft }, task.signal);
        accept(draft);
        setOpen(false);
      } else {
        const rows = draft ?? (await fromLibrary(source, task));
        task.signal.throwIfAborted();
        if (!source.cues.length) setDraft(rows);
        const translated = await translateMissing(rows, task);
        task.signal.throwIfAborted();
        const warnings = checkTrack(translated, source.duration_ms);
        setDraft(translated);
        setStatus(warnings[0] ?? "Đã tạo xong. Kiểm tra trước khi lưu.");
      }
    } catch (e) {
      if (!task.signal.aborted) {
        setStatus("");
        setError(serviceErrorKey(e));
      }
    } finally {
      job.current = null;
      setBusy(false);
    }
  }
  return (
    <>
      <Button
        variant="soft"
        onClick={() => {
          pause();
          setOpen(true);
          setDraft(undefined);
          setError("");
          setStatus("");
        }}
      >
        <Languages />
        {title}
      </Button>
      {open && (
        <Dialog
          open
          title={title}
          description={tr("Chỉ điền phần còn thiếu. Câu và bản dịch bạn đã sửa được giữ nguyên.")}
          onClose={() => {
            if (!busy) setOpen(false);
          }}
        >
          <p className="text-sm leading-6 text-muted">{tr(localNotice)}</p>
          <p className="text-sm" role="status">
            {libraryFeedback(tr, status)}
          </p>
          {error && (
            <p role="alert" className="text-accent">
              {libraryFeedback(tr, error)}
            </p>
          )}
          {draft && (
            <ol className="max-h-60 divide-y overflow-auto">
              {draft.map((row) => (
                <li className="py-2" key={row.id}>
                  <span className="mr-2 text-xs text-muted">{time(row.start)}</span>
                  <span lang="ja">{row.ja}</span>
                  <p>{row.vi}</p>
                </li>
              ))}
            </ol>
          )}
          <div className="flex flex-wrap gap-2">
            {!busy && (!draft || error) && (
              <Button onClick={() => void run(false)}>{error ? tr("Thử lại") : tr("Đồng ý và bắt đầu")}</Button>
            )}
            {!busy && draft && <Button onClick={() => void run(true)}>{tr("Lưu phụ đề")}</Button>}
            <Button
              variant="outline"
              onClick={() => {
                job.current?.abort();
                setOpen(false);
              }}
            >
              {tr("Hủy")}
            </Button>
          </div>
        </Dialog>
      )}
    </>
  );
}
