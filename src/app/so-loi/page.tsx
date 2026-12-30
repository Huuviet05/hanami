import Link from "next/link";
import { ArrowUpRight, BookOpenCheck } from "lucide-react";
import { getI18n } from "@/i18n/server";
import { Frame } from "@/features/account/frame";
import { learner } from "@/features/study/repository";
import { getMistakes } from "@/features/quiz/repository";
import { MistakeBook } from "@/features/mistakes/book";
import { ActivityTracker } from "@/features/study/activity-tracker";

export async function generateMetadata() {
  const tr = await getI18n();
  return { title: tr("Sổ lỗi") };
}
export default async function MistakesPage() {
  const tr = await getI18n();
  const user = await learner();
  const data = await getMistakes(user);
  return (
    <Frame role={user.role}>
      <ActivityTracker />
      <p className="kicker">{tr("Ghi nhận và khắc phục")}</p>
      <h1 className="mb-6">{tr("Sổ lỗi")}</h1>
      <Link href="/so-loi/n3" className="mb-6 flex min-h-14 items-center gap-3 border-y border-line py-3 font-semibold text-accent hover:underline">
        <BookOpenCheck aria-hidden/>{tr("Sổ lỗi thi thử N3")}<ArrowUpRight className="ml-auto" aria-hidden/>
      </Link>
      {data ? (
        <MistakeBook initial={data} />
      ) : (
        <p role="alert">{tr("Chưa tải được sổ lỗi. Hãy tải lại trang.")}</p>
      )}
    </Frame>
  );
}
