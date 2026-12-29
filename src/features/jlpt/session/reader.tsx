"use client";

import { useEffect, useRef, useState } from "react";
import { ExternalLink, FolderOpen, LockKeyhole, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { AnswerPanel } from "../workbook/practice";
import { sections, subjects, type Subject } from "../workbook/plan";
import { catalog } from "./catalog";
import { isSession, label, openSessions, reference, sessions, type Loaded, type Session, type SessionBook } from "./cache";
import { Asset, Question } from "./question";
import styles from "./session.module.css";

export function SessionReader({ owner, period }: { owner: string; period: string }) {
  const tr = useI18n();
  const pick = useRef<HTMLInputElement>(null);
  const [book, setBook] = useState<SessionBook>();
  const [session, setSession] = useState<Session>(isSession(period) ? period : sessions[0]);
  const [subject, setSubject] = useState<Subject>("V");
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState(false);
  const counts = catalog[session];
  const omitted = counts.omitted.filter(id => id[0] === subject.toLowerCase()).map(id => {
    if (id.startsWith("v")) return tr("Câu {0}", Number(id.slice(1)));
    const [g, n] = id.slice(1).split("-");
    return tr("Nhóm {0}", Number(g)) + " · " + tr("Câu {0}", Number(n));
  });
  const duplicate = session === "2016-12" ? 2018 : session === "2011-07" ? 2012 : null;
  const storageKey = ["hanami", "n3-period", "v1", owner, session, subject].join(":");

  async function open(file: File) {
    setBusy(true);
    setBad(false);
    try { setBook(await openSessions(file)); }
    catch { setBad(true); }
    finally { setBusy(false); }
  }

  return (
    <div className={styles.root}>
      <div className={styles.top}>
        <h1>{tr("Luyện N3 theo kỳ")}</h1>
        {book && <Button variant="ghost" onClick={() => setBook(undefined)}><X/>{tr("Đóng tài liệu")}</Button>}
      </div>
      <p className="mt-1 text-sm text-muted">{tr("Đề ôn tập theo nhãn kỳ của LearnWithSubs. Chưa xác minh là nguyên đề do ban tổ chức công bố.")}</p>
      <div className={styles.bar}>
        <label>
          <span>{tr("Chọn kỳ thi")}</span>
          <select value={session} onChange={e => { if (isSession(e.target.value)) setSession(e.target.value); }}>
            {sessions.map(id => <option key={id} value={id}>{label(id)}</option>)}
          </select>
        </label>
        <div className={styles.skills} role="group" aria-label={tr("Kỹ năng")}>
          {sections.map(s => (
            <button key={s} aria-pressed={subject === s} onClick={() => setSubject(s)}>
              {tr(subjects[s])}<span>{counts[s]}</span>
            </button>
          ))}
        </div>
      </div>
      {duplicate && <p className={styles.note}>{tr("Phần nghe trùng tuyển tập {0}. Không tính là bộ nghe mới.", duplicate)}</p>}
      {counts.G === 13 && <p className={styles.note}>{tr("Nguồn chỉ có 13 câu ngữ pháp ở kỳ này.")}</p>}
      {omitted.length > 0 && (
        <p className={styles.note}>
          {tr("Đã loại câu thiếu hình, thiếu lựa chọn hoặc trùng phương án ({0}).", omitted.join(", "))}
        </p>
      )}
      {book ? (
        <Section key={storageKey} {...{ book, session, subject, storageKey }}/>
      ) : (
        <section className={styles.intro}>
          <div className={styles.stamp} aria-hidden><strong>N3</strong><span lang="ja">日本語</span><b>{label(session)}</b></div>
          <div>
            <h2>{tr("Mở gói cá nhân · {0} kỳ", sessions.length)}</h2>
            <p>{tr("Chọn N3-TheoKy.hanami trên máy. Mở một lần để chuyển giữa các kỳ, làm bài và nghe từng câu.")}</p>
            <input type="file" hidden accept=".hanami" ref={pick} aria-label={tr("Chọn tệp theo kỳ")}
              onChange={e => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void open(file);
              }}/>
            <Button disabled={busy} onClick={() => pick.current?.click()}><FolderOpen/>
              {busy ? tr("Đang kiểm tra tệp…") : tr("Chọn tệp theo kỳ")}
            </Button>
            {bad && <p role="alert" className="text-accent!">{tr("Không nhận ra tệp. Hãy chọn N3-TheoKy.hanami nguyên gốc.")}</p>}
            <p className="flex items-start gap-2 text-sm"><LockKeyhole size={16} className="mt-1 shrink-0"/>
              {tr("Tệp chỉ mở trên thiết bị này. Lần sau chọn lại gói để tiếp tục bài đang làm trên cùng trình duyệt.")}
            </p>
          </div>
        </section>
      )}
      <footer className={styles.credit}>
        <a href={reference(session, subject)} target="_blank" rel="noopener noreferrer">
          {tr("Nguồn đề, đáp án và âm thanh")} · LearnWithSubs · {label(session)} <ExternalLink size={16}/>
        </a>
        <p>{tr("Chỉ dùng để tự học. Không chia sẻ lại gói đề.")}</p>
      </footer>
    </div>
  );
}

function Section({ book, session, subject, storageKey }: {
  book: SessionBook; session: Session; subject: Subject; storageKey: string;
}) {
  const tr = useI18n();
  const [loaded, setLoaded] = useState<Loaded | null>();
  useEffect(() => {
    let active = true;
    book.section(session, subject).then(value => { if (active) setLoaded(value); })
      .catch(() => { if (active) setLoaded(null); });
    return () => { active = false; };
  }, [book, session, subject]);
  if (loaded === null) return <p role="alert">{tr("Không đọc được phần này. Hãy mở lại tệp gốc.")}</p>;
  if (!loaded) return <p role="status">{tr("Đang kiểm tra tệp…")}</p>;
  return (
    <AnswerPanel storageKey={storageKey} items={loaded.rows} submitSheet={loaded.submit}
      paper={view => <Question book={book} {...view}/>}
      audio={item => item.sound ? <Asset key={item.sound} name={item.sound} book={book}/> : null}/>
  );
}
