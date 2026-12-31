import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, PencilLine } from "lucide-react";
import Link from "next/link";
import { useI18n } from "@/i18n/client";
import { Button } from "@/components/ui/button";
import { addDays, dailyEvidence, distance, schedule, weekday, type PlannerData, type Preferences } from "./calendar";
import type { Kind } from "../coach/plan";
import { PaceTable } from "./pace-table";
import { Editor, dayName, dateLabel } from "./editor";
import { Tasks } from "./tasks";
import s from "./planner.module.css";

type Props={data:PlannerData;save:(g:Preferences|null)=>void;open:(cmd:object)=>void;busy:boolean};
export function Agenda({data,save,open,busy}:Props) {
  const tr=useI18n();
  const {today,zone,goal,budget}=data.state;
  const [editing,edit]=useState(!goal);
  const [draft,update]=useState<Preferences>(goal??{target:"",weekdays:[1,2,3,4,5],minutes:budget,skip:false});
  const [selected,select]=useState(today);
  const [preferred,prefer]=useState<Kind>();
  const prefs=editing?draft:goal!;
  const evidence=useMemo(()=>dailyEvidence(data),[data]);
  const result=useMemo(()=>schedule(data,prefs,evidence,preferred),[data,prefs,evidence,preferred]);
  const {days,missing,slots}=result;
  const valid=days>0 && days<=730 && !!prefs.weekdays.length &&
    Number.isInteger(prefs.minutes) && prefs.minutes>0 && prefs.minutes<=240;
  const expired=!editing && days<=0;
  const position=Math.floor(distance(today,selected)/7)*7;
  const visible=Array.from({length:7},(_,i)=>addDays(today,position+i)).filter(d=>d<=prefs.target);
  const byDate=new Map(slots.map(slot=>[slot.date,slot]));
  const day=(d:string)=>dateLabel(d,tr.locale,true);
  const next=slots.find(slot=>slot.date>selected);
  function change(g:Preferences) {
    update(g);
    if(selected>=g.target || !g.target)select(today);
  }
  function begin(skip=false) {
    update({...goal!,skip:skip||goal!.skip});select(today);edit(true);
    window.scrollTo(0,0);
  }

  return <>
    <div className={s.sub}>
      <span>{tr("Múi giờ")} · {zone}</span>
      <Link href="/lo-trinh/n3">{tr("Lộ trình N3")}<ChevronRight size={16}/></Link>
    </div>
    {editing && <Editor goal={draft} today={today} change={change} valid={valid}
      save={()=>save(draft)} busy={busy} cancel={goal?()=>{edit(false);select(today);}:undefined}/>}
    {expired && <div className={s.alert}>
      {days===0?tr("Hôm nay là ngày thi mục tiêu. Chúc bạn thi tốt!"):tr("Ngày thi mục tiêu đã qua. Chọn ngày mới để tiếp tục.")}
    </div>}
    {(valid||expired) && <section className={s.hero}>
      <div className={s.count} aria-live="polite">
        <small>{editing?tr("Xem trước lịch ôn"):tr("Ngày thi mục tiêu")}</small>
        <strong><CalendarDays size={23}/>{day(prefs.target)}</strong>
        <p>{tr("Còn {0} ngày",Math.max(0,days))} · {tr("{0} buổi",slots.length)} · {tr("{0} phút mỗi buổi",prefs.minutes)}</p>
      </div>
      {!editing && <Button variant="outline" disabled={busy} onClick={()=>begin()}><PencilLine/>{tr("Đổi lịch")}</Button>}
    </section>}
    {valid && <>
      <div className={s.sub} aria-live="polite">
        <span>{tr("Đã học {0}/{1} bài N3",data.lessons.length-result.remaining,data.lessons.length)}
          {" · "}{tr("{0} buổi ôn",slots.filter(l=>l.review).length)}</span>
        {editing && goal && <span>{tr("Lịch đã lưu")} · {day(goal.target)} · {tr("{0} buổi",schedule(data,goal,evidence).slots.length)}</span>}
      </div>
      {editing && draft.skip && slots[0] && <p className={s.note}>
        {tr("Buổi kế tiếp")} · {day(slots[0].date)}{slots[0].lesson && " · "+slots[0].lesson.title}
      </p>}
      {(!slots.length || !!missing) && <div className={s.alert} role="status">
        {!slots.length && <span>{tr("Không có buổi nào trước ngày thi.")}</span>}
        {!!missing && <span>{tr("Còn {0} bài chưa xếp được. Hãy thêm ngày học hoặc dời ngày thi.",missing)}</span>}
      </div>}
      <section className={s.timeline} aria-label={tr("Lịch ôn thi N3")}>
        <div className={s.pager}>
          <button type="button" disabled={position===0} aria-label={tr("Tuần trước")}
            onClick={()=>select(addDays(today,position-7))}><ChevronLeft size={19}/></button>
          <button type="button" onClick={()=>select(today)}>{tr("Hôm nay")}</button>
          <button type="button" disabled={position+7>days} aria-label={tr("Tuần sau")}
            onClick={()=>select(addDays(today,position+7))}><ChevronRight size={19}/></button>
        </div>
        <div className={s.strip}>
          {visible.map(d=>{
            const slot=byDate.get(d);
            const type=d===prefs.target?tr("Ngày thi"):!slot?tr("Nghỉ"):slot.review?tr("Ôn tập"):tr("Bài học");
            return <button type="button" key={d} aria-pressed={d===selected}
              aria-label={day(d)+" · "+type} aria-current={d===today?"date":undefined}
              onClick={()=>select(d)}>
              <small>{dayName(weekday(d),tr.locale)}</small>
              <b>{dateLabel(d,tr.locale)}</b>
              <span>{type}</span>
            </button>;
          })}
        </div>
      </section>
      <div className={s.heading}>
        <h2>{selected===today?tr("Hôm nay"):dayName(weekday(selected),tr.locale,true)} · {dateLabel(selected,tr.locale)}</h2>
        {!editing && selected===today && byDate.has(today) && next &&
          <Button variant="ghost" disabled={busy} onClick={()=>begin(true)}>{tr("Dời buổi hôm nay")}</Button>}
      </div>
      {byDate.has(selected) ? <Tasks key={selected} data={data} slot={byDate.get(selected)!} evidence={evidence}
        choices={result.choices} prefer={prefer} open={open} busy={busy} preview={editing||selected!==today} minutes={prefs.minutes}/> :
        <div className={s.rest}>
          {selected===prefs.target?tr("Ngày thi"):tr("Ngày nghỉ. Lịch thẻ đến hạn vẫn giữ nguyên.")}
          {next && <Button variant="outline" onClick={()=>select(next.date)}>
            {tr("Buổi kế tiếp")} · {dateLabel(next.date,tr.locale)}<ChevronRight/>
          </Button>}
        </div>}
      <p className={s.note}>{tr("Các buổi tới sẽ cập nhật theo bài đã học và kết quả mới. Mỗi tuần dành một buổi ôn nếu còn chỗ.")}</p>
    </>}
    <PaceTable speeds={evidence.speeds}/>
    {!editing && <button type="button" className={s.stop} disabled={busy}
      onClick={()=>{if(confirm(tr("Dừng lịch ôn này? Lịch sử học và điểm thi vẫn được giữ.")))save(null);}}>
      {tr("Dừng lịch ôn")}
    </button>}
  </>;
}
