import {clockState,speed} from "./timing";
import {ScoreMeter} from "./score-meter";
import {RankSwitch} from "./settings";
import {AnswerReaction} from "./celebration";
import {Pause} from "lucide-react";
import { Choices } from "./choices";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import type { Controls } from "./use-room";
import {Control} from "./control";

export function Play({view:v,busy,send,remaining,keys}:Controls & {remaining:number;keys:boolean}) {
  const tr=useI18n();
  const {pin,turn,question:q,correct,answer}=v;
  const closed=v.phase==="reveal";
  const {wait}=clockState(v,remaining);
  const secs=wait?v.seconds:Math.max(0,Math.ceil(remaining/1000));
  const gain=closed&&answer===correct&&v.took!==undefined?100+speed(v,v.took).bonus:0;
  if(!q)return null;
  return <div className="arena-round" data-control={v.host&&!closed}>
    {v.host&&!closed&&<Control view={v} busy={busy} send={send} ready={wait<=0&&remaining>0}/>}
    <section className="surface live-panel arena-game">
      <div className="live-line">
        <strong className="festival-index">{tr("Câu {0}",turn+1)} / {v.count}</strong>
        <span>{tr("{0}/{1} đã trả lời",v.players.filter(p=>p.answered).length,v.players.length)}</span>
        {!closed&&<strong className="live-clock" data-urgent={secs<=5} role="timer">{secs}s</strong>}
      </div>
      {!closed&&<progress aria-label={tr("Tiến độ bài thi")} max={v.count} value={turn+1}/>}
      {!closed&&<ScoreMeter view={v} remaining={remaining}/>}
      <div className="live-word" aria-live="polite">
        {!closed&&wait?<h1>{wait}</h1>:v.paused?<h1 data-long="true"><Pause/>{tr("Trận đấu đang tạm dừng")}</h1>:
          <h1 lang={/[ぁ-ヿ一-龯]/u.test(q.prompts[0])?"ja":undefined} data-long={q.prompts[0].length>18}>{q.prompts[0]}</h1>}
        {closed&&v.reading&&<span lang="ja">{v.reading}</span>}
      </div>
      <div hidden={v.paused} data-wait={!closed&&wait>0} className="arena-options">
        <Choices q={q} keys={keys} participants={v.players.length} counts={closed?v.counts:undefined} correct={correct} answer={answer} disabled={busy||closed||v.paused===true||wait>0||remaining<=0}
          submit={choice=>send({action:"answer",pin,turn,choice})}/>
      </div>
      <div role="status" aria-atomic="true" className="text-center font-semibold">
        {closed&&correct!==undefined?<AnswerReaction avatar={v.players.find(p=>p.id===v.me)?.avatar}
          result={answer===undefined?"skip":answer===correct?"right":"wrong"} gain={gain}/>:
          v.paused?tr("Đồng hồ đã dừng. Đáp án đã gửi được giữ nguyên."):
          wait>0?tr("Bắt đầu sau {0} giây",wait):answer!==undefined?tr("Đã chốt đáp án. Chờ cả phòng…"):
          remaining<=0?tr("Hết giờ"):q.kind==="multi"?null:tr("Chọn một đáp án. Lựa chọn đầu tiên sẽ được chốt.")}
      </div>
      {!closed&&v.extended&&<div className="live-muted text-center">{tr("Đã cộng 10 giây. Thời gian thưởng giữ nguyên.")}</div>}
      {closed&&v.explanation&&<p className="live-muted" lang="vi">{v.explanation}</p>}
      {closed&&(v.host?
        <div className="arena-actions host-next"><RankSwitch view={v} busy={busy} send={send}/><Button disabled={busy} onClick={()=>send({action:"next",pin,turn})}>{tr(turn+1===v.count?"Kết thúc trận":"Câu tiếp theo")}</Button></div>
        :<p className="live-muted text-center">{tr("Đang chờ chủ phòng tiếp tục.")}</p>)}
    </section>
  </div>;
}
