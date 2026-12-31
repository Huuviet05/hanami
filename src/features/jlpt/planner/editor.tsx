import { Check, ChevronRight } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Button } from "@/components/ui/button";
import { addDays, weekday, type Preferences } from "./calendar";
import s from "./planner.module.css";

export const isoDay=(date:string)=>new Date(date+"T12:00:00Z");
export function dayName(day:number,locale:string,long=false) {
  return new Intl.DateTimeFormat(locale,{timeZone:"UTC",weekday:long?"long":"short"})
    .format(isoDay(addDays("2026-01-04",day)));
}
export function dateLabel(day:string,locale:string,year=false) {
  return new Intl.DateTimeFormat(locale,{timeZone:"UTC",day:"2-digit",month:"2-digit",year:year?"numeric":undefined})
    .format(isoDay(day));
}
type Props={
  today:string;goal:Preferences;busy:boolean;change:(goal:Preferences)=>void;
  cancel?:()=>void;save:()=>void;valid:boolean;
};
export function Editor({today,goal,busy,change,cancel,save,valid}:Props) {
  const tr=useI18n();
  const {target,weekdays,minutes,skip}=goal;
  function toggle(day:number) {
    change({...goal,weekdays:weekdays.includes(day)?weekdays.filter(d=>d!==day):[...weekdays,day].sort()});
  }
  return <fieldset disabled={busy} className={s.form}>
    <legend>{tr("Thiết lập lịch ôn")}</legend>
    <div className={s.inputs}>
      <label>{tr("Ngày thi mục tiêu")}
        <input type="date" value={target} min={addDays(today,1)} max={addDays(today,730)}
          onChange={e=>change({...goal,target:e.target.value})}/>
      </label>
      <label>{tr("Phút mỗi buổi")}
        <input type="number" inputMode="numeric" min={1} max={240} value={minutes||""}
          onChange={e=>change({...goal,minutes:Number(e.target.value)})}/>
      </label>
    </div>
    <fieldset>
      <legend>{tr("Các thứ rảnh")}</legend>
      <div className={s.weekdays}>{[1,2,3,4,5,6,7].map(day=>
        <button type="button" key={day} aria-label={dayName(day,tr.locale,true)}
          aria-pressed={weekdays.includes(day)} onClick={()=>toggle(day)}>
          {weekdays.includes(day) && <Check size={14}/>}{dayName(day,tr.locale)}
        </button>)}</div>
    </fieldset>
    {weekdays.includes(weekday(today)) && <label className={s.check}>
      <input type="checkbox" checked={skip} onChange={e=>change({...goal,skip:e.target.checked})}/>
      {tr("Nghỉ riêng hôm nay, dời bài chưa xong")}
    </label>}
    {(!target && weekdays.length>0 && minutes>0 && minutes<=240) ?
      <p className={s.note}>{tr("Chọn ngày từ mai đến 730 ngày tới.")}</p> : !valid && <p role="alert">{target && (target<=today || target>addDays(today,730))
      ?tr("Chọn ngày từ mai đến 730 ngày tới."):!weekdays.length?tr("Chọn ít nhất một thứ rảnh."):
      tr("Thời lượng từ 1 đến 240 phút.")}</p>}
    <div className={s.actions}>
      <Button disabled={!valid || busy} onClick={save}>{busy?tr("Đang lưu…"):tr("Lưu lịch ôn")}<ChevronRight/></Button>
      {cancel && <Button variant="ghost" onClick={cancel}>{tr("Hủy")}</Button>}
    </div>
  </fieldset>;
}
