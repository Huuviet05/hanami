"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { checkQuestion } from "./actions";
import { errors, type questionView } from "./model";

type Props={id:string;revision:number;draft:boolean;title:string;count:number;first:ReturnType<typeof questionView>};
export function Practice({id,revision,draft,title,count,first}:Props){
  const tr=useI18n();
  const [q,setQ]=useState(first);
  const [selected,choose]=useState(-1),[index,setIndex]=useState(0),[right,setRight]=useState(0);
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  const [result,setResult]=useState<Awaited<ReturnType<typeof checkQuestion>>>();
  async function check(){
    if(busy||result)return;
    setBusy(true);
    try{
      const answer=await checkQuestion({id,revision,draft,index,choice:selected});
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
      {q.options.map((value,i)=><label className="studio-choice" data-active={selected===i} key={i}>
        <input type="radio" name="choice" checked={selected===i} onChange={()=>choose(i)}/><span lang="vi">{value}</span>
      </label>)}
    </fieldset>
    {error && <p role="alert">{tr(error)}</p>}
    {result && result.correct!==undefined ? <>
      <strong role="status">{tr(result.right?"Chính xác":"Chưa đúng")} · <span lang="vi">{q.options[result.correct]}</span></strong>
      <p lang="vi">{result.explanation}</p>
      {!result.next && <h2>{tr("Đúng {0}/{1} câu",right,count)} · {Math.round(right*100/count)}%</h2>}
      <Button onClick={()=>{
        if(!result.next)setRight(0);
        setQ(result.next??first);
        setIndex(result.next?index+1:0);choose(-1);setResult(undefined);
      }}>{tr(result.next?"Câu tiếp theo":"Luyện lại")}</Button>
    </>:<Button disabled={busy} onClick={check}>{tr(selected<0?"Bỏ qua":"Kiểm tra đáp án")}</Button>}
  </section>;
}
