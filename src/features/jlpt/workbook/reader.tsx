"use client";

import { useRef, useState } from "react";
import { BookOpen, FileArchive, LockKeyhole, X } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Button } from "@/components/ui/button";
import { openWorkbook, type Workbook } from "./pack";
import { editions, plan, sections, subjects, type Edition, type Subject } from "./plan";
import { Practice } from "./practice";
import styles from "./workbook.module.css";

export function WorkbookReader({ owner }: { owner: string }) {
  const tr = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [book, setBook] = useState<Workbook>();
  const [year, chooseYear] = useState<Edition>(2012);
  const [subject, chooseSubject] = useState<Subject>("V");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const storageKey = ["hanami", "n3", "v1", owner, year, subject].join(":");

  async function open(file: File) {
    setBusy(true);
    setError(false);
    try {
      setBook(await openWorkbook(file));
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.root}>
      <header className={styles.header}>
        <h1>{tr("Làm bài N3 từ tuyển tập chính thức")}</h1>
        {book && <Button variant="ghost" onClick={() => setBook(undefined)}><X/>{tr("Đóng tài liệu")}</Button>}
      </header>
      <p className="mt-1 text-sm text-muted">{tr("2012 và 2018 là năm xuất bản tuyển tập câu từng thi, không xác định kỳ thi của từng câu.")}</p>
      {book ? (
        <>
          <div className={styles.controls}>
            <div className={styles.editions} role="group" aria-label={tr("Tuyển tập chính thức")}>
              {editions.map((edition, i) => (
                <button key={edition} aria-pressed={year === edition} onClick={() => chooseYear(edition)}>
                  {tr("Tập {0}", i + 1)} · {edition}
                </button>
              ))}
            </div>
            <div className={styles.subjects} role="group" aria-label={tr("Kỹ năng")}>
              {sections.map((code) => (
                <button key={code} aria-pressed={subject === code} onClick={() => chooseSubject(code)}>
                  {tr(subjects[code])} <span>{plan(year, code).length}</span>
                </button>
              ))}
            </div>
          </div>
          <Practice key={storageKey} {...{ book, storageKey, year, subject }} />
        </>
      ) : (
        <section className={styles.welcome}>
          <div aria-hidden className={styles.books} lang="ja">
            <div><b>N3</b>公式問題集<small>2012</small></div>
            <div><b>N3</b>公式問題集<small>2018</small></div>
          </div>
          <div>
            <h2><BookOpen size={24} aria-hidden/>{tr("Hai tuyển tập · 201 câu")}</h2>
            <p>{tr("Tập 1 có 99 câu, tập 2 có 102 câu. Bản đầy đủ có 55 đoạn nghe, mỗi câu một bản thu.")}</p>
            <p>{tr("Chọn Hanami-N3-Full.zip trên máy, không giải nén. Bạn vẫn có thể dùng gói cũ để tiếp tục bài đang làm.")}</p>
            <input type="file" hidden accept=".zip" ref={input} aria-label={tr("Chọn gói đề N3")}
              onChange={e => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void open(file);
              }} />
            <Button disabled={busy} onClick={() => input.current?.click()}>
              <FileArchive/>{busy ? tr("Đang kiểm tra tệp…") : tr("Chọn gói đề N3")}
            </Button>
            {error && <p className="text-accent!" role="alert">{tr("Không đọc được gói đề. Chọn tệp Hanami-N3-Full.zip hoặc Hanami-N3.zip nguyên gốc.")}</p>}
            <p className="flex items-start gap-2 text-sm"><LockKeyhole className="mt-1 shrink-0" size={16}/>
              {tr("Tệp chỉ mở trên thiết bị này. Lần sau chọn lại gói để tiếp tục bài đang làm trên cùng trình duyệt.")}
            </p>
          </div>
        </section>
      )}
      <footer className={styles.credit}>
        {tr("Chỉ dùng để tự học. Không chia sẻ lại gói đề.")} · Japan Foundation / JEES ·
        {" "}<span lang="en">Official Worldwide Japanese-Language Proficiency Test Website (www.jlpt.jp) · JLPT Boot Camp (2012) · LearnWithSubs (2018)</span>
      </footer>
    </div>
  );
}
