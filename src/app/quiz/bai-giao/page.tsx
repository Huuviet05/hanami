import Link from "next/link";
import {requireAccount} from "@/features/account/session";
import {listAssignments} from "@/features/assignments/repository";
import {problems} from "@/features/assignments/model";
import {getI18n} from "@/i18n/server";

export default async function Page(){
  await requireAccount();
  const [data,tr]=await Promise.all([listAssignments(),getI18n()]);
  return <section className="studio-stack">
    <div className="studio-head"><h1>{tr("Bài đã giao")}</h1>
      <Link className="studio-link" href="/phong?mode=self">{tr("Giao bài tự làm")}</Link>
    </div>
    {"error" in data?<p role="alert">{tr(problems[data.error])}</p>:
      !data.items.length?<p>{tr("Bạn chưa giao bài nào.")}</p>:
      data.items.map(item=><article className="studio-row" key={item.id}>
        <div><h2>{item.title}</h2>
          <p>{tr(item.closed?"Đã kết thúc":"Hạn nộp")} · {new Date(item.end).toLocaleString(tr.locale,{timeZone:"Asia/Ho_Chi_Minh"})} (UTC+7) · {tr("{0} người",item.count)}</p>
        </div>
        <Link className="studio-link" href={"/phong/bai/"+item.id}>{tr(item.closed?"Xem báo cáo":"Xem tiến độ")}</Link>
      </article>)}
  </section>;
}
