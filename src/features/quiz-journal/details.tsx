"use client";
import {useState} from "react";
import Link from "next/link";
import {ChevronDown,Clock3,CircleCheck,CircleMinus,CircleX} from "lucide-react";
import {useI18n} from "@/i18n/client";
import {Button} from "@/components/ui/button";
import {formatDateTime,modeLabels,skillLabel,type QuizMode} from "../quiz/model";
import {statistics,kinds,outcomes,type Report,type Entry} from "./model";
import {Solution} from "./solution";
import {RetryButton} from "./retry-button";

const icons={correct:CircleCheck,blank:CircleMinus,wrong:CircleX};
const category=(q:Entry)=>q.skill?skillLabel(q.skill):kinds[q.kind];
export function Details({report,classic}:{report:Report;classic:boolean}){
  const tr=useI18n();
  const {items}=report;
  const [filter,setFilter]=useState<"all"|Entry["outcome"]>("all");
  const [group,setGroup]=useState("");
  const [limit,show]=useState(25);
  const types=Array.from(new Set(items.map(category)));
  const stats=statistics(items);
  const rows=items.map((q,i)=>({q,i})).filter(({q})=>
    (filter==="all"||q.outcome===filter)&&(!group||category(q)===group));
  const time=(ms:number|null)=>ms==null?tr("Chưa đo được"):tr("{0} giây",new Intl.NumberFormat(tr.locale,
    {minimumFractionDigits:1,maximumFractionDigits:1}).format(Math.max(ms/1000,.1)));
  const peak=Math.max(1,...items.map(q=>q.ms??0));
  return <section className="journal">
    <div className="jr-top">
      <div><p className="kicker">{report.mode==="retry"?tr("Luyện lại câu sai"):tr("Báo cáo lượt làm")}</p>
        <h1>{classic?tr(modeLabels[report.mode as QuizMode]):report.title==="Bộ thẻ cá nhân"?tr(report.title):report.title}</h1>
        <small>{formatDateTime(report.ended,"Asia/Ho_Chi_Minh",tr.locale)} · UTC+7</small></div>
      <RetryButton report={report} classic={classic}/>
    </div>
    <div className="jr-summary">
      <div><strong className="jr-score">{stats.percent==null?"—":stats.percent+"%"}</strong>
        <p>{tr("{0}/{1} câu đúng",stats.correct,items.length)}</p>
        {!!stats.assisted&&<small>{tr("Trong đó {0} câu có gợi ý",stats.assisted)}</small>}</div>
      <div className="jr-meter">
        <div aria-hidden>{(["correct","wrong","blank"] as const).map(key=>
          <span key={key} data-result={key} style={{flexGrow:stats[key]}}/>)}</div>
        <p>{(["correct","wrong","blank"] as const).map(key=>{
          const Icon=icons[key];return <span key={key}><Icon size={16} data-result={key}/>{tr(outcomes[key])} {stats[key]}</span>;
        })}</p>
      </div>
      <div><p className="flex items-center gap-1"><Clock3 size={16}/>{tr("Trung bình mỗi câu")}</p>
        <strong>{time(stats.average)}</strong><br/><small>{tr("Đã đo {0}/{1} câu",stats.measured,items.length)}</small>
      </div>
    </div>
    <p className="jr-info">{tr("Chỉ tính thời gian xem câu khi có mạng và trang đang hiện. Câu chưa đo được không tính vào trung bình.")}</p>
    <div className="jr-tools">
      <div className="studio-levels">
        {(["all","wrong","blank","correct"] as const).map(k=><button type="button" key={k} aria-pressed={filter===k}
          onClick={()=>{setFilter(k);show(25);}}>{tr(k==="all"?"Tất cả":outcomes[k])}</button>)}
      </div>
      {types.length>1&&<select aria-label={tr("Kỹ năng hoặc dạng câu")} value={group}
        onChange={e=>{setGroup(e.target.value);show(25);}}>
        <option value="">{tr("Tất cả dạng câu")}</option>
        {types.map(t=><option key={t} value={t}>{tr(t)}</option>)}
      </select>}
    </div>
    <div className="jr-list">
      {rows.slice(0,limit).map(({q,i})=>{
        const Icon=icons[q.outcome];
        return <details key={i} className="jr-line">
          <summary>
            <span className="jr-index">{i+1}</span>
            <div><small>{tr(category(q))}</small><h2>{q.removed?tr("Nội dung đã gỡ"):q.prompts.map((text,n)=>
              <span key={n} lang={classic&&!n&&/[a-zà-ỹ]/i.test(text)?"vi":q.direction}>{n>0?" · ":""}{text}</span>)}</h2></div>
            <span className="jr-verdict" data-result={q.outcome}><Icon size={17}/>{tr(outcomes[q.outcome])}</span>
            <span className="jr-seconds">{time(q.ms)}{q.ms!=null&&<i><i style={{width:Math.max(2,q.ms/peak*100)+"%"}}/></i>}</span>
            <ChevronDown size={18}/>
          </summary>
          {!q.removed&&<Solution entry={q}/>}
        </details>;
      })}
    </div>
    {!rows.length&&<p role="status" className="py-6">{tr("Không có câu phù hợp.")}</p>}
    {rows.length>limit&&<Button className="mt-4" variant="outline" onClick={()=>show(limit+25)}>{tr("Xem thêm")}</Button>}
    {classic&&<Link className="studio-link mt-4" href={(report.mode==="lesson"?"/luot-hoc/":"/luyen-tap/")+report.id}>{tr("Xem lượt gốc")}</Link>}
  </section>;
}
