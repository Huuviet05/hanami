import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { Asset, Passage, Question } from "../session/question";
import { label } from "../session/cache";
import { Explanation } from "../review/explanation";
import { StudyTools } from "../review/study-tools";
import { kinds } from "../review/breakdown";
import { useActivity } from "../pace/use-activity";
import { ExamError, type Api } from "../exam/client";
import { names, type Drill, type PracticePage } from "./plan";
import e from "../exam/exam.module.css";
import s from "./coach.module.css";

type Props={api:Api; initial:PracticePage; home:()=>void;returnToPlan?:boolean};

export function Practice({api,initial,home,returnToPlan}:Props) {
  const tr=useI18n();
  const back=returnToPlan?tr("Lịch ôn thi N3"):tr("Năng lực N3");
  const {items}=initial;
  const [drill,update]=useState(initial.drill);
  const [busy,wait]=useState(false);
  const [error,fail]=useState(0);
  const [at,move]=useState(0);
  const lock=useRef(false);
  const {id,marks,revision,period,kind}=drill;
  const done=drill.status==="done";
  const pace=useActivity(1,done||busy||error?-1:0);
  const book=useMemo(()=>({asset:(name:string)=>api.asset(id,name)}),[api,id]);
  const count=marks.filter(Boolean).length;

  async function send(op:"save"|"finish"|"discard",index?:number,value?:number) {
    if (lock.current || done || error) return;
    if (op==="discard" && !confirm(tr("Kết thúc mà không chấm? Các câu đã mở sẽ không được tính là câu mới nữa."))) return;
    lock.current=true; wait(true);
    try {
      const activity=pace.snapshot();
      const next=await api.coach<Drill>({op,id,revision,...(op==="discard" ? {} :
        {activity,marks:marks.map((v,i)=>i===index?value:v)})});
      if (op==="discard") {home();return;}
      pace.acknowledge(activity);
      update(next);
      if (op==="finish") window.scrollTo(0,0);
    } catch(err) {fail(err instanceof ExamError?err.status:503);}
    finally {wait(false);lock.current=false;}
  }
  function show(i:number) {move(i);window.scrollTo(0,0);}
  const item=items[at];
  const mark=marks[at];
  const shared=!done && items.length>1 && items[0].passage && items.every(r=>r.passage===items[0].passage);

  return <div className={s.root+" "+e.root}>
    <nav><Button variant="ghost" disabled={busy} onClick={home}><ArrowLeft/>{back}</Button>
      <Link href={"/jlpt/n3/thi-thu?luot="+drill.source_id}>{tr("Mở bài thi gốc")}<ArrowRight size={16}/></Link></nav>
    <p className={s.kicker}>{tr("Luyện cùng dạng")} · N3 {label(period)}</p>
    <h1>{tr(kinds[names[kind]])}</h1>
    {done ? <>
      <div className={s.control}>
        <strong>{tr("Đúng {0}/{1} câu",drill.score!,items.length)}</strong>
        <span>{tr("Điểm thi ban đầu được giữ nguyên.")}</span>
        <div className={s.arrows}>
          <button disabled={!at} aria-label={tr("Câu trước")} onClick={()=>show(at-1)}><ArrowLeft/></button>
          <b>{at+1}/{items.length}</b>
          <button disabled={at===items.length-1} aria-label={tr("Câu tiếp theo")} onClick={()=>show(at+1)}><ArrowRight/></button>
        </div>
      </div>
      <div className={e.main}>
        <StudyTools api={api} item={item} id={id} period={period} enabled>
          {item.sound && <Asset key={item.index} name={item.sound} book={book}/>}
          <Question key={at} item={item} book={book} mark={mark} correct={drill.key![at]} locked choose={()=>{}}/>
          <p role="status" className="py-4"><b className={mark===drill.key![at]?"text-success":"text-accent"}>
            {mark===drill.key![at]?tr("Chính xác"):tr("Trả lời sai")}</b> · {tr("Đã chọn {0}",mark)} · {tr("Đáp án {0}",drill.key![at])}</p>
          <Explanation key={at} api={api} id={id} item={item} period={period} mark={mark} single/>
        </StudyTools>
      </div>
      <div className={s.control}><Button variant="outline" onClick={home}>{back}</Button>
        {at+1<items.length && <Button onClick={()=>show(at+1)}>{tr("Câu tiếp theo")}<ArrowRight/></Button>}
      </div>
    </> : <>
      <div className={s.control+" "+s.stick}>
        <b>{tr("Đã chọn {0}/{1} câu",count,items.length)}</b>
        {!!error ? <div role="alert">
          {error===409 ? tr("Buổi luyện đã thay đổi. Hãy tải lại để tiếp tục.") : tr("Chưa mở được báo cáo hoặc học liệu. Hãy tải lại.")}
          <Button variant="outline" onClick={home}>{tr("Tải lại")}</Button>
        </div> : <span role="status">{busy ? <><Save size={16}/>{tr("Đang lưu…")}</> :
          <><Check size={16}/>{tr("Đã lưu")}</>}</span>}
        <Button disabled={busy || !!error || count!==items.length} onClick={()=>send("finish")}>{tr("Chấm lượt luyện")}</Button>
      </div>
      <div className={e.main}>
        {shared && <div lang="ja" className={s.passage}><Passage item={items[0]} full/></div>}
        {items.map((r,i)=><div className={s.item} key={r.index}>
          {r.sound && <Asset name={r.sound} book={book}/>}
          <Question item={shared?{...r,passage:undefined}:r} book={book} mark={marks[i]} locked={busy||!!error}
            choose={v=>send("save",i,v)}/>
          {!r.options.some(Boolean) && <div className={e.numbers+" mt-3"}>
            {Array.from({length:r.choices},(_,n)=><button aria-pressed={marks[i]===n+1}
              key={n} disabled={busy||!!error} onClick={()=>send("save",i,n+1)}>{n+1}</button>)}
          </div>}
        </div>)}
      </div>
      <div className={s.control}>
        <Button variant="ghost" disabled={busy||!!error} onClick={()=>send("discard")}>{tr("Kết thúc không chấm")}</Button>
        <Button variant="outline" disabled={busy} onClick={home}>{tr("Quay lại danh sách")}</Button>
      </div>
    </>}
  </div>;
}
