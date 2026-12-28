import Link from "next/link";
import { getI18n } from "@/i18n/server";
import { requireAccount } from "@/features/account/session";
import { historyList } from "@/features/quiz-studio/repository";
import { errors } from "@/features/quiz-studio/model";
export default async function Page(){
  await requireAccount();
  const [data,tr]=await Promise.all([historyList(),getI18n()]);
  return <section className="studio-stack">
    <h1>{tr("Trận bạn tổ chức")}</h1>
    {"error" in data ? <p role="alert">{tr(errors[data.error])}</p>:!data.reports.length ?
      <p>{tr("Kết thúc một trận để lưu báo cáo tại đây.")}</p> :
      data.reports.map(r=><article key={r.id} className="studio-row">
        <div><h2>{r.title}</h2>
          <p>{new Date(r.ended).toLocaleString(tr.locale,{timeZone:"Asia/Ho_Chi_Minh"})} · {tr("{0} người",r.count)} · {tr(r.teams?"Thi theo đội":"Cá nhân")}</p>
        </div>
        <Link className="studio-link" href={"/quiz/bao-cao/"+r.id}>{tr("Xem báo cáo")}</Link>
      </article>)}
  </section>;
}
