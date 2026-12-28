import {useState} from "react";
import {Eye,EyeOff,Settings2} from "lucide-react";
import {useI18n} from "@/i18n/client";
import {Button} from "@/components/ui/button";
import {Dialog} from "@/components/ui/dialog";
import type {Controls} from "./use-room";
import {durations} from "./timing";

export function RankSwitch({view:v,busy,send}:Controls){
  const tr=useI18n();
  return <Button type="button" variant="outline" disabled={busy}
    onClick={()=>send({action:"standings",pin:v.pin,hidden:!v.hideRanks})}>
    {v.hideRanks?<Eye/>:<EyeOff/>}{tr(v.hideRanks?"Hiện bảng điểm":"Ẩn bảng điểm")}</Button>;
}

export function Settings({view:v,busy,send}:Controls){
  const tr=useI18n();
  const [open,toggle]=useState(false);
  const [seconds,choose]=useState(v.seconds);
  const [bonus,enable]=useState(v.bonus);
  return <>
    <Button variant="outline" disabled={busy} onClick={()=>{choose(v.seconds);enable(v.bonus);toggle(true);}}>
      <Settings2/>{tr("Luật chơi")}</Button>
    <Dialog open={open} onClose={()=>toggle(false)} title={tr("Luật chơi")}>
      <div className="host-rules">
        <strong>{tr("Giây mỗi câu")}</strong>
        <div className="look-tabs">{durations.map(n=><button key={n} aria-pressed={seconds===n} onClick={()=>choose(n)}>{n}s</button>)}</div>
        <label className="live-check"><input type="checkbox" checked={bonus} onChange={e=>enable(e.target.checked)}/>
          {tr("Thưởng tốc độ tối đa 20 điểm mỗi câu")}</label>
        <p className="live-muted">{tr(bonus?"5 giây đầu được 120 điểm. Sau đó, điểm cho câu đúng giảm dần về 100.":"Mỗi câu đúng được 100 điểm, không tính tốc độ.")}</p>
        <Button disabled={busy} onClick={()=>{
          const duration=durations.find(n=>n===seconds);
          if(!duration)return;
          send({action:"configure",pin:v.pin,seconds:duration,bonus});
          toggle(false);
        }}>{tr("Áp dụng cho cả phòng")}</Button>
      </div>
    </Dialog>
  </>;
}
