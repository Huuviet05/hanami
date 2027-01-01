"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, ArrowRight, CalendarDays, ChartNoAxesCombined, Flag, Info } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { examApi, ExamError } from "../exam/client";
import { Button, buttonVariants } from "@/components/ui/button";
import { dateLabel } from "../planner/editor";
import { label } from "../session/cache";
import { subjects } from "../workbook/plan";
import { target, lookback, type Assessment, type Report } from "./model";
import { Skills } from "./skills";
import { Strategy } from "./strategy";
import s from "./readiness.module.css";

export function Readiness({owner}:{owner:string}) {
  const tr=useI18n();
  const [data,set]=useState<Assessment>();
  const [attempt,refresh]=useState(0);
  const [error,fail]=useState(0);
  useEffect(()=>{
    let live=true;
    examApi(owner).planner<Assessment>({op:"readiness"})
      .then(value=>{if(live)set(value);})
      .catch(e=>{if(live)fail(e instanceof ExamError?e.status:503);});
    return ()=>{live=false;};
  },[owner,attempt]);
  return <div className={s.root}>
    <nav className={s.links}>
      <Link href="/jlpt/n3/thi-thu"><ArrowLeft/>{tr("Thi thử JLPT N3")}</Link>
      <Link href="/jlpt/n3/nang-luc"><ChartNoAxesCombined/>{tr("Năng lực N3")}</Link>
      <Link href="/jlpt/n3/lich-on"><CalendarDays/>{tr("Lịch ôn thi N3")}</Link>
    </nav>
    <h1>{tr("Sẵn sàng thi N3")}</h1>
    {error!==0?<div className={s.empty} role="alert">
      <p>{error===423?tr("Hãy kết thúc lượt thi đang mở trước khi xem phân tích và luyện thêm."):
        tr("Chưa mở được báo cáo hoặc học liệu. Hãy tải lại.")}</p>
      {error===423?<Link className={buttonVariants()} href="/jlpt/n3/thi-thu">{tr("Phòng thi N3")}<ArrowRight/></Link>:
        <Button variant="outline" onClick={()=>{fail(0);refresh(n=>n+1);}}>{tr("Thử lại")}</Button>}
    </div>:!data?<p role="status">{tr("Đang tải…")}</p>:data.status==="report"?<>
      <Summary report={data}/>
      <Skills report={data}/>
      <Strategy report={data}/>
      <details className={s.method}>
        <summary><Info/>{tr("Hanami đánh giá thế nào?")}</summary>
        <p>{tr("Xét tối đa 3 kỳ trong 60 ngày, chỉ lấy lần nộp mới nhất mỗi kỳ. Chỉ kết luận khi có ít nhất 2 kỳ trả lời từ 80% số câu ở từng kỹ năng.")}</p>
        <p>{tr("Mốc ôn tập là 70% đúng trên toàn bộ câu của mỗi kỹ năng. Câu bỏ trống vẫn tính vào tổng. Chỉ gợi ý dạng yếu khi đã trả lời ít nhất 5 câu cùng dạng.")}</p>
        <p>{tr("Dùng từ 95% thời gian phần viết là sát giờ. Chỉ dùng dự báo để cảnh báo khi ít nhất một nửa số câu thuộc các dạng đã có tốc độ đo được. Phần nghe theo nhịp phát.")}</p>
        <p>{tr("Cần ít nhất hai lượt đo ở mỗi phần để xác nhận nhịp làm bài. Bỏ qua phần nộp trước khi dùng 20% thời gian. Mốc chuyển sang đọc hiểu dựa trên tốc độ và tỷ lệ sai của bạn.")}</p>
        <p>{tr("Các lượt đã dùng")}</p>
        <div className={s.links}>{data.periods.map(p=>
          <Link key={p.id} href={"/jlpt/n3/thi-thu?luot="+p.id}>
            N3 {label(p.period)} · {dateLabel(p.day,tr.locale,true)}<ArrowRight/>
          </Link>)}</div>
      </details>
    </>:<div className={s.empty}>
      <Flag aria-hidden/>
      <h2>{data.status==="stale"?tr("Cần một kết quả mới"):tr("Bắt đầu với một đề N3")}</h2>
      <p>{data.status==="stale"?tr("Chưa có lượt thi nào trong {0} ngày qua.",lookback):
        tr("Nộp đủ ba phần để xem kỹ năng và thời gian. Làm thêm một kỳ khác để so sánh.")}</p>
      <Link className={buttonVariants()} href="/jlpt/n3/thi-thu">{tr("Thi thử JLPT N3")}<ArrowRight/></Link>
    </div>}
  </div>;
}

function Summary({report:r}:{report:Report}) {
  const tr=useI18n();
  const {overall,skills,periods,level}=r;
  const met=skills.filter(g=>!g.limited && !g.below).length;
  const titles={
    incomplete:tr("Chưa đủ câu trả lời"),single:tr("Cần thêm một kỳ thi"),
    skills:tr("Ưu tiên {0}",tr(subjects[r.primary]).toLocaleLowerCase(tr.locale)),time:tr("Cần luyện nhịp làm bài"),
    verify:tr("Cần kiểm tra thêm thời gian"),ready:tr("Đã đạt các mốc ôn tập"),
  };
  const reasons={
    incomplete:tr("Hãy làm đủ cả bốn kỹ năng. Câu bỏ trống chưa cho biết bạn yếu kiến thức ở đâu."),
    single:tr("Hãy làm một đề khác để kiểm tra độ ổn định của kết quả."),
    skills:tr("Chọn kỹ năng bên dưới để xem dạng câu thường sai và bài luyện phù hợp."),
    time:tr("Cả bốn kỹ năng đã đạt mốc. Hãy thử các mốc chuyển phần ở dưới."),
    verify:tr("Tỷ lệ đúng đã đạt mốc. Cần thêm lượt thi có thời gian hợp lệ ở cả ba phần."),
    ready:tr("Duy trì nhịp làm bài và kiểm tra lại bằng một đề khác."),
  };
  return <>
    <section className={s.hero}>
      <div>
        <small>{tr("{0} kỳ gần nhất trong {1} ngày",periods.length,lookback)} · {tr("Đúng {0}/{1} câu",overall.correct,overall.total)}</small>
        <h2>{titles[level]}</h2>
        <p>{reasons[level]}</p>
        <div className={s.actions}>
          {level==="skills"||level==="time"?
            <Link href="/jlpt/n3/lich-on">{tr("Mở lịch ôn")}<ArrowRight/></Link>:
            <Link href="/jlpt/n3/thi-thu">{tr("Thi thử JLPT N3")}<ArrowRight/></Link>}
          {r.timeWarning && <a href="#n3-time"><AlertTriangle/>{tr("Xem cảnh báo thời gian")}</a>}
        </div>
      </div>
      <div className={s.seal}>
        <b>{met}<span> / 4</span></b>
        <strong>{tr("Kỹ năng đạt mốc {0}%",target)}</strong>
      </div>
    </section>
    <p className={s.note}>{tr("Mốc tự đánh giá của Hanami, không quy đổi thành điểm hay xác suất đỗ JLPT.")}</p>
  </>;
}
