import {CircleCheck,Clock3,MinusCircle,XCircle} from "lucide-react";
import {useI18n} from "@/i18n/client";
import type {Report} from "./report";

export function Recap({report,me}:{report:Report;me:string}){
  const tr=useI18n();
  const p=report.details.find(row=>row.id===me);
  if(!p)return null;
  const total=report.items.length;
  const wrong=p.answered-p.right;
  return <section className="personal-recap surface">
    <div className="live-line">
      <h2>{tr("Kết quả của bạn")}</h2>
      <strong>{p.right}/{total} · {Math.round(p.right*100/total)}%</strong>
    </div>
    <div className="recap-bar" aria-hidden="true">
      <i style={{flex:p.right}}/><i style={{flex:wrong}}/><i style={{flex:total-p.answered}}/>
    </div>
    <div className="recap-key">
      <span><CircleCheck/>{tr("Đúng")} <b>{p.right}</b></span>
      <span><XCircle/>{tr("Sai")} <b>{wrong}</b></span>
      <span><MinusCircle/>{tr("Bỏ trống")} <b>{total-p.answered}</b></span>
      {p.average!=null&&<span><Clock3/>{tr("Trung bình {0}s mỗi câu",(p.average/1000).toFixed(1))}</span>}
    </div>
  </section>;
}
