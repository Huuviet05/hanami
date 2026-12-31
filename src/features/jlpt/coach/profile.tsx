import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpenCheck, RotateCcw } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Button } from "@/components/ui/button";
import { sections, subjects, type Subject } from "../workbook/plan";
import { label } from "../session/cache";
import { kinds } from "../review/breakdown";
import { analyse,accuracy,recommend } from "./stats";
import { names,plan,type Overview,type Kind } from "./plan";
import { Chart } from "./chart";
import s from "./coach.module.css";

type Props={data:Overview;busy:boolean;open:(cmd:object)=>void;initial?:Kind;source?:string};

export function Profile({data,busy,open,initial,source}:Props) {
  const tr=useI18n();
  const [skill,filter]=useState<Subject|"">("");
  const [choice,choose]=useState(initial);
  const {trend,ranking,overall,periods}=useMemo(()=>analyse(data.papers,skill),[data,skill]);
  const focus=recommend(data,ranking,choice);
  const from=focus.kind===initial && data.papers.some(p=>p.id===source) ? source! : focus.source;
  const next=plan(data,focus.kind,from);
  const pending=data.drills.find(d=>d.status==="open");
  const past=data.drills.filter(d=>d.status==="done");
  const recurring=ranking.filter(r=>r.misses>1);
  const title=(kind:Kind)=>tr(kinds[names[kind]]);
  function pick(kind:Kind) {
    choose(kind);
    document.getElementById("n3-next")?.focus();
  }
  return <>
    <div role="group" aria-label={tr("Kỹ năng")} className={s.tabs}>
      {(["",...sections] as const).map(k=><button type="button" key={k} aria-pressed={k===skill}
        onClick={()=>{filter(k);choose(undefined);}}>{k ? tr(subjects[k]) : tr("Cả bài")}</button>)}
    </div>
    <div className={s.summary}>
      <Chart key={skill} trend={trend}/>
      <aside className={s.recommend} id="n3-next" tabIndex={-1}>
        <span className={s.kicker}>{pending ? tr("Buổi luyện đang dở") : choice ? tr("Dạng đã chọn") :
          focus.misses>1 ? tr("Lỗi lặp lại") : focus.wrong ? tr("Ưu tiên ôn") : focus.blank ? tr("Bổ sung câu bỏ trống") : tr("Luyện thêm")}</span>
        <h2>{title(pending?.kind ?? focus.kind)}</h2>
        {pending ? <>
          <p>{label(pending.period)} · {tr("{0} câu",pending.positions.length)}</p>
          <Button disabled={busy} onClick={()=>open({op:"read",id:pending.id})}><RotateCcw/>{tr("Tiếp tục luyện")}</Button>
          <small>{tr("Hoàn thành hoặc kết thúc buổi đang dở trước khi tạo buổi mới.")}</small>
        </> : <>
          <p>{tr("Sai ở {0}/{1} kỳ",focus.misses,periods)} · {tr("Sai {0} · Bỏ trống {1}",focus.wrong,focus.blank)}</p>
          {next ? <>
            <Button disabled={busy} onClick={()=>open({op:"start",kind:focus.kind,source_id:from})}>
              {busy ? tr("Đang tải…") : tr("Luyện {0} câu mới",next.positions.length)}<ArrowRight/>
            </Button>
            <small>{tr("Nguồn luyện")} · N3 {label(next.period)} · <span lang="ja">{names[focus.kind]}</span></small>
          </> : <p>{tr("Không còn câu mới cùng dạng. Chọn dạng khác hoặc xem lại lời giải.")}</p>}
          <Link href={"/jlpt/n3/thi-thu?luot="+from}>{tr("Mở bài thi gốc")}<ArrowRight size={16}/></Link>
        </>}
      </aside>
    </div>
    <div className={s.head}>
      <h2>{tr("Điểm yếu theo dạng câu")}</h2>
      <strong>{accuracy(overall)}% · {tr("Đúng {0}/{1} câu",overall.correct,overall.total)}</strong>
    </div>
    <p className={s.hint}>{tr("Lấy lần nộp gần nhất của mỗi kỳ. Chỉ đánh dấu lỗi lặp lại khi sai cùng dạng ở ít nhất hai kỳ.")}</p>
    <p className={s.hint}>{tr("{0} lượt thi · {1} kỳ · {2} dạng sai lặp lại",trend.length,periods,recurring.length)} · {tr("Tỷ lệ đúng không phải điểm JLPT chính thức.")}</p>
    <ul className={s.types}>{ranking.map(g=><li key={g.kind}>
      <button type="button" aria-pressed={!pending && focus.kind===g.kind} onClick={()=>pick(g.kind)} disabled={!!pending}>
        <span><b>{title(g.kind)}</b><small>{tr(subjects[g.subject])} · <span lang="ja">{names[g.kind]}</span></small></span>
        <span><b>{tr("Đúng {0}/{1} câu",g.correct,g.total)}</b><small>{tr("Sai {0} · Bỏ trống {1}",g.wrong,g.blank)}</small></span>
        <span className={g.misses>1?s.repeat:undefined}>{tr("Sai ở {0}/{1} kỳ",g.misses,periods)}</span>
        {!pending && <ArrowRight size={17}/>}
      </button>
    </li>)}</ul>
    <div className={s.head}><h2><BookOpenCheck size={20}/>{tr("Lịch sử luyện cùng dạng")}</h2></div>
    <p className={s.hint}>{tr("Buổi luyện dùng câu từ kỳ khác, tối đa 5 câu và giữ nguyên nhóm đọc. Kết quả luyện tách riêng khỏi điểm thi.")}</p>
    {past.map(d=><button className={s.past} key={d.id} disabled={busy} onClick={()=>open({op:"read",id:d.id})}>
      <span><b>{title(d.kind)}</b><small>N3 · {label(d.period)} · {new Date(d.ended_at!).toLocaleDateString("vi-VN")}</small></span>
      <b>{tr("Đúng {0}/{1} câu",d.score!,d.positions.length)}</b><ArrowRight size={16}/>
    </button>)}
  </>;
}
