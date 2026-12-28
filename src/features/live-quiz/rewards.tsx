"use client";

import {useEffect,useState} from "react";
import Link from "next/link";
import {BadgeCheck,ChevronDown,LockKeyhole,Medal,Target} from "lucide-react";
import {useI18n} from "@/i18n/client";
import type {Closet} from "./use-outfit";
import {Avatar} from "./mascot";
import {decode,encode,level,prizes} from "./outfit";
import {progressSchema,type Progress,type ResultQuery} from "./reward-model";
import "./rewards.css";

function Missions({p}:{p:Progress}){
  const tr=useI18n();
  const list=[
    [tr("Hoàn thành 1 lượt quiz"),p.plays,1,10],
    [tr("Trả lời đúng 5 câu"),p.right,5,15],
    [tr("Chơi quiz trong 3 ngày"),p.days,3,40],
  ] as const;
  const date=(value:string)=>new Intl.DateTimeFormat(tr.locale,{day:"numeric",month:"short",timeZone:"UTC"}).format(new Date(value));
  return <div className="xp-goals">
    {list.map(([label,value,target,bonus],i)=><div key={label}>
      {i!==1&&<h4>{i===0?tr("Hôm nay · {0}",date(p.day)):tr("Tuần này · đến {0}",date(p.weekEnd))}</h4>}
      <div className="xp-goal" data-done={value>=target}>
        {value>=target?<BadgeCheck size={18} aria-label={tr("Đã nhận")}/>:<Target size={18} aria-hidden/>}
        <span>{label}</span><span>{Math.min(value,target)}/{target}</span><b>+{bonus} XP</b>
      </div>
    </div>)}
    <p>{tr("Hoàn thành lượt có trả lời để nhận 5 XP, cộng 2 XP mỗi câu đúng trong tối đa 10 câu. Tối đa 100 XP cơ bản mỗi ngày. Thưởng nhiệm vụ tự cộng riêng.")}</p>
    <p>{tr("Hôm nay đã nhận {0}/100 XP cơ bản · {1}",p.base,p.zone)}</p>
  </div>;
}

export function RewardTrack({progress:p,avatar,closet}:{progress:Progress;avatar:number;closet:Closet}){
  const tr=useI18n();
  const rank=level(p.xp);
  const upcoming=prizes[rank-1];
  const floor=prizes[rank-2]?.xp??0;
  const preview=upcoming?encode({...decode(avatar),[upcoming.key]:upcoming.index}):avatar;
  return <section className="xp-track surface" aria-label={tr("Hành trình linh vật")}>
    <div className="xp-line">
      <span className="xp-medal"><Medal size={19}/>{tr("Cấp {0}",rank)}</span>
      <strong>{upcoming?tr("{0} / {1} XP",p.xp,upcoming.xp):tr("{0} XP",p.xp)}</strong>
    </div>
    <progress value={upcoming?p.xp-floor:1} max={upcoming?upcoming.xp-floor:1} aria-label={tr("Tiến độ lên cấp")}/>
    <div className="xp-next">
      <Avatar value={preview}/>
      <div>{upcoming?<><small>{tr("Còn {0} XP để mở khóa",upcoming.xp-p.xp)}</small>
        <strong>{tr(upcoming.name)}</strong></>:<strong>{tr("Đã mở đủ 6 phần thưởng!")}</strong>}</div>
    </div>
    <details>
      <summary><Target size={18}/>{tr("Nhiệm vụ và phần thưởng")}<ChevronDown size={18}/></summary>
      <Missions p={p}/>
      <h4 className="xp-rewards-title">{tr("Chọn món đã mở khóa để mặc")}</h4>
      <ol className="xp-collection">
        {prizes.map((item,i)=>{
          const code=encode({...decode(avatar),[item.key]:item.index});
          const earned=item.xp<=p.xp;
          return <li key={item.xp} data-open={earned}>
            <button type="button" aria-pressed={code===avatar} disabled={!earned||closet.locked}
              onClick={()=>void closet.save({avatar:code,revision:closet.revision})}>
              <Avatar value={code}/>
              <span>{tr(item.name)}</span>
              <small>{earned?<BadgeCheck size={14} aria-label={tr("Đã mở khóa")}/>:<LockKeyhole size={13} aria-label={tr("Chưa mở khóa")}/>}
                {tr("Cấp {0}",i+2)}</small>
            </button>
          </li>;
        })}
      </ol>
      <Link className="xp-link" href="/quiz">{tr("Luyện quiz để nhận XP")}</Link>
    </details>
  </section>;
}

export function QuizReceipt({event,kind}:ResultQuery){
  const tr=useI18n();
  const [data,set]=useState<{event:string;progress:Progress}|null>(null);
  const [failed,fail]=useState(false);
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    void fetch("/api/v1/live/rewards",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({event,kind}),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(8000)])})
      .then(async response=>{
        if(response.status===401||response.status===204)return;
        if(!response.ok)throw Error();
        const progress=progressSchema.parse(await response.json());
        if(!controller.signal.aborted){set({event,progress});fail(false);}
      }).catch(()=>{if(!controller.signal.aborted)fail(true);});
    return ()=>controller.abort();
  },[event,kind,attempt]);
  if(failed)return <div className="xp-ticket"><span>{tr("Chưa tải được XP.")}</span>
    <button type="button" className="xp-link" onClick={()=>{fail(false);retry(n=>n+1);}}>{tr("Thử lại")}</button></div>;
  if(data?.event!==event||!data.progress.event)return null;
  const {gain,prior,first,accuracy,weekly}=data.progress.event;
  const opened=prizes.filter(item=>item.xp>prior&&item.xp<=prior+gain);
  const bonus=Number(first)*10+Number(accuracy)*15+Number(weekly)*40;
  return <div className="xp-ticket" role="status">
    <Medal size={24} aria-hidden/>
    <div><strong>{tr("+{0} XP · Cấp {1}",gain,level(prior+gain))}</strong>
      {bonus>0&&<small>{tr("Đã gồm {0} XP nhiệm vụ",bonus)}</small>}
      {gain===0&&<small>{tr("Đã đạt giới hạn XP cơ bản hôm nay.")}</small>}
      {opened.map(item=><small key={item.xp}>{tr("Đã mở khóa {0}",tr(item.name))}</small>)}
    </div>
    <Link className="xp-link" href="/phong">{tr("Xem tủ đồ")}</Link>
  </div>;
}
