import {ChevronLeft,ChevronRight,Plus} from "lucide-react";
import {Button} from "@/components/ui/button";
import {useI18n} from "@/i18n/client";
import {MAX_QUESTIONS,type Question} from "./model";

type Props={items:Question[];at:number;go:(i:number)=>void;add?:()=>void;busy:boolean};
const pageSize=10;

export function QuestionIndex({items,at,go,add,busy}:Props){
  const tr=useI18n();
  const start=Math.floor(at/pageSize)*pageSize;
  const paged=items.length>pageSize;
  return <nav className="studio-index" aria-label={tr("Danh sách câu hỏi")}>
    {paged && <div className="qi-pager">
      <Button variant="ghost" size="icon" aria-label={tr("Nhóm câu trước")} disabled={start===0} onClick={()=>go(start-pageSize)}><ChevronLeft/></Button>
      <select aria-label={tr("Đến nhóm câu")} value={start} onChange={e=>go(Number(e.target.value))}>
        {Array.from({length:Math.ceil(items.length/pageSize)},(_,i)=>i*pageSize).map(n=>
          <option key={n} value={n}>{n+1}–{Math.min(n+pageSize,items.length)}</option>)}
      </select>
      <Button variant="ghost" size="icon" aria-label={tr("Nhóm câu sau")} disabled={start+pageSize>=items.length} onClick={()=>go(start+pageSize)}><ChevronRight/></Button>
    </div>}
    {items.slice(start,start+pageSize).map((q,i)=><button type="button" key={start+i} aria-label={tr("Câu {0}",start+i+1)}
      aria-current={at===start+i?"step":undefined} onClick={()=>go(start+i)}>
      {start+i+1}<span lang="ja">{q.prompt||tr("Câu mới")}</span>
    </button>)}
    {add && <Button variant="outline" disabled={busy||items.length>=MAX_QUESTIONS} onClick={add}><Plus/>{tr("Thêm câu")}</Button>}
  </nav>;
}
