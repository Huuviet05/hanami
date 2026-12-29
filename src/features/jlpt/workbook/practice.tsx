import { useState, type ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { selfCheck } from "../answer-sheet";
import type { Workbook } from "./pack";
import { useDraft } from "./use-draft";
import type { Draft, Sync } from "../session/cloud";
import { plan, type Edition, type Subject } from "./plan";
import { AudioPlayer, Paper } from "./media";
import styles from "./workbook.module.css";

export function Practice({ book, year, subject, storageKey }: {
  book: Workbook; year: Edition; subject: Subject; storageKey: string;
}) {
  return (
    <AnswerPanel storageKey={storageKey} items={plan(year, subject)}
      submitSheet={() => book.submit(year, subject)}
      paper={({ item, review }) => (
        <Paper key={(review ? "review" : "practice") + item.group} {...{ book, year, item, subject, review }}/>
      )}
      audio={subject === "L" ? item => <AudioPlayer {...{ book, year, item }}/> : undefined}
    />
  );
}

type Question = { group: number; number: number; choices: number };
type Sheet = { key: number[] };

export function AnswerPanel<T extends Question, R extends Sheet>({ storageKey, items, submitSheet, paper, audio, sync, reload, setDirty }: {
  storageKey: string;
  items: T[];
  submitSheet: (sheet: Draft) => Promise<R>;
  sync?: Sync;
  reload?: () => void;
  setDirty?: (dirty: "clear" | "saving" | "failed") => void;
  paper: (view: {
    item: T; review?: R; mark: number; correct?: number; choose: (n: number) => void;
    locked: boolean;
  }) => ReactNode;
  audio?: (item: T) => ReactNode;
}) {
  const tr = useI18n();
  const { draft, persist, state } = useDraft(storageKey, items, sync, setDirty);
  const [review, setReview] = useState<R>();
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState(false);
  const { marks, at } = draft;
  const item = items[at];
  const total = marks.length;
  const filled = marks.filter(Boolean).length;
  const result = review && selfCheck(marks, review.key);

  function update(at: number, marks = draft.marks) {
    if (checking) return;
    void persist({ at, marks });
  }

  function choose(value: number) {
    if (checking || review || value < 1 || value > item.choices) return;
    update(at, marks.map((m, i) => i !== at ? m : m === value ? 0 : value));
  }

  function move(position: number) {
    update(position);
    const desk = document.getElementById("n3-sheet");
    if (desk && (desk.getBoundingClientRect().top < 78 || window.matchMedia("(max-width: 850px)").matches)) {
      desk.scrollIntoView({ block: "start" });
    }
  }

  async function submit() {
    if (checking || review) return;
    if (filled < total && !window.confirm(tr("Còn {0} câu trống. Nộp phần này để xem đáp án?", total - filled))) return;
    setChecking(true);
    setError(false);
    try { setReview(await submitSheet(draft)); }
    catch { setError(true); }
    finally { setChecking(false); }
  }

  const status = (i: number) => {
    if (!marks[i]) return tr("Chưa trả lời");
    if (!review) return tr("Đã chọn {0}", marks[i]);
    return review.key[i] === marks[i] ? tr("Đúng") : tr("Sai");
  };
  function retry() {
    if (!window.confirm(tr("Xóa lựa chọn và làm lại phần này?"))) return;
    setReview(undefined);
    update(0, items.map(() => 0));
  }

  return (
    <>
      <div className={styles.desk} id="n3-sheet">
        {paper({ item, review, mark: marks[at], correct: review?.key[at], choose, locked: checking || !!review })}
        <div className={styles.sheet}>
          <div className={styles.navigation}>
            <Button variant="outline" size="icon" aria-label={tr("Câu trước")} disabled={!at || checking}
              onClick={() => move(at - 1)}><ChevronLeft/></Button>
            <strong aria-live="polite">{tr("Nhóm {0}", item.group)} · {tr("Câu {0}", item.number)}</strong>
            <Button variant="outline" size="icon" aria-label={tr("Câu tiếp theo")} disabled={at === total - 1 || checking}
              onClick={() => move(at + 1)}><ChevronRight/></Button>
          </div>
          {audio?.(item)}
          {review && result ? (
            <div role="status" className={styles.review}>
              <strong>{status(at)}{marks[at] ? " (" + marks[at] + ")" : ""} · {tr("Đáp án {0}", review.key[at])}</strong>
              <p>{tr("Đúng {0}/{1} câu", result.correct, total)} · {tr("Sai {0} · Bỏ trống {1}", result.wrong, result.blank)}</p>
              <small>{tr("Đây là kết quả tự đối chiếu, không quy đổi sang điểm JLPT.")}</small>
            </div>
          ) : (
            <div className={styles.choices} role="group" aria-label={tr("Phiếu trả lời")}>
              {Array.from({ length: item.choices }, (_, i) => i + 1).map(n => (
                <button key={n} aria-pressed={marks[at] === n} disabled={checking}
                  aria-label={tr("Câu {0} · Chọn {1}", item.number, n)}
                  onClick={() => choose(n)}>{n}</button>
              ))}
            </div>
          )}
          <div className={styles.actions}>
            <span>{tr("Đã chọn {0}/{1} câu", filled, total)}</span>
            {review
              ? <Button variant="outline" size="small" onClick={retry}><RotateCcw/>{tr("Làm lại")}</Button>
              : <Button size="small" onClick={submit} disabled={checking}>{tr("Nộp phần này")}</Button>}
          </div>
          {sync && (
            <div className="text-sm text-muted" role={state === "failed" || state === "conflict" ? "alert" : "status"}>
              {state === "saving" ? tr("Đang lưu…") : state === "failed" ? (
                <>{tr("Chưa lưu được. Giữ trang này mở và thử lại.")} <Button variant="outline" onClick={() => void persist(draft)}>{tr("Lưu lại")}</Button></>
              ) : state === "conflict" ? (
                <>{tr("Thiết bị khác đã lưu bản mới hơn. Lựa chọn trên trang này chưa được lưu.")} <Button variant="outline" onClick={reload}>{tr("Tải bản mới")}</Button></>
              ) : state === "saved" || sync.initial ? tr("Đã lưu vào tài khoản") : tr("Tự lưu theo tài khoản")}
            </div>
          )}
          {error && <p role="alert">{sync ? tr("Chưa chấm được bài. Hãy thử lại.") : tr("Không đọc được đáp án. Hãy mở lại gói đề nguyên gốc.")}</p>}
          {!sync && state === "failed" && <p role="alert">{tr("Không lưu được trên máy. Đổi phần hoặc tải lại sẽ mất lựa chọn mới.")}</p>}
        </div>
        <section className={styles.overview} aria-label={tr("Danh sách câu hỏi")}>
          {Array.from(new Set(items.map(i => i.group))).map(group => (
            <div key={group}>
              <h3>{tr("Nhóm {0}", group)}</h3>
              <div className={styles.numbers}>
                {items.map((row, i) => row.group !== group ? null : (
                  <button key={i} aria-current={at === i ? "step" : undefined} disabled={checking}
                    aria-label={tr("Nhóm {0}", group) + " · " + tr("Câu {0}", row.number) + " · " + status(i)}
                    data-state={!marks[i] ? "blank" : !review ? "chosen" : marks[i] === review.key[i] ? "right" : "wrong"}
                    onClick={() => move(i)}>
                    {row.number}
                    {marks[i] > 0 && (review && marks[i] !== review.key[i] ? <X size={13}/> : <Check size={13}/>)}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>
      </div>
      {!sync && <p className="mt-4 text-sm text-muted">{tr("Chỉ lưu lựa chọn và vị trí câu trên trình duyệt này. Mở lại phần đã làm và nộp để xem kết quả.")}</p>}
    </>
  );
}
