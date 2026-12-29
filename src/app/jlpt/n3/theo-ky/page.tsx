import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { Frame } from "@/features/account/frame";
import { learner } from "@/features/study/repository";
import { SessionReader } from "@/features/jlpt/session/reader";

export async function generateMetadata() {
  const tr = await getI18n();
  return { title: tr("Luyện N3 theo kỳ") };
}

export default async function SessionPage({ searchParams }: PageProps<"/jlpt/n3/theo-ky">) {
  const [user, params, tr] = await Promise.all([learner(), searchParams, getI18n()]);
  const period = typeof params.ky === "string" ? params.ky : "";
  return (
    <Frame role={user.role}>
      <Link className="inline-flex min-h-11 items-center gap-1 font-semibold text-muted hover:text-accent"
        href="/jlpt?level=N3"><ChevronLeft size={18}/>{tr("Tra cứu JLPT")}</Link>
      <SessionReader key={user.id + period} owner={user.id} period={period}/>
    </Frame>
  );
}
