"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CalendarDays, Flag, ChartNoAxesCombined, ChevronLeft } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Button } from "@/components/ui/button";
import { label, type Session } from "../session/cache";
import { examApi, ExamError, type PageData } from "./client";
import { minutes, parts, type Lobby } from "./model";
import { Entrance } from "./entrance";
import { Taking } from "./taking";
import { Report } from "./report";
import styles from "./exam.module.css";

export function Exam({ owner,initial }: { owner: string; initial?:string }) {
  const tr = useI18n();
  const [api] = useState(() => examApi(owner));
  const [data, setData] = useState<PageData>();
  const [lobby, setLobby] = useState<Lobby>();
  const [busy, setBusy] = useState(true);
  const [failure, fail] = useState(0);
  const [offset, setOffset] = useState(0);

  const home = useCallback(async (page = 0) => {
    if (initial) {
      window.location.replace("/jlpt/n3/thi-thu");
      return;
    }
    setBusy(true);
    fail(0);
    try {
      setLobby(await api.list(page));
      setOffset(page);
      setData(undefined);
    } catch { fail(503); }
    finally { setBusy(false); }
  }, [api,initial]);

  useEffect(() => {
    let active = true;
    const task=initial ? api.send({op:"read",id:initial}).then(value=>{
      if (active) setData(value);
    }) : api.list().then(value => { if (active) setLobby(value); });
    task
      .catch(err => { if (active) fail(err instanceof ExamError ? err.status : 503); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [api,initial]);

  const display = useCallback((next: PageData) => {
    setData(next);
    fail(0);
    window.scrollTo(0, 0);
  }, []);

  async function go(cmd: object) {
    if (busy) return;
    setBusy(true);
    fail(0);
    try { display(await api.send(cmd)); }
    catch (err) {
      if (err instanceof ExamError && err.status === 409) await home();
      fail(err instanceof ExamError ? err.status : 503);
    } finally { setBusy(false); }
  }

  const run = data?.run;
  if (run?.status === "running" && data?.items) return (
    <Taking key={run.id + "-" + run.stage} api={api} initial={data} items={data.items}
      display={display} home={() => void home()}/>
  );
  return (
    <div className={styles.root}>
      <div className={styles.head}>
        {run ? <Button variant="ghost" onClick={() => void home()}><ChevronLeft/>{tr("Phòng thi N3")}</Button>
          : <Link href="/jlpt?level=N3"><ChevronLeft size={18}/>{tr("Tra cứu JLPT")}</Link>}
        {!run && lobby && !lobby.active && <Link href="/jlpt/n3/san-sang"><Flag size={18}/>{tr("Sẵn sàng thi N3")}</Link>}
        {!run && !lobby?.active && <Link href="/jlpt/n3/lich-on"><CalendarDays size={18}/>{tr("Lịch ôn thi N3")}</Link>}
        {!run && !lobby?.active ? <Link href="/jlpt/n3/nang-luc"><ChartNoAxesCombined size={18}/>{tr("Năng lực N3")}</Link> :
          <span lang="ja">日本語能力試験　／　N3</span>}
      </div>
      {failure > 0 && (
        <div role="alert" className={styles.error}>
          {failure === 409 ? tr("Lượt thi đã thay đổi. Hãy mở lại từ lịch sử.") :
            failure === 403 ? tr("Chưa thể xem đáp án khi đang thi cùng đề.") :
              failure === 404 ? tr("Đề hoặc tệp nghe chưa sẵn sàng. Hãy chọn kỳ khác.") :
                tr("Không kết nối được phòng thi. Hãy mở lại để kiểm tra lượt vừa lưu.")}
          <Button variant="outline" onClick={() => void home()}>{tr("Mở lại phòng thi")}</Button>
        </div>
      )}
      {busy && <p role="status">{tr("Đang kiểm tra lượt thi…")}</p>}
      {!run && lobby && <Entrance {...{ lobby, busy, offset }} page={home}
        start={(period: Session) => go({ op: "start", period, speaker: true })}
        read={id => go({ op: "read", id })}/>}
      {run && run.status === "done" && data.items && <Report api={api} run={run} items={data.items}/>}
      {run && run.status !== "done" && (
        <section className={styles.pause}>
          <p className={styles.kicker}>N3　/　{label(run.period)}</p>
          {run.status === "break" ? <>
            <h1>{tr("Phần {0}", run.stage + 1)} · {tr(parts[run.stage])}</h1>
            <p>{tr("Phần trước đã khóa. Đồng hồ {0} phút chạy khi bạn bắt đầu.", minutes[run.stage])}</p>
            {run.stage === 2 && <p>{tr("Nghe một lượt theo thứ tự. Chọn đáp án ngay khi nghe. Không thể tua hoặc quay lại.")}</p>}
            <div className={styles.row}>
              <Button disabled={busy} onClick={() => go({ op: "next", id: run.id, revision: run.revision })}>{tr("Bắt đầu phần thi")}</Button>
              <Button variant="ghost" disabled={busy} onClick={() => {
                if (confirm(tr("Bỏ lượt thi này? Bạn sẽ không nhận được điểm."))) void go({ op: "abort", id: run.id, revision: run.revision });
              }}>{tr("Bỏ lượt thi")}</Button>
            </div>
          </> : <h1>{run.status === "incident" ? tr("Đã dừng vì sự cố nghe") : tr("Đã bỏ dở")}</h1>}
        </section>
      )}
    </div>
  );
}
