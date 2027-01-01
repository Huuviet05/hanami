import { useState } from "react";
import { AlertTriangle, Check, Clock3 } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { clock, minutes, parts } from "../exam/model";
import { label } from "../session/cache";
import { allocation, type Mode, type Timing } from "./timing";
import type { Report } from "./model";
import s from "./readiness.module.css";

function Warning({row:t,working}:{row:Timing;working:number}) {
  const tr=useI18n();
  const messages={
    unfinished:tr("Còn {0} câu trống ở những lượt sát giờ.",t.blankNearLimit),
    close:tr("Sát giờ. Hãy đánh dấu câu khó và chuyển tiếp."),
    over:tr("Có nguy cơ thiếu khoảng {0} phút.",Math.ceil(((t.projected??0)-t.limit)/60)),
    missed:tr("Còn {0} câu trống khi gần hết bài nghe.",t.blankNearLimit),
    within:tr("Chưa thấy dấu hiệu thiếu giờ."),
    unmeasured:tr("Chưa đủ số đo thời gian."),
  };
  const shortage=t.projected!==null && t.projected>working*60 && t.projected<=t.limit;
  const alert=shortage || !["within","unmeasured"].includes(t.risk);
  const Icon=alert?AlertTriangle:t.risk==="within"?Check:Clock3;
  return <div className={s.warning} data-alert={alert}>
    <Icon size={18} aria-hidden/>
    <div>
      <b>{shortage && t.risk!=="unfinished"?tr("Có thể không đủ thời gian soát bài."):messages[t.risk]}</b>
      {t.peak!==null && <small>{tr("Lâu nhất {0} / {1} phút",clock(t.peak),t.limit/60)}</small>}
      {t.projected!==null && <small>{tr("Ước tính {0} theo tốc độ hiện tại",clock(t.projected))}</small>}
    </div>
  </div>;
}

export function Strategy({report}:{report:Report}) {
  const tr=useI18n();
  const [mode,choose]=useState<Mode>(report.mode);
  const a=allocation(report.expected,report.errors,mode);
  const labels=[tr("Ưu tiên làm bài"),tr("Cân bằng"),tr("Soát kỹ")];
  const review=tr("Soát bài");
  const rows=[
    {points:[[tr("Làm bài"),a.vocabulary],[review,a.vReview]] as const,
      note:tr("Khi còn {0}, quay lại các câu đã đánh dấu.",clock(a.vReview*60)),work:a.vocabulary},
    {points:[[tr("Ngữ pháp"),a.grammar],[tr("Đọc hiểu"),a.reading],[review,a.grReview]] as const,
      note:tr("Còn {0} chuyển sang đọc hiểu. Còn {1} bắt đầu soát bài.",clock(a.switchAt*60),clock(a.grReview*60)),
      work:a.grammar+a.reading},
    {points:[[tr("Theo nhịp phát"),a.listening]] as const,
      note:tr("Nghe theo thứ tự, trả lời từng đoạn. Không để dành câu nghe đến cuối."),work:a.listening},
  ];
  return <section className={s.section} id="n3-time" tabIndex={-1}>
    <h2>{tr("Phân bổ thời gian khi thi")}</h2>
    <p className={s.note}>{tr("Mô phỏng theo cấu trúc N3 {0}. Thử thay đổi thời gian soát bài mà không đổi đồng hồ thi.",label(report.periods[0].period))}</p>
    <div role="group" className={s.modes} aria-label={tr("Chiến lược làm bài")}>
      {([0,1,2] as const).map(index=><button key={index} type="button"
        aria-pressed={mode===index} onClick={()=>choose(index)}>
        {labels[index]}{report.mode===index && <small>{tr("Gợi ý")}</small>}
      </button>)}
    </div>
    <div aria-live="polite">
      {rows.map((row,i)=><article key={i} className={s.stage}>
        <div className={s.stageTitle}><small>0{i+1}</small><h3>{tr(parts[i])}</h3>
          <b>{tr("{0} phút",minutes[i])}</b></div>
        <div>
          <div className={s.line} aria-hidden>
            {row.points.map(([name,value])=><span key={name} style={{flex:value}} data-review={name===review}/>)}
          </div>
          <div className={s.legend}>
            {row.points.map(([name,value])=><span key={name} data-review={name===review}>
              {name} <b>{tr("{0} phút",value)}</b>
            </span>)}
          </div>
          <p>{row.note}</p>
        </div>
        <Warning row={report.timing[i]} working={row.work}/>
      </article>)}
    </div>
  </section>;
}
