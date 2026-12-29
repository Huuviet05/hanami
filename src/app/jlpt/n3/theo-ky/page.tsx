import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { Frame } from "@/features/account/frame";
import { requireAccount } from "@/features/account/session";
import { isSession } from "@/features/jlpt/session/cache";
import { SessionReader } from "@/features/jlpt/session/reader";

export async function generateMetadata() {
  const tr = await getI18n();
  return { title: tr("Luyện N3 theo kỳ") };
}

export default async function SessionPage({ searchParams }: PageProps<"/jlpt/n3/theo-ky">) {
  const [user, params, tr] = await Promise.all([requireAccount(), searchParams, getI18n()]);
  const { data } = await user.db.rpc("n3_progress", { payload: {} });
  const latest = data && typeof data === "object" && !Array.isArray(data) && data.available === true ? data : null;
  const period = isSession(params.ky) ? params.ky : isSession(latest?.period) ? latest.period : "";
  const subject = latest?.period === period ? latest.subject : null;
  return (
    <Frame role={user.role}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
      <Link className="inline-flex min-h-11 items-center gap-1 font-semibold text-muted hover:text-accent"
        href="/jlpt?level=N3"><ChevronLeft size={18}/>{tr("Tra cứu JLPT")}</Link>
      <Link className="inline-flex min-h-11 items-center font-semibold text-accent" href="/jlpt/n3/thi-thu">{tr("Thi thử JLPT N3")}</Link>
      </div>
      <SessionReader key={user.id + period} owner={user.id} period={period} online={!!latest}
        initialSubject={subject === "G" || subject === "R" || subject === "L" ? subject : "V"}/>
    </Frame>
  );
}
