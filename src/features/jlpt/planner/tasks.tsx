import Link from "next/link";
import { ArrowRight, BookOpen, Check, RotateCcw, Target } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Button, buttonVariants } from "@/components/ui/button";
import { Start } from "@/features/study/catalog";
import { names, type Kind } from "../coach/plan";
import { kinds } from "../review/breakdown";
import { label } from "../session/cache";
import { duration } from "./pace-table";
import type { dailyEvidence, PlannerData, Slot, Topic } from "./calendar";
import s from "./planner.module.css";

type Props={data:PlannerData;slot:Slot;evidence:ReturnType<typeof dailyEvidence>;
  choices:Topic[];prefer:(kind:Kind)=>void;busy:boolean;open:(cmd:object)=>void;preview:boolean;minutes:number};

export function Tasks({data,slot,evidence,busy,open,preview,minutes,choices,prefer}:Props) {
  const tr=useI18n();
  const title=(k:Kind)=>tr(kinds[names[k]]);
  const {lesson,topics}=slot;
  const {pending,completed,sufficient,speeds}=evidence;
  const current=slot.date===data.state.today;
  const done=current?completed:[];
  const ongoing=current?pending:undefined;
  const practice=topics;
  const complete=done.length>0 && !practice.length && !ongoing;
  const budget=minutes*60;
  const planned=slot.usedSeconds+slot.lessonSeconds+topics.reduce((n,t)=>n+t.size*speeds[t.kind].seconds,0);
  const timeLimited=evidence.topics.some(t=>!done.some(d=>d.kind===t.kind)) && !practice.length && !ongoing;
  const baseline=!sufficient || !data.overview.papers.length;
  return <div>
    <section className={s.budget} aria-live="polite">
      <div><b>{tr("Dự kiến {0} / {1} phút",duration(planned),minutes)}</b>
        <progress value={Math.min(planned,budget)} max={budget} aria-label={tr("Thời lượng dự kiến")}/>
      </div>
      <p>{lesson && tr("Dành {0} cho bài học",duration(slot.lessonSeconds))}
        {lesson && " · "}{tr("{0} câu mới được xếp",topics.reduce((n,t)=>n+t.size,0))}
        {slot.usedSeconds>0 && " · "+tr("Đã làm và đang dở khoảng {0}",duration(slot.usedSeconds))}</p>
      {planned>budget && <p>{tr("Vượt thời lượng dự kiến. Bạn vẫn có thể hoàn thành buổi đang dở.")}</p>}
    </section>
    {lesson && <article className={s.task}>
      <BookOpen aria-hidden/>
      <div><small>{lesson.completed?tr("Đã hoàn thành"):lesson.active?tr("Đang học"):tr("Bài học")}</small>
        <h3>{lesson.title}</h3>
      </div>
      {lesson.completed?<Check aria-label={tr("Đã hoàn thành")}/> : !preview &&
        (lesson.active?<Link className={buttonVariants()} href={"/luot-hoc/"+lesson.active}>{tr("Học tiếp")}</Link>:
          <Start code={lesson.lesson_id} label={tr("Bắt đầu")}/>)}
    </article>}
    {done.map(d=><article key={d.id} className={s.task}>
      <Check aria-hidden/>
      <div><small>{tr("Đã hoàn thành")} · {tr("Đúng {0}/{1} câu",d.score!,d.positions.length)}</small>
        <h3>{title(d.kind)}</h3></div>
      {!preview && <Button variant="outline" disabled={busy} onClick={()=>open({op:"read",id:d.id})}>{tr("Chữa bài")}</Button>}
    </article>)}
    {ongoing && <article className={s.task}>
      <RotateCcw aria-hidden/>
      <div><small>{tr("Buổi luyện đang dở")}</small><h3>{title(ongoing.kind)}</h3></div>
      {!preview && <Button disabled={busy} onClick={()=>open({op:"read",id:ongoing.id})}>{tr("Tiếp tục luyện")}</Button>}
    </article>}
    {practice.map((t,i)=><article key={i} className={s.task}>
      <Target aria-hidden/>
      <div>
        <small>{tr("Luyện theo năng lực")} · <span lang="ja">{names[t.kind]}</span></small>
        <h3>{title(t.kind)}</h3>
        <p className={s.pace}>{tr("Khoảng {0} cho {1} câu",duration(t.size*speeds[t.kind].seconds),t.size)}
          {" · "}{tr("{0} giây mỗi câu",speeds[t.kind].seconds)}</p>
        <p>{tr("14 ngày qua · Đúng {0}/{1} câu đã trả lời",t.correct,t.total)}</p>
        {!preview && <>
          <p>{tr("Nguồn luyện")} · N3 {label(t.period)}</p>
          {i===0 && choices.length>1 && <label>{tr("Đổi dạng câu")}
            <select value={t.kind} disabled={busy} onChange={e=>prefer(e.target.value as Kind)}>
              {choices.map(a=><option key={a.kind} value={a.kind}>{title(a.kind)} · {a.correct}/{a.total}</option>)}
            </select></label>}
        </>}
      </div>
      {!preview && <Button disabled={busy||!!ongoing} onClick={()=>open({op:"start",source_id:t.source,kind:t.kind,limit:t.size})}>
        {busy?tr("Đang tải…"):tr("Luyện {0} câu mới",t.size)}<ArrowRight/></Button>}
    </article>)}
    {!practice.length && !ongoing && !complete && <div className={s.rest}>
      <p>{timeLimited?tr("Chưa đủ thời gian cho một nhóm câu. Hãy tăng số phút hoặc chọn buổi ôn.") : baseline?tr("Cần ít nhất 5 câu đã trả lời cùng dạng trong 14 ngày. Học tiếp bài N3 hoặc thi thử để nhận gợi ý."):
        tr("Chưa có câu mới phù hợp. Hãy ôn lại trong Sổ lỗi.")}</p>
      {!preview && !timeLimited && <Link href={baseline?"/jlpt/n3/thi-thu":"/so-loi/n3"}>
        {baseline?tr("Thi thử JLPT N3"):tr("Sổ lỗi thi thử N3")}<ArrowRight size={17}/></Link>}
    </div>}
    {complete && !ongoing && <p className={s.note}>{tr("Đã đủ lượt luyện hôm nay.")}</p>}
    {!!practice.length && <p className={s.note}>{tr("Ưu tiên dạng có tỷ lệ đúng thấp. Đổi dạng đầu tiên sẽ xếp lại các câu còn vừa thời gian.")}</p>}
  </div>;
}
