import { useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, ChevronRight } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { buttonVariants } from "@/components/ui/button";
import { subjects } from "../workbook/plan";
import { names } from "../coach/plan";
import { kinds } from "../review/breakdown";
import { target, type Report, type Skill } from "./model";
import s from "./readiness.module.css";

export function Skills({report}:{report:Report}) {
  const tr=useI18n();
  const [choice,choose]=useState(report.primary);
  function select(s:Skill){
    choose(s.subject);
    const panel=document.getElementById("n3-focus");
    if(panel && panel.getBoundingClientRect().top>window.innerHeight-180)panel.scrollIntoView({block:"center"});
  }
  const skill=report.skills.find(g=>g.subject===choice)!;
  return <section className={s.section}>
    <h2>{tr("Bốn kỹ năng")}</h2>
    <div className={s.skills}>
      <div role="group" aria-label={tr("Kỹ năng")}>
        {report.skills.map(g=>{
          const percent=100*g.correct/g.total;
          const status=g.limited?tr("Ít dữ liệu"):g.below?tr("Cần ôn"):tr("Đạt mốc");
          return <button key={g.subject} type="button" aria-pressed={choice===g.subject}
            aria-controls="n3-focus" data-low={g.below || g.limited} onClick={()=>select(g)} className={s.skill}>
            <span><b>{tr(subjects[g.subject])}</b>
              <small>{tr("Đúng {0}/{1} câu",g.correct,g.total)}</small></span>
            <span>
              <span className={s.track} aria-hidden><span style={{width:percent+"%"}}/>
                <i style={{left:target+"%"}}/></span>
              <small>{tr("Sai {0} · Bỏ trống {1}",g.wrong,g.blank)}</small>
            </span>
            <span><b>{g.answered?percent.toLocaleString(tr.locale,{maximumFractionDigits:1})+"%":"—"}</b>
              <small data-alert={!g.limited && g.below}>{status}</small></span>
            <ChevronRight size={18}/>
          </button>;
        })}
      </div>
      <aside id="n3-focus" className={s.focus} aria-live="polite">
        <div><BookOpen size={17}/>{tr(subjects[choice])}</div>
        <NextStep skill={skill} pending={report.pending}/>
      </aside>
    </div>
  </section>;
}

function NextStep({skill:g,pending}:{skill:Skill;pending:boolean}) {
  const tr=useI18n();
  const focus=g.focus;
  const tips={
    V:tr("Đánh dấu từ chưa chắc, làm tiếp và quay lại khi soát bài."),
    G:tr("Tìm cấu trúc quyết định đáp án trước khi đọc lại cả câu."),
    R:tr("Đọc câu hỏi trước, rồi tìm câu trong đoạn văn làm bằng chứng."),
    L:tr("Chọn ngay sau mỗi đoạn nghe. Nếu bỏ lỡ, tập trung vào đoạn kế tiếp."),
  };
  const offered=focus && !g.limited && focus.size>0;
  return <>
    {focus && !g.limited ? <>
      <h3>{tr(kinds[names[focus.kind]])}</h3>
      <small lang="ja">{names[focus.kind]}</small>
      <p>{tr("Sai {0}/{1} câu đã trả lời ở dạng này.",focus.answered-focus.correct,focus.answered)}</p>
    </>:<h3>{g.limited?tr("Cần trả lời thêm"):!g.wrong&&!g.blank?tr("Đúng toàn bộ"):tr("Xem lại câu đã bỏ lỡ")}</h3>}
    <p>{tips[g.subject]}</p>
    {pending?<Link href="/jlpt/n3/nang-luc" className={buttonVariants()}>{tr("Tiếp tục luyện")}<ArrowRight/></Link>:
      offered?<Link className={buttonVariants()} href={"/jlpt/n3/nang-luc?dang="+focus.kind+"&luot="+focus.source}>
        {tr("Xem bài luyện {0} câu",focus.size)}<ArrowRight/></Link>:
      g.wrong || g.blank?<Link href="/so-loi/n3">{tr("Sổ lỗi thi thử N3")}<ArrowRight/></Link>:
      <Link href="/jlpt/n3/thi-thu">{tr("Thi thử JLPT N3")}<ArrowRight/></Link>}
  </>;
}
