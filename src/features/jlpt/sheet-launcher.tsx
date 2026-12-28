"use client";

import { useId, useRef, useState } from "react";
import { ClipboardList, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { jlptGroup, jlptGroupLabels, type JlptGroup } from "../quiz/model";
import { maxItems, parseKey, selfCheck } from "./answer-sheet";
import styles from "./sheet.module.css";

export function SheetLauncher({ title }: { title: string }) {
  const tr = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const label = useId();
  const [open, setOpen] = useState(false);
  const [marks, setMarks] = useState<number[]>([]);
  const [section, setSection] = useState<JlptGroup>("vocab");

  function close() {
    if (marks.some(Boolean) && !window.confirm(tr("Đóng phiếu và bỏ các câu đã chọn?"))) return;
    dialog.current?.close();
    setOpen(false);
    setMarks([]);
  }

  return (
    <>
      <Button className="mt-3 w-full" onClick={() => { setOpen(true); dialog.current?.showModal(); }}>
        <ClipboardList />{tr("Dùng phiếu trả lời")}
      </Button>
      <dialog ref={dialog} className={styles.sheet} aria-labelledby={label}
        onCancel={(event) => { event.preventDefault(); close(); }}>
        <header>
          <h2 id={label}>{tr("Phiếu trả lời")} · {title}</h2>
          <Button variant="ghost" size="icon" onClick={close} aria-label={tr("Đóng phiếu")}><X /></Button>
        </header>
        {open && (
          <div className={styles.body}>
            <p className="mb-4 text-sm text-muted">{tr("Chỉ xử lý trong thẻ trình duyệt này. Đóng phiếu hoặc tải lại sẽ mất dữ liệu.")}</p>
            {marks.length === 0 ? (
              <form className="grid gap-4" onSubmit={(event) => {
                event.preventDefault();
                const size = Number(new FormData(event.currentTarget).get("items"));
                if (Number.isInteger(size) && size >= 1 && size <= maxItems) setMarks(Array(size).fill(0));
              }}>
                <p>{tr("Chọn phần và nhập số câu in trên tài liệu. Hanami chỉ cung cấp phiếu trống.")}</p>
                <label>{tr("Phần làm bài")}
                  <select value={section} onChange={(e) => setSection(jlptGroup.parse(e.target.value))}>
                    {jlptGroup.options.map((skill) => <option key={skill} value={skill}>{tr(jlptGroupLabels[skill])}</option>)}
                  </select>
                </label>
                <label>{tr("Số câu trong phần này")}
                  <input name="items" type="number" inputMode="numeric" required min={1} max={maxItems} step={1} />
                </label>
                <Button type="submit">{tr("Mở phiếu trống")}</Button>
              </form>
            ) : (
              <MarkSheet section={section} marks={marks} setMarks={setMarks} />
            )}
          </div>
        )}
      </dialog>
    </>
  );
}

function MarkSheet({ section, marks, setMarks }: {
  section: JlptGroup; marks: number[]; setMarks: (marks: number[]) => void;
}) {
  const tr = useI18n();
  const [checking, setChecking] = useState(false);
  const [input, setInput] = useState("");
  const [answers, setAnswers] = useState<number[] | null>(null);
  const [error, setError] = useState(false);
  const result = answers && selfCheck(marks, answers);
  const heading = useRef<HTMLHeadingElement>(null);

  function review(show: boolean, key: number[] | null = null) {
    setChecking(show);
    setAnswers(key);
    setError(false);
    heading.current?.focus();
    heading.current?.scrollIntoView({ block: "center" });
  }

  return (
    <div className="grid gap-3">
      <h3 ref={heading} tabIndex={-1} className="font-semibold">
        {tr(jlptGroupLabels[section])} · {tr("Đã chọn {0}/{1} câu", marks.filter(Boolean).length, marks.length)}
      </h3>
      {result && (
        <div className={styles.summary} role="status">
          <strong>{tr("Đúng {0}/{1} câu", result.correct, marks.length)}</strong>
          <p>{tr("Sai {0} · Bỏ trống {1}", result.wrong, result.blank)}</p>
          <p className="my-2 text-sm">{tr("Đây là kết quả tự đối chiếu, không quy đổi sang điểm JLPT.")}</p>
          <Button variant="outline" onClick={() => review(true)}>{tr("Sửa đáp án đối chiếu")}</Button>
        </div>
      )}
      {checking && !result ? (
        <>
          <p>{tr("Nhập đúng {0} đáp án theo thứ tự, mỗi đáp án từ 1 đến 4. Có thể dán liền hoặc cách nhau bằng khoảng trắng.", marks.length)}</p>
          <label>{tr("Đáp án từ tài liệu của bạn")}
            <textarea rows={4} value={input} inputMode="numeric" autoComplete="off" spellCheck={false}
              onChange={(event) => { setInput(event.target.value); setError(false); }} />
          </label>
          {error && <p role="alert" className="text-accent">{tr("Dùng số từ 1 đến 4, đủ {0} đáp án.", marks.length)}</p>}
          <Button onClick={() => {
            const key = parseKey(input, marks.length);
            if (key) review(true, key);
            else setError(true);
          }}>{tr("Chấm bằng đáp án đã nhập")}</Button>
          <Button variant="outline" onClick={() => review(false)}>{tr("Quay lại phiếu")}</Button>
        </>
      ) : (
        <>
          {!answers && <p className="text-sm text-muted">{tr("Chọn lại số đã tô để bỏ chọn.")}</p>}
          {marks.map((mark, index) => (
            <div className={styles.row} key={index}>
              <span>{tr("Câu {0}", index + 1)}</span>
              {answers ? (
                <span className={mark === answers[index] ? "text-success" : "text-accent"}>
                  {mark === answers[index] ? tr("Đúng") : mark ? tr("Sai") : tr("Chưa trả lời")}
                  {mark > 0 && " (" + mark + ")"} · {tr("Đáp án {0}", answers[index])}
                </span>
              ) : (
                <div className="flex flex-wrap">
                  {[1, 2, 3, 4].map((n) => (
                    <button key={n} aria-pressed={mark === n} aria-label={tr("Câu {0} · Chọn {1}", index + 1, n)}
                      onClick={() => setMarks(marks.map((v, i) => index === i ? (mark === n ? 0 : n) : v))}>
                      {n}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
          {!answers && <Button onClick={() => review(true)}>{tr("Đối chiếu đáp án")}</Button>}
        </>
      )}
    </div>
  );
}
