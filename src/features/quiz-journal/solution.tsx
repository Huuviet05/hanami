import {useI18n} from "@/i18n/client";
import {isJapaneseText} from "../quiz/model";
import type {Entry} from "./model";

export function Solution({entry:q}:{entry:Entry}){
  const tr=useI18n();
  function response(values:number[]){
    if(!values.some(v=>v>=0))return tr("Bỏ trống");
    return values.map((v,i)=>{
      const text=q.options[v]??"";
      return <span className="jr-value" key={i}>
        {q.kind==="pairs"&&<><span lang={q.direction}>{q.prompts[i]}</span> → </>}
        {v<0?tr("Bỏ trống"):<span lang={isJapaneseText(text)?"ja":undefined}>{q.kind==="boolean"?tr(text):text}</span>}
      </span>;
    });
  }
  return <div className="jr-answer">
    <div><strong>{tr("Bạn đã chọn")}</strong><div>{response(q.selected)}</div></div>
    <div><strong>{tr("Đáp án đúng")}</strong><div>{response(q.correct)}</div></div>
    {q.readings?.some(Boolean)&&<div><strong>{tr("Cách đọc")}</strong><p lang="ja">{q.readings.join(" · ")}</p></div>}
    {q.explanation&&<div><strong>{tr("Lời giải")}</strong><p lang="vi">{q.explanation}</p></div>}
    {q.note&&<p lang="vi">{q.note}</p>}
    {q.hints>0&&<p>{tr("Đã dùng {0} gợi ý",q.hints)}</p>}
  </div>;
}
