"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChartNoAxesCombined } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { examApi, ExamError } from "../exam/client";
import type { PracticePage } from "../coach/plan";
import { Practice } from "../coach/practice";
import { dateInZone, type CalendarState, type PlannerData, type Preferences } from "./calendar";
import { Agenda } from "./agenda";
import s from "./planner.module.css";

export function Planner({owner}:{owner:string}) {
  const tr=useI18n();
  const [api]=useState(()=>examApi(owner,true));
  const [data,set]=useState<PlannerData>();
  const [page,display]=useState<PracticePage>();
  const [version,refresh]=useState(0);
  const [busy,wait]=useState(false);
  const [error,fail]=useState(0);
  const lock=useRef(false);

  useEffect(()=>{
    let live=true;
    api.planner<PlannerData>({op:"read"}).then(d=>{if(live)set(d);})
      .catch(err=>{if(live)fail(err instanceof ExamError?err.status:503);});
    return ()=>{live=false;};
  },[version,api]);

  function reload() {
    display(undefined); set(undefined); fail(0); refresh(v=>v+1);
    window.scrollTo(0,0);
  }
  // Ask the server for a new calendar when an open tab crosses local midnight.
  // Never interrupt a drill or a save in progress.
  useEffect(()=>{
    if(!data || page || busy || error)return;
    const zone=data.state.zone;
    const current=()=>dateInZone(new Date().toISOString(),zone);
    const opened=current();
    function checkDay() {
      if(!document.hidden && current()!==opened) reload();
    }
    const timer=window.setInterval(checkDay,60000);
    document.addEventListener("visibilitychange",checkDay);
    return ()=>{
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange",checkDay);
    };
  },[data,page,busy,error]);

  async function send(cmd:object,save=false) {
    if(lock.current || !data)return;
    lock.current=true;wait(true);fail(0);
    try {
      if(save){
        const {today,revision}=data.state;
        const state=await api.planner<CalendarState>({...cmd,today,revision});
        set({...data,state});
      } else display(await api.coach<PracticePage>(cmd));
      window.scrollTo(0,0);
    } catch(err){fail(err instanceof ExamError?err.status:503);window.scrollTo(0,0);}
    finally{wait(false);lock.current=false;}
  }
  function save(goal:Preferences|null) {
    void send(goal?{op:"save",...goal}:{op:"stop"},true);
  }
  if(page) return <Practice key={page.drill.id} api={api} initial={page} home={reload} returnToPlan/>;
  return <div className={s.root}>
    <nav>
      <Link href="/jlpt/n3/thi-thu"><ArrowLeft size={17}/>{tr("Thi thử JLPT N3")}</Link>
      <Link href="/jlpt/n3/san-sang">{tr("Sẵn sàng thi N3")}</Link>
      <Link href="/jlpt/n3/nang-luc"><ChartNoAxesCombined size={18}/>{tr("Năng lực N3")}</Link>
    </nav>
    <h1>{tr("Lịch ôn thi N3")}</h1>
    {error!==0 && <div className={s.alert} role="alert">
      {error===423?tr("Hãy kết thúc lượt thi đang mở trước khi xem phân tích và luyện thêm."):
       error===409?tr("Lịch hoặc buổi luyện đã thay đổi. Tải lại để xem bản mới nhất."):
       error===400?tr("Kiểm tra lại ngày thi, thời lượng và các thứ rảnh."):
       tr("Chưa xác nhận được thay đổi. Tải lại để kiểm tra lịch ôn.")}
      <Button variant="outline" onClick={reload}>{tr("Tải lại")}</Button>
    </div>}
    {data && ![409,423].includes(error) ?
      <Agenda key={data.state.revision} data={data} busy={busy} save={save} open={send}/> :
      !error && <p role="status">{tr("Đang tải…")}</p>}
  </div>;
}
