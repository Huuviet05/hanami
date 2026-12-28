import {useState} from "react";
import {Bookmark,Check,Search} from "lucide-react";
import {useI18n} from "@/i18n/client";
import {Dialog} from "@/components/ui/dialog";
import {Button} from "@/components/ui/button";
import type {Source} from "../deck-quiz/model";
import {matchesQuiz} from "../quiz-studio/discovery";
import {levels} from "../quiz-studio/model";
import {usePins} from "../quiz-studio/use-pins";

type Props={units:Source[];value:string;choose:(unit:Source)=>void};

export function QuizPicker({units,value,choose}:Props){
  const tr=useI18n();
  const {pins}=usePins();
  const [open,setOpen]=useState(false);
  const [query,search]=useState("");
  const [level,filter]=useState("");
  const [source,select]=useState("");
  const shown=open?units.filter(u=>(!level||u.group===level)&&
    (!source||(source==="pins"?pins.includes(u.id):source==="mine"?u.id.startsWith("draft:"):
      source==="public"?u.id.startsWith("quiz:"):!u.id.includes(":")))&&
    matchesQuiz(u.group+" "+u.name,query)):[];
  return <div className="quiz-picker">
    <div className="live-line">
      <label htmlFor="host-deck">{tr("Chọn quiz")}</label>
      <Button type="button" variant="ghost" onClick={()=>setOpen(true)}><Search/>{tr("Tìm quiz")}</Button>
    </div>
    <select id="host-deck" value={value} onChange={e=>choose(units.find(u=>u.id===e.target.value)!)}>
      {units.map(u=><option key={u.id} value={u.id}>{u.id.startsWith("draft:")?tr("Quiz của tôi")+" · ":""}{u.group} · {u.name}</option>)}
    </select>
    <Dialog open={open} onClose={()=>setOpen(false)} title={tr("Tìm quiz")}>
      <div className="quiz-finder">
        <input type="search" aria-label={tr("Tìm theo tên hoặc cấp độ")} placeholder={tr("Tìm theo tên hoặc cấp độ")}
          value={query} onChange={e=>search(e.target.value)}/>
        <div className="live-split">
          <select value={level} aria-label={tr("Cấp độ")} onChange={e=>filter(e.target.value)}>
            <option value="">{tr("Mọi cấp độ")}</option>
            {levels.map(l=><option key={l}>{l}</option>)}
          </select>
          <select value={source} aria-label={tr("Nguồn quiz")} onChange={e=>select(e.target.value)}>
            <option value="">{tr("Tất cả")}</option>
            <option value="pins">{tr("Đã ghim")}</option>
            <option value="mine">{tr("Quiz của tôi")}</option>
            <option value="course">{tr("Giáo trình")}</option>
            <option value="public">{tr("Cộng đồng")}</option>
          </select>
        </div>
        <div className="live-line">
          <strong role="status">{tr("{0} bộ câu hỏi",shown.length)}</strong>
          <Button type="button" variant="ghost" onClick={()=>{search("");filter("");select("");}}>{tr("Xóa bộ lọc")}</Button>
        </div>
        <div className="finder-list" key={level+source+query}>
          {shown.length===0&&<p>{tr(source==="pins"&&!pins.length?"Ghim quiz công khai từ thư viện để chọn nhanh trên thiết bị này.":"Không có quiz phù hợp.")}</p>}
          {shown.map(u=><button type="button" key={u.id} aria-pressed={value===u.id} onClick={()=>{choose(u);setOpen(false);}}>
            <b>{u.group}</b><span>{u.name}<small>{tr(u.id.startsWith("draft:")?"Quiz của tôi":u.id.startsWith("quiz:")?"Cộng đồng":"Giáo trình")} · {tr("{0} câu",u.choices)}</small></span>
            {value===u.id?<Check size={18}/>:pins.includes(u.id)?<Bookmark aria-label={tr("Đã ghim")} size={18}/>:null}
          </button>)}
        </div>
      </div>
    </Dialog>
  </div>;
}
