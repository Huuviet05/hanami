import {Pause} from "lucide-react";
import { Choices } from "./choices";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import type { Controls } from "./use-room";
import {Control} from "./control";

export function Play({view:v,busy,send,remaining}:Controls & {remaining:number}) {
  const tr=useI18n();
  const {pin,turn,question:q,correct,answer}=v;
  const closed=v.phase==="reveal";
  const wait=Math.ceil(remaining/1000-v.seconds);
  const secs=Math.max(0,Math.min(v.seconds,Math.ceil(remaining/1000)));
  if(!q)return null;
  return <div className="arena-round" data-control={v.host&&!closed}>
    <section className="surface live-panel arena-game">
      <div className="live-line">
        <strong>{tr("Câu {0}",turn+1)} / {v.count}</strong>
        <span>{tr("{0}/{1} đã trả lời",v.players.filter(p=>p.answered).length,v.players.length)}</span>
        {!closed&&<strong className="live-clock" data-urgent={secs<=5} role="timer">{secs}s</strong>}
      </div>
      {!closed&&<progress aria-label={tr("Thời gian còn lại")} max={v.seconds} value={Math.max(0,remaining/1000)}/>}
      <div className="live-word" aria-live="polite">
        {v.paused?<h1 data-long="true"><Pause/>{tr("Trận đấu đang tạm dừng")}</h1>:
          <h1 lang="ja" data-long={q.prompts[0].length>18}>{q.prompts[0]}</h1>}
        {closed&&v.reading&&<span lang="ja">{v.reading}</span>}
      </div>
      <div hidden={v.paused} className="arena-options">
        <Choices q={q} correct={correct} answer={answer} disabled={busy||closed||v.paused===true||wait>0||remaining<=0}
          submit={choice=>send({action:"answer",pin,turn,choice})}/>
      </div>
      <p role="status" className="text-center font-semibold" data-revealed={closed}>
        {closed?tr(answer===correct?"Chính xác":answer===undefined?"Bỏ trống":"Chưa đúng"):
          v.paused?tr("Đồng hồ đã dừng. Đáp án đã gửi được giữ nguyên."):
          wait>0?tr("Bắt đầu sau {0} giây",wait):answer!==undefined?tr("Đã chốt đáp án. Chờ cả phòng…"):
          remaining<=0?tr("Hết giờ"):q.kind==="multi"?null:tr("Chọn một đáp án. Lựa chọn đầu tiên sẽ được chốt.")}
      </p>
      {closed&&v.explanation&&<p className="live-muted" lang="vi">{v.explanation}</p>}
      {closed&&(v.host?
        <Button disabled={busy} onClick={()=>send({action:"next",pin,turn})}>{tr(turn+1===v.count?"Kết thúc trận":"Câu tiếp theo")}</Button>
        :<p className="live-muted text-center">{tr("Đang chờ chủ phòng tiếp tục.")}</p>)}
    </section>
    {v.host&&!closed&&<Control view={v} busy={busy} send={send} ready={wait<=0&&remaining>0}/>}
  </div>;
}
