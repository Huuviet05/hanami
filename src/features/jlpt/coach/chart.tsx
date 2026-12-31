import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, ChevronRight, ArrowUpRight } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { clock } from "../exam/model";
import { label } from "../session/cache";
import type { analyse } from "./stats";
import s from "./coach.module.css";

type Trend = ReturnType<typeof analyse>["trend"];
const size=6;
export function Chart({trend}:{trend:Trend}) {
  const tr=useI18n();
  const [at,select]=useState(0);
  const start=Math.floor(at/size)*size;
  const visible=trend.slice(start,start+size).reverse();
  const point=trend[at], previous=trend[at+1];
  const delta=previous && point.percent-previous.percent;
  const {paper}=point;
  return <section className={s.chart}>
    <div className={s.top}><h2>{tr("Tiến bộ qua từng lượt")}</h2>
      <div className={s.arrows}>
        <button type="button" disabled={start+size>=trend.length} onClick={()=>select(start+size)}
          aria-label={tr("Lượt cũ hơn")}><ChevronLeft/></button>
        <button type="button" disabled={!start} onClick={()=>select(start-size)}
          aria-label={tr("Lượt mới hơn")}><ChevronRight/></button>
      </div>
    </div>
    <div className={s.plot}><div className={s.graph}>
      {visible.map((v,i)=>{
        const position=start+visible.length-i-1;
        return <button type="button" key={v.paper.id} aria-pressed={position===at} onClick={()=>select(position)}
          aria-label={tr("Lượt {0} · Kỳ {1} · Đúng {2}%",trend.length-position,label(v.paper.period),v.percent)}>
          <span style={{height: v.percent+"%"}}><b>{v.percent}%</b></span>
          <small>#{trend.length-position}</small>
        </button>;
      })}
    </div></div>
    <div className={s.detail} aria-live="polite">
      <div><b>#{trend.length-at} · N3 · {label(paper.period)}</b>
        <small>{new Date(paper.ended).toLocaleString("vi-VN",{dateStyle:"short",timeStyle:"short"})} · {tr("Cả bài")} {clock(paper.elapsed.reduce((a,b)=>a+b,0))}</small></div>
      <div><b>{tr("Đúng {0}/{1} câu",point.correct,point.total)}</b>
        <small>{tr("Sai {0} · Bỏ trống {1}",point.wrong,point.blank)}</small></div>
      <Link href={"/jlpt/n3/thi-thu?luot="+paper.id}>{tr("Chữa bài")}<ArrowUpRight size={16}/></Link>
    </div>
    {previous ? <p className={s.hint}>{tr("So với lượt trước · {0} điểm phần trăm", (delta>0?"+":"")+delta)}</p> :
      trend.length===1 && <p className={s.hint}>{tr("Thi thêm một lượt để so sánh tiến bộ.")}</p>}
  </section>;
}
