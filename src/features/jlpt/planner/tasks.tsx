import { useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Check, RotateCcw, Target } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Button, buttonVariants } from "@/components/ui/button";
import { Start } from "@/features/study/catalog";
import { names, type Kind } from "../coach/plan";
import { kinds } from "../review/breakdown";
import { label } from "../session/cache";
import type { dailyEvidence, PlannerData, Slot } from "./calendar";
import s from "./planner.module.css";

type Props={data:PlannerData;slot:Slot;evidence:ReturnType<typeof dailyEvidence>;
  busy:boolean;open:(cmd:object)=>void;preview:boolean;minutes:number};

export function Tasks({data,slot,evidence,busy,open,preview,minutes}:Props) {
  const tr=useI18n();
  const title=(k:Kind)=>tr(kinds[names[k]]);
  const [override,change]=useState<Kind>();
  const {lesson,topics}=slot;
  const {pending,completed,sufficient}=evidence;
  const current=slot.date===data.state.today;
  const done=current?completed:[];
  const ongoing=current?pending:undefined;
  const available=evidence.topics.filter(t=>!done.some(d=>d.kind===t.kind) && t.kind!==ongoing?.kind &&
    !topics.slice(1).some(r=>r.kind===t.kind));
  const first=available.find(t=>t.kind===override) ?? topics[0];
  const practice=first?[first,...topics.slice(1)]:[];
  const complete=done.length>=slot.quota;
  const baseline=!sufficient || !data.overview.papers.length;
  return <div>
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
        <p>{tr("14 ngày qua · Đúng {0}/{1} câu đã trả lời",t.correct,t.total)}</p>
        {!preview && <>
          <p>{tr("Nguồn luyện")} · N3 {label(t.period)}</p>
          {i===0 && available.length>1 && <label>{tr("Đổi dạng câu")}
            <select value={t.kind} disabled={busy} onChange={e=>change(e.target.value as Kind)}>
              {available.map(a=><option key={a.kind} value={a.kind}>{title(a.kind)} · {a.correct}/{a.total}</option>)}
            </select></label>}
        </>}
      </div>
      {!preview && <Button disabled={busy||!!ongoing} onClick={()=>open({op:"start",source_id:t.source,kind:t.kind})}>
        {busy?tr("Đang tải…"):tr("Luyện {0} câu mới",t.size)}<ArrowRight/></Button>}
    </article>)}
    {!practice.length && !ongoing && !complete && <div className={s.rest}>
      <p>{baseline?tr("Cần ít nhất 5 câu đã trả lời cùng dạng trong 14 ngày. Học tiếp bài N3 hoặc thi thử để nhận gợi ý."):
        tr("Chưa có câu mới phù hợp. Hãy ôn lại trong Sổ lỗi.")}</p>
      {!preview && <Link href={baseline?"/jlpt/n3/thi-thu":"/so-loi/n3"}>
        {baseline?tr("Thi thử JLPT N3"):tr("Sổ lỗi thi thử N3")}<ArrowRight size={17}/></Link>}
    </div>}
    {complete && !ongoing && <p className={s.note}>{tr("Đã đủ lượt luyện hôm nay.")}</p>}
    {(!!practice.length||ongoing) && <p className={s.note}>
      {tr("Mục tiêu {0} phút · Tối đa {1} lượt luyện. Ưu tiên dạng có tỷ lệ đúng thấp.",minutes,slot.quota)}
    </p>}
  </div>;
}
