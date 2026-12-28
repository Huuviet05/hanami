import {memo,useState} from "react";
import {RankSwitch} from "./settings";
import {ChevronDown,SlidersHorizontal,CircleCheck,Clock,Pause,Play,SquareCheck,TimerReset} from "lucide-react";
import {useI18n} from "@/i18n/client";
import {Button} from "@/components/ui/button";
import {Dialog} from "@/components/ui/dialog";
import {Avatar} from "./celebration";
import type {Controls} from "./use-room";

export const Control=memo(function Control({view:v,busy,send,ready}:{ready:boolean}&Controls){
  const tr=useI18n();
  const [confirm,setConfirm]=useState(false);
  const [expanded,expand]=useState(false);
  const [waiting,filter]=useState(false);
  const {pin,turn}=v;
  const pending=v.players.filter(p=>!p.answered);
  return <aside className="arena-control surface" data-expanded={expanded}>
    <button type="button" className="control-toggle" aria-expanded={expanded} aria-controls="host-tools"
      onClick={()=>expand(!expanded)}>
      <SlidersHorizontal size={18}/><strong>{tr("Điều phối")}</strong>
      <span className="arena-count">{v.players.length-pending.length} / {v.players.length}</span>
      <ChevronDown aria-hidden size={18}/>
    </button>
    <div className="live-line control-heading">
      <h2>{tr("Điều phối")}</h2>
      <span className="arena-count">{v.players.length-pending.length} / {v.players.length}</span>
    </div>
    <div id="host-tools">
    <div className="arena-actions">
      <Button variant={v.paused?"default":"outline"} disabled={busy||!ready}
        onClick={()=>send({action:v.paused?"resume":"pause",pin,turn})}>
        {v.paused?<Play/>:<Pause/>}{tr(v.paused?"Tiếp tục":"Tạm dừng")}</Button>
      <Button variant="outline" disabled={busy||!ready||v.paused} onClick={()=>setConfirm(true)}>
        <SquareCheck/>{tr("Chốt câu")}</Button>
      <Button variant="outline" disabled={busy||!ready||v.paused||v.extended}
        onClick={()=>send({action:"extend",pin,turn})}>
        <TimerReset/>{tr(v.extended?"Đã gia hạn":"+10 giây")}</Button>
      <RankSwitch view={v} busy={busy} send={send}/>
    </div>
    <div className="host-progress" aria-hidden="true"><i style={{width:(v.players.length-pending.length)*100/Math.max(v.players.length,1)+"%"}}/></div>
    <label className="live-check"><input type="checkbox" checked={waiting} onChange={e=>filter(e.target.checked)}/>
      {tr("Chưa trả lời")} · {pending.length}</label>
    {waiting&&!pending.length&&<p role="status" className="live-muted">{tr("Cả phòng đã trả lời.")}</p>}
    <div className="arena-scroll">{(waiting?pending:v.players).map(p=><div key={p.id} className="live-row">
      <Avatar value={p.avatar}/><strong>{p.name}</strong>
      {p.answered?<CircleCheck className="text-success" size={19} aria-label={tr("Đã trả lời")}/>:<Clock size={18} aria-label={tr("Chưa trả lời")}/>}
    </div>)}</div>
    </div>
    <Dialog open={confirm} title={tr("Chốt câu này ngay?")} onClose={()=>setConfirm(false)}
      description={tr("{0} người chưa trả lời sẽ được tính là bỏ trống.",pending.length)}>
      <div className="live-line"><Button variant="outline" onClick={()=>setConfirm(false)}>{tr("Hủy")}</Button>
        <Button disabled={busy||v.paused} onClick={()=>{setConfirm(false);send({action:"seal",pin,turn});}}>{tr("Chốt ngay")}</Button></div>
    </Dialog>
  </aside>;
});
