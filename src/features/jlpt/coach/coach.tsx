"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { examApi, ExamError } from "../exam/client";
import type { PracticePage, Overview, Kind } from "./plan";
import { Profile } from "./profile";
import { Practice } from "./practice";
import s from "./coach.module.css";

export function Coach({owner,kind,source}:{owner:string;kind?:Kind;source?:string}) {
  const tr=useI18n();
  const [api]=useState(()=>examApi(owner,true));
  const [data,set]=useState<Overview>();
  const [page,display]=useState<PracticePage>();
  const [attempt,refresh]=useState(0);
  const [failure,fail]=useState(0);
  const [busy,wait]=useState(false);
  const lock=useRef(false);

  useEffect(()=>{
    let live=true;
    api.coach<Overview>({op:"overview"}).then(value=>{if(live)set(value);})
      .catch(err=>{if(live)fail(err instanceof ExamError ? err.status : 503);});
    return ()=>{live=false;};
  },[api,attempt]);

  function home() {
    display(undefined); set(undefined); fail(0); refresh(i=>i+1);
    window.scrollTo(0,0);
  }
  async function open(command:object) {
    if(lock.current)return;
    lock.current=true;wait(true);
    try {
      display(await api.coach<PracticePage>(command));
      window.scrollTo(0,0);
    } catch(error){fail(error instanceof ExamError ? error.status : 503);}
    finally{lock.current=false;wait(false);}
  }

  if(page) return <Practice key={page.drill.id} api={api} initial={page} home={home}/>;
  return <div className={s.root}>
    <nav><Link href="/jlpt/n3/thi-thu"><ArrowLeft size={17}/>{tr("Thi thử JLPT N3")}</Link>
      <Link href="/jlpt/n3/san-sang">{tr("Sẵn sàng thi N3")}</Link>
      <Link href="/jlpt/n3/lich-on">{tr("Lịch ôn thi N3")}</Link>
      <Link href="/so-loi/n3">{tr("Sổ lỗi thi thử N3")}<ArrowRight size={17}/></Link></nav>
    <h1>{tr("Năng lực N3")}</h1>
    {failure ? <div role="alert" className={s.message}>
      <p>{failure===423 ? tr("Hãy kết thúc lượt thi đang mở trước khi xem phân tích và luyện thêm.") :
        failure===409 ? tr("Buổi luyện đã thay đổi. Hãy tải lại để tiếp tục.") :
        tr("Chưa mở được báo cáo hoặc học liệu. Hãy tải lại.")}</p>
      <Button variant="outline" onClick={home}>{tr("Thử lại")}</Button>
    </div> : !data ? <p role="status" className={s.message}>{tr("Đang tải…")}</p> :
      !data.papers.length ? <div className={s.message}><p>{tr("Nộp đủ ba phần thi N3 để xem dạng câu cần ôn và tạo buổi luyện đầu tiên.")}</p>
        <Link href="/jlpt/n3/thi-thu">{tr("Thi thử JLPT N3")}<ArrowRight size={16}/></Link></div> :
        <Profile data={data} busy={busy} open={open} initial={kind} source={source}/>}
  </div>;
}
