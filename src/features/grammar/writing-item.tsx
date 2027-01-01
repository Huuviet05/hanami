"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { ArrowRight, Check, PenLine, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { type GrammarEntry } from "./model";
import { revealExample } from "./practice-answer";
import {
  canCompareSentence, parseWriting, submitWriting, writingKey, WRITING_LIMIT,
  type WritingPrompt, type WritingRecord,
} from "./practice-model";
import { ExampleSentence, GrammarFormula, SpeakJapaneseButton, spokenExample } from "./ui-parts";

type WritingProps = {
  prompt: WritingPrompt;
  owner?: string;
  show: boolean;
  last: boolean;
  onNext: (repeat: boolean) => void;
};

const subscribe = () => () => {};
const ready = () => true;
const onServer = () => false;
const focusComparison = (element: HTMLDivElement | null) => element?.focus();

export function WritingItem(props: WritingProps) {
  const tr = useI18n();
  const { prompt, show } = props;
  // Never hydrate a blank editor over a draft from the current browser.
  const mounted = useSyncExternalStore(subscribe, ready, onServer);
  return (
    <section className="grm-writing surface">
      <header className="grid gap-2">
        <p className="text-sm font-semibold text-accent">#{prompt.stt} · {tr("Viết bằng tiếng Nhật")}</p>
        <h2 className="text-xl font-bold leading-snug sm:text-2xl" lang="vi">{prompt.translation}</h2>
        <div className="grm-writing-pattern">
          <GrammarFormula entry={prompt} show={show} />
          <span className="text-sm text-muted" lang="vi">{prompt.meaning}</span>
        </div>
      </header>
      {mounted ? <Editor {...props} /> : <div className="min-h-52" role="status">{tr("Đang tải…")}</div>}
    </section>
  );
}

function loadRecord(key: string) {
  try {
    return { record: parseWriting(localStorage.getItem(key)), failed: false };
  } catch {
    return { record: parseWriting(null), failed: true };
  }
}

function Editor({ prompt, owner, show, last, onNext }: WritingProps) {
  const tr = useI18n();
  const key = writingKey(owner, prompt.id);
  const [{ record, failed }, setState] = useState(() => loadRecord(key));
  const [sample, setSample] = useState<GrammarEntry | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const composing = useRef(false);
  const pending = useRef(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const invalid = !canCompareSentence(record.draft);
  const hasText = Boolean(record.draft || record.first);
  const revised = record.latest !== record.first;

  function save(next: WritingRecord) {
    try {
      if (next.draft || next.first) localStorage.setItem(key, JSON.stringify(next));
      else localStorage.removeItem(key);
      setState({ record: next, failed: false });
    } catch {
      setState({ record: next, failed: true });
    }
  }

  async function compare() {
    if (composing.current || pending.current || invalid || sample || confirm) return;
    pending.current = true;
    setLoading(true);
    setError(false);
    try {
      // Only the public pattern ID leaves the device. Open sentences are not graded.
      const entry = await revealExample(prompt.id);
      if (entry?.id !== prompt.id) throw new Error("example");
      save(submitWriting(record));
      setSample(entry);
    } catch {
      setError(true);
    } finally {
      pending.current = false;
      setLoading(false);
    }
  }

  function edit() {
    setSample(null);
    setConfirm(false);
    requestAnimationFrame(() => field.current?.focus());
  }

  return (
    <>
      {sample ? (
        <div className="grm-trans-reveal grid gap-4">
          <div className="grm-writing-compare" role="status" tabIndex={-1} ref={focusComparison}>
            {revised && <div>
              <h3>{tr("Câu đầu tiên")}</h3>
              <p lang="ja">{record.first}</p>
            </div>}
            <div>
              <h3>{revised ? tr("Bản sửa mới nhất") : tr("Câu bạn viết")}</h3>
              <p lang="ja">{record.latest}</p>
            </div>
            <div className="grm-writing-sample">
              <div className="flex items-center justify-between gap-2">
                <h3>{tr("Câu mẫu")}</h3>
                <SpeakJapaneseButton text={spokenExample(sample.sentence)} />
              </div>
              <ExampleSentence parts={sample.sentence} show={show} />
            </div>
          </div>
          <p className="text-sm leading-6 text-muted">
            <strong>{tr("Chờ phản hồi")}</strong> · {tr("Bạn tự đối chiếu với câu mẫu. Bài viết chưa được gửi cho giáo viên.")}
          </p>
          <div className="grm-writing-actions">
            <Button variant="ghost" onClick={edit}><PenLine aria-hidden="true" />{tr("Viết lại")}</Button>
            <Button variant="outline" onClick={() => onNext(true)}><RotateCcw aria-hidden="true" />{tr("Ôn lại cuối lượt")}</Button>
            <Button onClick={() => onNext(false)}>{last ? tr("Xem tổng kết") : tr("Câu tiếp theo")}<ArrowRight aria-hidden="true" /></Button>
          </div>
        </div>
      ) : (
        <div className="grid min-w-0 gap-3">
          <div className="flex items-center justify-between gap-2 text-sm">
            <label htmlFor="grm-writing" className="font-semibold">{tr("Câu bạn viết")}</label>
            <span className="tabular text-muted">{record.draft.length}/{WRITING_LIMIT}</span>
          </div>
          <textarea id="grm-writing" ref={field} className="grm-paper" lang="ja" rows={3}
            value={record.draft} maxLength={WRITING_LIMIT} readOnly={loading || confirm}
            autoComplete="off" spellCheck={false} aria-describedby="grm-writing-tip"
            onChange={event => {
              save({ ...record, draft: event.target.value });
              setError(false);
            }}
            onCompositionStart={() => { composing.current = true; }}
            onCompositionEnd={() => { composing.current = false; }}
            onKeyDown={event => {
              if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey) || event.nativeEvent.isComposing
                || composing.current || event.keyCode === 229 || event.repeat) return;
              event.preventDefault();
              void compare();
            }} />
          <p className="text-sm leading-6 text-muted" id="grm-writing-tip" hidden={!invalid}>
            {record.draft.trim() && invalid ? tr("Hãy nhập câu bằng tiếng Nhật.")
              : tr("Dùng mẫu trên để diễn đạt ý đã cho. Bạn có thể viết theo cách riêng.")}
          </p>
          {record.first && <details className="grm-history">
            <summary>{tr("Xem bài đã viết")}</summary>
            <p>{tr("Câu đầu tiên")}</p><p lang="ja">{record.first}</p>
            {revised && <><p>{tr("Bản sửa mới nhất")}</p><p lang="ja">{record.latest}</p></>}
          </details>}
          {error && <p role="alert" className="text-sm text-accent">{tr("Chưa tải được nội dung. Hãy thử lại.")}</p>}
          {confirm ? (
            <div className="grm-writing-actions">
              <p className="flex-1 basis-52 text-sm">{tr("Xóa bản nháp và các bản đã viết cho câu này?")}</p>
              <Button variant="outline" onClick={edit}>{tr("Hủy")}</Button>
              <Button onClick={() => { save(parseWriting(null)); setError(false); edit(); }}>{tr("Xóa bài viết")}</Button>
            </div>
          ) : (
            <div className="grm-writing-actions">
              {!failed && <p className="flex flex-1 basis-48 items-center gap-2 text-sm text-muted" role="status">
                {hasText && <Check size={16} className="shrink-0 text-success" aria-hidden="true" />}
                {hasText ? tr("Đã lưu trên trình duyệt này") : tr("Bản nháp chỉ lưu trên trình duyệt này.")}
              </p>}
              {hasText && <Button variant="ghost" size="icon" aria-label={tr("Xóa bài viết")} disabled={loading}
                onClick={() => setConfirm(true)}><Trash2 aria-hidden="true" /></Button>}
              <Button disabled={invalid || loading} onClick={() => void compare()}>
                {loading ? tr("Đang tải…") : tr("Nộp và đối chiếu")}<ArrowRight aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>
      )}
      {failed && <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-accent" role="alert">
        <span>{tr("Chưa lưu được thay đổi. Hãy sao chép câu trước khi rời trang.")}</span>
        <Button size="small" variant="outline" onClick={() => save(record)}>{tr("Thử lại")}</Button>
      </div>}
    </>
  );
}
