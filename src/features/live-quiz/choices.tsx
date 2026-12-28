import {useState} from "react";
import {Check,X} from "lucide-react";
import {Button} from "@/components/ui/button";
import {useI18n} from "@/i18n/client";
import {includesOption,toggleChoice,type Format} from "../quiz-studio/choices";

type Props={q:Format; counts?:number[]; answer?:number; correct?:number; disabled:boolean; submit:(value:number)=>void};
export function Choices({q,counts,answer,correct,disabled,submit}:Props) {
  const tr=useI18n();
  const [picked,setPicked]=useState(-1);
  const closed=correct!==undefined;
  const multi=q.kind==="multi";
  return <>
    {multi && <p className="text-center">{tr("Chọn tất cả đáp án đúng.")}</p>}
    <div className="live-choices">{q.options.map((word,i)=>{
      const right=includesOption(q,correct,i);
      const chosen=includesOption(q,answer??(closed?-1:picked),i);
      return <button key={i} type="button" aria-pressed={chosen}
        data-result={right?"right":chosen?closed?"wrong":"chosen":""} disabled={disabled||closed||answer!==undefined}
        onClick={()=>multi?setPicked(toggleChoice(q,picked,i)):submit(i)}>
        <b>{String.fromCharCode(65+i)}</b><span lang={q.kind==="boolean"?undefined:"vi"}>{q.kind==="boolean"?tr(word):word}</span>
        {closed&&counts&&<small className="vote-count" aria-label={tr("{0} lượt chọn",counts[i])}>{counts[i]}</small>}
        {right?<Check aria-label={tr("Đúng")}/>:chosen&&closed?<X aria-label={tr("Sai")}/>:chosen&&multi?<Check aria-hidden/>:null}
      </button>;
    })}</div>
    {multi && !closed && answer===undefined && <Button disabled={disabled||picked<0} onClick={()=>submit(picked)}>{tr("Chốt đáp án")}</Button>}
  </>;
}
