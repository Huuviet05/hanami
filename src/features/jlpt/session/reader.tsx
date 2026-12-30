"use client";

import { useEffect, useRef, useState } from "react";
import { Cloud, ExternalLink, FolderOpen, LockKeyhole, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { AnswerPanel } from "../workbook/practice";
import { sections, subjects, type Subject } from "../workbook/plan";
import { sectionEdition } from "./errata";
import { cloudBook } from "./cloud";
import { catalog } from "./catalog";
import { isSession, label, openSessions, reference, sessions, type Loaded, type Session, type SessionBook } from "./cache";
import { Asset, Question } from "./question";
import styles from "./session.module.css";

export function SessionReader({ owner, period, online, initialSubject }: {
  owner: string; period: string; online: boolean; initialSubject: Subject;
}) {
  const tr = useI18n();
  const pick = useRef<HTMLInputElement>(null);
  const [cloud] = useState(() => cloudBook(owner));
  const [book, setBook] = useState<SessionBook | undefined>(online ? cloud : undefined);
  const [attempt, retry] = useState(0);
  const [dirty, setDirty] = useState<"clear" | "saving" | "failed">("clear");
  const leave = () => {
    if (dirty === "clear") return true;
    if (!window.confirm(tr("Lựa chọn chưa đồng bộ. Rời phần này có thể mất thay đổi. Tiếp tục?"))) return false;
    setDirty("clear");
    return true;
  };
  const [session, setSession] = useState<Session>(isSession(period) ? period : sessions[0]);
  const [subject, setSubject] = useState<Subject>(initialSubject);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState(false);
  const counts = catalog[session];
  const omitted = counts.omitted.filter(id => id[0] === subject.toLowerCase()).map(id => {
    if (id.startsWith("v")) return tr("Câu {0}", Number(id.slice(1)));
    const [g, n] = id.slice(1).split("-");
    return tr("Nhóm {0}", Number(g)) + " · " + tr("Câu {0}", Number(n));
  });
  const duplicate = session === "2016-12" ? 2018 : session === "2011-07" ? 2012 : null;
  const version = sectionEdition(session, subject);
  const edition = version === 4 && book?.revised ? "v4" : version === 3 && book?.corrected ? "v3" : "v1";
  const storageKey = ["hanami", "n3-period", edition, owner, session, subject].join(":");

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
        {book === cloud ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="inline-flex items-center gap-2 font-semibold text-muted"><Cloud size={18}/>{tr("Kho trực tuyến · {0} kỳ", sessions.length)}</span>
            <Button disabled={dirty === "saving"} variant="ghost" onClick={() => { if (leave()) setBook(undefined); }}><FolderOpen/>{tr("Dùng tệp trên máy")}</Button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {online && <Button variant="outline" onClick={() => setBook(cloud)}><Cloud/>{tr("Mở kho trực tuyến")}</Button>}
            {book && <Button variant="ghost" onClick={() => setBook(undefined)}><X/>{tr("Đóng tài liệu")}</Button>}
          </div>
        )}
      </div>
      <p className="mt-1 text-sm text-muted">{tr("Đề ôn tập theo nhãn kỳ của LearnWithSubs. Chưa xác minh là nguyên đề do ban tổ chức công bố.")}</p>
      <div className={styles.bar}>
        <label>
          <span>{tr("Chọn kỳ thi")}</span>
          <select disabled={dirty === "saving"} value={session} onChange={e => { if (isSession(e.target.value) && leave()) setSession(e.target.value); }}>
            {sessions.map(id => <option key={id} value={id}>{label(id)}</option>)}
          </select>
        </label>
        <div className={styles.skills} role="group" aria-label={tr("Kỹ năng")}>
          {sections.map(s => (
            <button disabled={dirty === "saving"} key={s} aria-pressed={subject === s} onClick={() => { if (s !== subject && leave()) setSubject(s); }}>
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
        <Section key={storageKey + attempt + (book === cloud ? "cloud" : "file")}
          {...{ book, session, subject, storageKey, setDirty }} online={book === cloud}
          reload={() => { setDirty("clear"); retry(i => i + 1); }}/>
      ) : (
        <section className={styles.intro}>
          {!online && <p role="status">{tr("Kho trực tuyến tạm thời chưa sẵn sàng.")} <Button variant="outline" onClick={() => location.reload()}>{tr("Thử lại")}</Button></p>}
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
        {version === 4 && (book === cloud || book?.revised) && (
          <a href="https://gokakuya.com/ja/exams/n3-2020-12/answers" target="_blank" rel="noopener noreferrer">
            Gokakuya · {tr(subjects.R)} · {label(session)} <ExternalLink size={16}/>
          </a>
        )}
        <p>{tr("Chỉ dùng để tự học. Không chia sẻ lại gói đề.")}</p>
      </footer>
    </div>
  );
}

function Section({ book, session, subject, storageKey, online, reload, setDirty }: {
  online: boolean; reload: () => void; setDirty: (dirty: "clear" | "saving" | "failed") => void;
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
  if (loaded === null && online) return <p role="alert">{tr("Chưa mở được đề. Kiểm tra kết nối hoặc đăng nhập lại.")} <Button onClick={reload}>{tr("Thử lại")}</Button></p>;
  if (loaded === null) return <p role="alert">{tr("Không đọc được phần này. Hãy mở lại tệp gốc.")}</p>;
  if (!loaded) return <p role="status">{online ? tr("Đang mở đề…") : tr("Đang kiểm tra tệp…")}</p>;
  return (
    <AnswerPanel storageKey={storageKey} items={loaded.rows} submitSheet={loaded.submit} sync={loaded.sync} reload={reload} setDirty={setDirty}
      paper={view => <Question book={book} {...view}/>}
      audio={item => item.sound ? <Asset key={item.sound} name={item.sound} book={book}/> : null}/>
  );
}
