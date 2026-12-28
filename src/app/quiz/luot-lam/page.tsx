import Link from "next/link";
import {ChevronRight} from "lucide-react";
import {requireAccount} from "@/features/account/session";
import {getI18n} from "@/i18n/server";
import {journal} from "@/features/quiz-journal/repository";
import {base,type Summary} from "@/features/quiz-journal/model";
import {formatDateTime,modeLabels,type QuizMode} from "@/features/quiz/model";
import "./journal.css";

export default async function List({searchParams}:PageProps<"/quiz/luot-lam">){
  await requireAccount();
  const tr=await getI18n();
  const offset=Math.max(0,Math.min(1000000,Math.trunc(Number((await searchParams).offset)||0)));
  const data=await journal<{items:Summary[]}>({op:"list",offset});
  if(!data)return <p role="alert">{tr("Chưa tải được lịch sử. Hãy thử lại.")}</p>;
  return <section className="journal">
    <h1>{tr("Lượt làm của tôi")}</h1>
    <p className="studio-muted">{tr("Mỗi lượt đã hoàn thành được lưu riêng. Chọn một lượt để xem lời giải hoặc luyện lại.")}</p>
    {!data.items.length&&<p className="py-6">{tr("Chưa có lượt làm nào.")} <Link className="studio-link" href="/quiz">{tr("Khám phá quiz")}</Link></p>}
    <div className="jr-list">
      {data.items.slice(0,30).map(r=>{
        const classic=Object.hasOwn(modeLabels,r.mode);
        return <Link className="jr-run" key={r.id} href={base+"/"+r.id+(classic?"?classic=1":"")}>
          <div><h2>{classic?tr(modeLabels[r.mode as QuizMode]):r.mode==="retry"?tr("Luyện lại câu sai"):r.title==="Bộ thẻ cá nhân"?tr(r.title):r.title}</h2>
            <small>{formatDateTime(r.ended,"Asia/Ho_Chi_Minh",tr.locale)} · UTC+7 · {tr("{0}/{1} câu đúng",r.correct,r.total)}</small></div>
          <strong>{r.total?Math.round(r.correct*100/r.total)+"%":"—"}</strong><ChevronRight size={19}/>
        </Link>;
      })}
    </div>
    <div className="studio-head">
      {offset>0&&<Link className="studio-link" href={base+"?offset="+Math.max(0,offset-30)}>{tr("Trang trước")}</Link>}
      {data.items.length>30&&<Link className="studio-link" href={base+"?offset="+(offset+30)}>{tr("Trang sau")}</Link>}
    </div>
  </section>;
}
