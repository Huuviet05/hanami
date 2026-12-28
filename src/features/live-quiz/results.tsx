"use client";
import {Button} from "@/components/ui/button";
import {difficult,letter,pct} from "./insights";
import { includesOption } from "../quiz-studio/choices";
import {pageSize,reportRows} from "./report-page";
import { useRef,useState } from "react";
import { Check, ChevronLeft, ChevronRight, Flag, Timer } from "lucide-react";
import { useI18n } from "@/i18n/client";
import type { Report, Team } from "./report";
import { teamScores } from "./report";
import type { Score } from "./model";
import "./results.css";

export const teamNames = {1:"Đội Sakura",2:"Đội Fuji"};
export function TeamTag({team}:{team:Team}) {
  const tr=useI18n();
  return <span data-team={team} className="team-tag"><Flag size={14}/>{tr(teamNames[team])}</span>;
}

export function TeamBoard({scores}:{scores:Pick<Score,"points"|"right"|"team">[]}) {
  const tr=useI18n();
  const standings=teamScores(scores);
  const tie=standings[0].total*standings[1].size===standings[1].total*standings[0].size;
  return <div>
    <h2>{tr("Điểm trung bình mỗi đội")}</h2>
    <div className="team-grid">{standings.map((row,i)=><div key={row.team} data-team={row.team}>
      <TeamTag team={row.team}/>
      <strong>#{tie?1:i+1} · {Number(row.average.toFixed(2))}</strong>
      <small>{tr("{0} điểm · {1} người",row.total,row.size)}</small>
    </div>)}</div>
  </div>;
}
export function Results({data,host,archive=false,selfPaced=false,onReview}:{onReview?:(index:number)=>void;data:Report;host:boolean;archive?:boolean;selfPaced?:boolean}) {
  const tr=useI18n();
  const [selected,setSelected]=useState("");
  const [hard,setHard]=useState(false);
  const [missed,setMissed]=useState(false);
  const [query,search]=useState("");
  const [page,go]=useState(0);
  const start=useRef<HTMLInputElement>(null);
  const player=data.details.find(p=>p.id===selected) ?? data.details[0];
  const count=data.items.length;
  const time=(ms:number|null|undefined)=>ms==null ? tr("Chưa đo được") : tr("{0} giây",(ms/1000).toFixed(1));
  if(!player || !count) return null;
  const rows=reportRows(data,player,{missed,hard,query});
  const pages=Math.ceil(rows.length/pageSize);
  const offset=Math.min(page,Math.max(0,pages-1))*pageSize;
  function turn(n:number){
    go(n);
    start.current?.focus({preventScroll:true});
    start.current?.scrollIntoView({block:"center"});
  }
  return <section className="surface match-report">
    <h2>{tr(host ? "Báo cáo sau trận" : selfPaced ? "Kết quả của bạn" : "Chi tiết từng câu")}</h2>
    {archive && data.teams.length>0 && <TeamBoard scores={data.details}/>}
    <p className="report-summary">{tr("Cả phòng · {0} người · đúng {1} · hoàn thành {2}",data.size,pct(data.right,data.size*count),pct(data.answered,data.size*count))}</p>
    {!selfPaced&&<div className="arena-stats">
      <div><b>{pct(data.right,data.size*count)}</b><span>{tr("Tỷ lệ đúng")}</span></div>
      <div><b>{pct(data.answered,data.size*count)}</b><span>{tr("Hoàn thành")}</span></div>
      <div><b>{data.size*count-data.answered}</b><span>{tr("Bỏ trống")}</span></div>
    </div>}
    {!selfPaced&&host&&<div className="arena-hard">
      <h3>{tr("Câu nhiều người chưa đúng")}</h3>
      {difficult(data).filter(d=>d.item.right<data.size).slice(0,3).map(({item,index})=>
        <button key={index} onClick={()=>{
          setMissed(false);search("");
          const pos=hard?difficult(data).findIndex(d=>d.index===index):index;
          go(Math.floor(pos/pageSize));
          requestAnimationFrame(()=>{
            const row=document.getElementById("answer-line-"+index) as HTMLDetailsElement|null;
            if(row){row.open=true;row.querySelector("summary")?.focus();row.scrollIntoView({block:"center"});}
          });
        }}><b>{index+1}</b><span lang="ja">{item.question.prompts[0]}</span><span>{pct(item.right,data.size)} {tr("Đúng")}</span></button>)}
      {data.right===data.size*count&&<p>{tr("Đã đúng tất cả các câu.")}</p>}
    </div>}
    {host && <label>{tr("Xem theo người chơi")}
      <select value={player.id} onChange={e=>{setSelected(e.target.value);go(0);}}>
        {data.details.map(p=><option key={p.id} value={p.id}>{p.name} · {p.right}/{count} · {p.points}</option>)}
      </select>
    </label>}
    <div className="report-person"><strong>{player.name}</strong>{player.team && <TeamTag team={player.team}/>}</div>
    <dl>{[[tr("Tỷ lệ đúng"),pct(player.right,count)],[tr("Hoàn thành"),pct(player.answered,count)],
      [tr("Điểm thi đua"),player.points],[tr("Thưởng tốc độ"),"+"+player.bonus],
      [tr("Thời gian trung bình"),time(player.average)],[tr("Bỏ trống"),count-player.answered]].map(([label,n])=>
      <div key={label}><dt>{label}</dt><dd>{n}</dd></div>)}</dl>
    <p className="report-summary">{tr(selfPaced?"Thời gian tự làm tính từ khi nhận câu đến khi gửi đáp án, kể cả lúc đóng trang.":"Thời gian tính từ khi mở câu đến lúc máy chủ nhận đáp án. Bỏ qua câu không trả lời khi tính trung bình.")}</p>
    {!selfPaced&&<p className="report-summary">{tr("Thời gian xem trung bình")} · {time(player.active)}. {tr("Chỉ tính khi trang hiển thị và có mạng. Số đo này không dùng để tính điểm.")}</p>}
    <div className="report-tools">
      <input type="search" ref={start} aria-label={tr("Tìm theo số câu hoặc nội dung")} placeholder={tr("Tìm câu hỏi")}
        value={query} onChange={e=>{search(e.target.value);go(0);}}/>
      <div role="status">{tr("{0} câu",rows.length)}</div>
    </div>
    <label className="report-filter"><input type="checkbox" checked={hard} onChange={e=>{setHard(e.target.checked);go(0);}}/>{tr("Xếp câu khó trước")}</label>
    <label className="report-filter"><input type="checkbox" checked={missed} onChange={e=>{setMissed(e.target.checked);go(0);}}/>{tr("Chỉ xem câu sai và bỏ trống")}</label>
    {missed && player.right===count && <p>{tr("Đã đúng tất cả các câu.")}</p>}
    {!rows.length&&!(missed&&player.right===count)&&<p>{tr("Không tìm thấy câu phù hợp.")}</p>}
    {rows.slice(offset,offset+pageSize).map(({item,index:i})=>{
      const mark=player.marks[i], right=mark?.choice===item.correct;
      return <details key={player.id+":"+i} data-mark={!mark?"blank":right?"right":"wrong"} id={"answer-line-"+i}>
        <summary>{tr("Câu {0}",i+1)} · <span lang="ja">{item.question.prompts[0]}</span>
          <b>{tr(!mark ? "Bỏ trống" : right ? "Đúng" : "Sai")}</b></summary>
        <p>{tr("Đã chọn")} · {mark ? item.question.options.flatMap((_,j)=>includesOption(item.question,mark.choice,j)?[letter(j)]:[]).join(", ") : "—"} · {time(mark?.elapsed)} · +{mark?.bonus ?? 0} {tr("Thưởng tốc độ")}</p>
        {!selfPaced&&<p className="report-summary">{tr("Thời gian xem")} · {time(mark?.activeMs)} · {tr("Trung bình cả phòng")} · {time(item.active)}</p>}
        {onReview&&<Button variant="outline" onClick={()=>onReview(i)}>{tr("Chữa câu này")}</Button>}
        <p className="report-summary">{tr("Cả phòng · đúng {0} · bỏ trống {1}",pct(item.right,data.size),item.skipped)}</p>
        {item.question.options.map((opt,j)=><div key={j} className="report-option" data-correct={includesOption(item.question,item.correct,j)}>
          <span>{letter(j)} · <span lang={/[ぁ-ヿ一-龯]/u.test(opt)?"ja":undefined}>{item.question.kind==="boolean"?tr(opt):opt}</span>{includesOption(item.question,item.correct,j) && <Check size={18} aria-label={tr("Đúng")}/>}</span>
          <b>{item.distribution[j]} · {pct(item.distribution[j],data.size)}</b>
          <progress value={item.distribution[j]} max={data.size} aria-label={opt}/>
        </div>)}
        {item.reading && <p lang="ja">{item.reading}</p>}
        {item.explanation && <p lang="vi">{item.explanation}</p>}
        <p className="report-summary flex gap-2 items-center"><Timer size={16}/>{tr("Thời gian trung bình")} · {time(item.average)}</p>
      </details>;
    })}
    {pages>1&&<div className="report-pages">
      <Button variant="outline" size="icon" aria-label={tr("Trang trước")} disabled={!offset} onClick={()=>turn(page-1)}><ChevronLeft/></Button>
      <span role="status">{tr("Trang {0} / {1}",page+1,pages)}</span>
      <Button variant="outline" size="icon" aria-label={tr("Trang sau")} disabled={page>=pages-1} onClick={()=>turn(page+1)}><ChevronRight/></Button>
    </div>}
  </section>;
}
