import {LockKeyhole,Timer,Zap} from "lucide-react";
import {useI18n} from "@/i18n/client";
import type {View} from "./model";
import {clockState,graceMs,speed} from "./timing";

export function ScoreMeter({view:v,remaining}:{view:View;remaining:number}){
  const tr=useI18n();
  const {wait,elapsed}=clockState(v,remaining);
  const time=v.took??elapsed;
  const {bonus,fraction}=speed(v,time);
  const held=v.grace&&time<graceMs;
  const seconds=Math.max(0,Math.ceil((graceMs-time)/1000));
  const locked=v.answer!==undefined;
  const active=!wait&&!held&&!locked&&remaining>0;
  const ended=remaining<=0&&!locked;
  if(!v.bonus)return null;
  return <div className="speed-line" data-paused={v.paused} data-active={active}>
    <span>
      {locked?<LockKeyhole/>:wait||held?<Timer/>:<Zap/>}
      {ended?tr("Hết giờ"):locked?tr("Đã chốt"):wait?tr("Thưởng tốc độ"):held?
        tr("Giữ trọn điểm · {0}s",seconds):tr(bonus?"Thưởng tốc độ":"Hết thưởng tốc độ")}
    </span>
    {active&&<div className="speed-track" role="meter" aria-label={tr("Thưởng tốc độ")}
      aria-valuemin={0} aria-valuemax={20} aria-valuenow={bonus}>
      <i style={{transform:"scaleX("+fraction+")"}}/>
    </div>}
    {!ended&&<strong>{tr("Đúng +{0}",100+bonus)}</strong>}
  </div>;
}
