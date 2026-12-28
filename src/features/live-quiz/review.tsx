import {ArrowLeft,ArrowRight,Check,Monitor,MonitorOff} from "lucide-react";
import {Button} from "@/components/ui/button";
import {useI18n} from "@/i18n/client";
import type {Controls} from "./use-room";
import {includesOption} from "../quiz-studio/choices";
import {difficult,letter,pct} from "./insights";

export function Review({view:v,busy,send}:Controls){
  const tr=useI18n();
  const data=v.report!;
  const index=v.review!;
  const item=data.items[index];
  const q=item.question;
  function show(i:number){
    send({action:"review",index:i,match:v.match!,pin:v.pin});
  }
  const harder=difficult(data).find(d=>d.index!==index&&d.item.right<data.size);
  return <section className="surface live-panel arena-review">
    <header className="live-line">
      <h2><Monitor/>{tr("Chữa bài cùng nhau")}</h2>
      {v.host?<Button variant="outline" disabled={busy} onClick={()=>show(-1)}><MonitorOff/>{tr("Dừng chữa bài")}</Button>:
        <strong>{tr("Câu {0}",index+1)} / {data.items.length}</strong>}
    </header>
    {v.host&&<div className="arena-jump">
      <Button variant="outline" size="icon" disabled={busy||index===0} onClick={()=>show(index-1)} aria-label={tr("Câu trước")}><ArrowLeft/></Button>
      <select aria-label={tr("Câu đang chữa")} disabled={busy} value={index} onChange={e=>show(Number(e.target.value))}>
        {data.items.map((it,i)=><option value={i} key={i}>{tr("Câu {0}",i+1)} · {pct(it.right,data.size)} · {it.question.prompts[0]}</option>)}
      </select>
      <Button variant="outline" size="icon" disabled={busy||index===data.items.length-1} onClick={()=>show(index+1)} aria-label={tr("Câu sau")}><ArrowRight/></Button>
    </div>}
    <div key={index} className="live-word" aria-live="polite">
      <h1 lang="ja" data-long={q.prompts[0].length>18}>{q.prompts[0]}</h1>
      {item.reading&&<span lang="ja">{item.reading}</span>}
    </div>
    <div className="live-line">
      <strong>{tr("{0}/{1} người trả lời đúng",item.right,data.size)}</strong>
      <span>{tr("Bỏ trống")} · {item.skipped}</span>
    </div>
    <div className="arena-bars">
      {q.options.map((text,i)=>{
        const right=includesOption(q,item.correct,i);
        return <div key={i} data-correct={right}>
          <i style={{width:pct(item.distribution[i],data.size)}}/>
          <b>{letter(i)}</b><span>{q.kind==="boolean"?tr(text):text} {right&&<Check size={20} aria-label={tr("Đúng")}/>}</span>
          <strong>{item.distribution[i]} · {pct(item.distribution[i],data.size)}</strong>
        </div>;
      })}
    </div>
    {q.kind==="multi"&&<small>{tr("Mỗi người có thể chọn nhiều phương án.")}</small>}
    {item.explanation&&<p lang="vi" className="arena-note">{item.explanation}</p>}
    {v.host&&harder&&<Button variant="soft" disabled={busy} onClick={()=>show(harder.index)}>
      {tr("Chuyển đến câu khó số {0}",harder.index+1)}</Button>}
    <p className="live-muted">{tr("Cả phòng chỉ thấy số liệu chung. Bảng điểm đã chốt.")}</p>
  </section>;
}
