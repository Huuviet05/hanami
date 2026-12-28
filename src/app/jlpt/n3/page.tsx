import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { Frame } from "@/features/account/frame";
import { learner } from "@/features/study/repository";
import { WorkbookReader } from "@/features/jlpt/workbook/reader";

export async function generateMetadata() {
  const tr = await getI18n();
  return { title: tr("Làm bài N3 từ tuyển tập chính thức") };
}

export default async function WorkbookPage() {
  const [user, tr] = await Promise.all([learner(), getI18n()]);
  return (
    <Frame role={user.role}>
      <Link className="inline-flex min-h-11 items-center gap-1 font-semibold text-muted hover:text-accent"
        href="/jlpt?level=N3&view=books"><ChevronLeft size={18}/>{tr("Tra cứu JLPT")}</Link>
      <WorkbookReader key={user.id} owner={user.id} />
    </Frame>
  );
}
