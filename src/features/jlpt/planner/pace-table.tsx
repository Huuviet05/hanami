import { Timer } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { kinds } from "../review/breakdown";
import { names, type Kind } from "../coach/plan";
import type { Speeds } from "../pace/estimate";
import s from "./planner.module.css";

export function duration(seconds:number) {
  const minutes=Math.floor(seconds/60);
  const rest=seconds%60;
  return (minutes?minutes+"′":"")+(rest || !minutes?rest+"″":"");
}

export function PaceTable({speeds}:{speeds:Speeds}) {
  const tr=useI18n();
  const source={
    active:tr("Đã đo"),mixed:tr("Đang hiệu chỉnh"),drill:tr("Buổi luyện cũ"),
    section:tr("Theo phần thi"),default:tr("Mức tham khảo"),
  };
  return <details className={s.details}>
    <summary><Timer size={19} aria-hidden/>{tr("Thời gian theo 17 dạng câu")}</summary>
    <p className={s.note}>{tr("Tính theo tối đa 5 lượt gần nhất có thời gian hợp lệ cho mỗi dạng. Khi chưa đủ 3 câu đã đo, lịch dùng thêm ước tính ban đầu.")}</p>
    <p className={s.note}>{tr("Thời gian đọc đoạn chung được chia đều trong nhóm. Bỏ qua lúc ẩn tab và phần nghỉ quá 90 giây.")}</p>
    <ul>{(Object.keys(names) as Kind[]).map(k=>{
      const pace=speeds[k];
      return <li key={k}>
        <div><b>{tr(kinds[names[k]])}</b><small lang="ja">{names[k]}</small></div>
        <div><strong>{tr("{0} giây mỗi câu",pace.seconds)}</strong>
          <small>{source[pace.source]}{pace.count>0?" · "+tr("{0} câu",pace.count):""}</small>
        </div>
      </li>;
    })}</ul>
  </details>;
}
