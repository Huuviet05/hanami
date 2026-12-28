"use client";
import Link from "next/link";
import {useState,useRef} from "react";
import {Button,buttonVariants} from "@/components/ui/button";
import {useI18n} from "@/i18n/client";
import {Answers} from "../deck-quiz/answers";
import {checkRetry} from "./retry";
import {base,journalError,outcomes,type Entry} from "./model";
import {Solution} from "./solution";
import {useFocus} from "./use-focus";
import type {visible} from "./visible";
type Props={id:string;first:ReturnType<typeof visible>;total:number;includeBlank:boolean};
const empty=(kind:Entry["kind"])=>kind==="pairs"?[-1,-1,-1,-1]:[];
export function Retry({id,first,total,includeBlank}:Props){
  const tr=useI18n();
  const [turn,setTurn]=useState(0);
  const [q,setQ]=useState(first);
  const [selected,choose]=useState(()=>empty(first.kind));
  const [review,setReview]=useState<Awaited<ReturnType<typeof checkRetry>>>();
  const [busy,setBusy]=useState(false),[failed,setFailed]=useState(false);
  const [run,setRun]=useState("");
  const lock=useRef(false);
  const finish=useFocus(String(turn),busy||!!review);
  async function check(){
    if(lock.current||review)return;
    lock.current=true;
    setBusy(true);setFailed(false);
    const key=run||crypto.randomUUID();
    setRun(key);
    try{
      const data=await checkRetry({id,run:key,turn,includeBlank,selected,spans:await finish()});
      if(!data)setFailed(true);
      else setReview(data);
    }catch{setFailed(true);}
    finally{lock.current=false;setBusy(false);}
  }
  return <div className="dq journal">
    <Link className="studio-link" href={base+"/"+id}>{tr("Xem lượt gốc")}</Link>
    <section className="surface dq-form">
      <p className="kicker">{tr("Luyện lại câu sai")} · {tr("Câu {0}",turn+1)} / {total}</p>
      <Answers key={turn} question={q.kind==="boolean"?{...q,options:q.options.map(s=>tr(s))}:q}
        config={{kind:q.kind==="boolean"?"single":q.kind,direction:q.direction}}
        selected={selected} select={choose} disabled={busy||!!review}/>
      {failed&&<p role="alert">{tr(journalError)}</p>}
      {review?<><strong role="status">{tr(outcomes[review.item.outcome])}</strong>
        <Solution entry={review.item}/>
        {review.next?<Button onClick={()=>{
          if(!review.next)return;
          setQ(review.next);choose(empty(review.next.kind));setReview(null);setTurn(turn+1);
        }}>{tr("Câu tiếp theo")}</Button>:
          <Link className={buttonVariants()} href={base+"/"+run}>{tr("Xem báo cáo chi tiết")}</Link>}
      </>:<Button disabled={busy} onClick={check}>{tr(selected.some(i=>i>=0)?"Kiểm tra đáp án":"Bỏ qua")}</Button>}
    </section>
  </div>;
}
