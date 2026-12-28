"use client";
import {QuizReceipt} from "@/features/live-quiz/rewards";
import Link from "next/link";
import {base} from "../quiz-journal/model";
import {useFocus} from "../quiz-journal/use-focus";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { includesOption, labelsFor, toggleChoice } from "./choices";
import { checkQuestion } from "./actions";
import { errors, type questionView } from "./model";

type Props={member:boolean;id:string;revision:number;draft:boolean;title:string;count:number;first:ReturnType<typeof questionView>};
export function Practice({member,id,revision,draft,title,count,first}:Props){
  const tr=useI18n();
  const [q,setQ]=useState(first);
  const [selected,choose]=useState(-1),[index,setIndex]=useState(0),[right,setRight]=useState(0);
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  const [result,setResult]=useState<Awaited<ReturnType<typeof checkQuestion>>>();
  const [run,setRun]=useState("");
  const [cycle,setCycle]=useState(0);
  const finish=useFocus(cycle+":"+index,busy||!!result);
  async function check(){
    if(busy||result)return;
    setBusy(true);
    try{
      const key=run||crypto.randomUUID();
      setRun(key);
      const answer=await checkQuestion({id,revision,draft,index,choice:selected,member,run:key,spans:await finish()});
      if(answer.error) return setError(answer.error);
      setResult(answer);
      setError("");
      if(answer.right)setRight(n=>n+1);
    }catch{setError(errors.unavailable);}
    finally{setBusy(false);}
  }
  return <section className="surface studio-form studio-play">
    <p>{title} · {tr("Câu {0}",index+1)} / {count}</p>
    <h1 lang="ja">{q.prompt}</h1>
    <fieldset disabled={busy||!!result} className="studio-stack">
      {q.kind==="multi" && <p>{tr("Chọn tất cả đáp án đúng.")}</p>}
      {q.options.map((value,i)=><label className="studio-choice" data-active={includesOption(q,selected,i)} key={i}>
        <input type={q.kind==="multi"?"checkbox":"radio"} name="choice" checked={includesOption(q,selected,i)} onChange={()=>choose(toggleChoice(q,selected,i))}/><span lang="vi">{q.kind==="boolean"?tr(value):value}</span>
      </label>)}
    </fieldset>
    {error && <p role="alert">{tr(error)}</p>}
    {result && result.correct!==undefined ? <>
      <strong role="status">{tr(result.right?"Chính xác":"Chưa đúng")} · <span lang="vi">{labelsFor(q,result.correct).map(v=>q.kind==="boolean"?tr(v):v).join(" · ")}</span></strong>
      <p lang="vi">{result.explanation}</p>
      {!result.next && <h2>{tr("Đúng {0}/{1} câu",right,count)} · {Math.round(right*100/count)}%</h2>}
      {!result.next&&member&&!draft&&<QuizReceipt event={run} kind="solo"/>}
      {!result.next && (member
        ? <Link className="studio-link" href={base+"/"+run}>{tr("Xem báo cáo chi tiết")}</Link>
        : <Link className="studio-link" href="/dang-nhap">{tr("Đăng nhập để lưu lượt làm sau")}</Link>)}
      <Button onClick={()=>{
        if(!result.next){setRight(0);setRun("");setCycle(c=>c+1);}
        setQ(result.next??first);
        setIndex(result.next?index+1:0);choose(-1);setResult(undefined);
      }}>{tr(result.next?"Câu tiếp theo":"Luyện lại")}</Button>
    </>:<Button disabled={busy} onClick={check}>{tr(selected<0?"Bỏ qua":"Kiểm tra đáp án")}</Button>}
  </section>;
}
