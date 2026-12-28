import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import type { Controls } from "./use-room";

export function Play({view:v,busy,send,remaining}:Controls & {remaining:number}) {
  const tr=useI18n();
  const {pin,turn,question:q,correct,answer}=v;
  const closed=v.phase==="reveal";
  const wait=Math.ceil(remaining/1000-v.seconds);
  if(!q) return null;
  return <section className="surface live-panel">
    <div className="live-line">
      <strong>{tr("Câu {0}",turn+1)} / {v.count}</strong>
      <span>{tr("{0}/{1} đã trả lời",v.players.filter(p=>p.answered).length,v.players.length)}</span>
      {!closed && <strong className="live-clock" role="timer">{Math.max(0,Math.min(v.seconds, Math.ceil(remaining/1000)))}s</strong>}
    </div>
    {!closed && <progress aria-label={tr("Thời gian còn lại")} max={v.seconds} value={Math.max(0,remaining/1000)}/>}
    <div className="live-word" aria-live="polite">
      <h1 lang="ja">{q.prompts[0]}</h1>
      {closed && v.reading && <span lang="ja">{v.reading}</span>}
    </div>
    <div className="live-choices">{q.options.map((word,i)=>{
      const right=closed && i===correct;
      const chosen=i===answer;
      return <button key={turn+"-"+i} lang="vi" aria-pressed={chosen}
        data-result={right ? "right" : chosen ? closed ? "wrong" : "chosen" : ""}
        disabled={busy || closed || wait>0 || remaining<=0 || answer!==undefined}
        onClick={()=>send({action:"answer",pin,turn,choice:i})}>
        <b>{String.fromCharCode(65+i)}</b>{word}{right ? <Check aria-label={tr("Đúng")}/> : chosen && closed ? <X aria-label={tr("Sai")}/> : null}
      </button>;
    })}</div>
    <p role="status" className="text-center font-semibold">
      {closed ? tr(answer===correct ? "Chính xác" : answer===undefined ? "Hết giờ" : "Chưa đúng") :
        wait>0 ? tr("Bắt đầu sau {0} giây",wait) : answer!==undefined ? tr("Đã chốt đáp án. Chờ cả phòng…") :
        remaining<=0 ? tr("Hết giờ") : tr("Chọn một đáp án. Lựa chọn đầu tiên sẽ được chốt.")}
    </p>
    {closed && v.explanation && <p className="live-muted" lang="vi">{v.explanation}</p>}
    {closed && (v.host ?
      <Button disabled={busy} onClick={()=>send({action:"next",pin,turn})}>{tr(turn+1===v.count ? "Kết thúc trận" : "Câu tiếp theo")}</Button>
      : <p className="live-muted text-center">{tr("Đang chờ chủ phòng tiếp tục.")}</p>)}
  </section>;
}
