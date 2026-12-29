import Link from "next/link";
import { BookOpen, CalendarDays, Timer } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { getI18n } from "@/i18n/server";
import { Frame } from "@/features/account/frame";
import { learner } from "@/features/study/repository";
import { getPracticeOverview } from "@/features/quiz/repository";
import { JlptSetup } from "@/features/quiz/jlpt-setup";
import { ActivityTracker } from "@/features/study/activity-tracker";
import { inventory, selection } from "@/features/jlpt/catalog";
import { bankVersion } from "@/features/jlpt/forms";
import { archiveQuery, archiveUrl } from "@/features/jlpt/sources";
import { SourceBrowser } from "@/features/jlpt/source-browser";
import styles from "@/features/jlpt/archive.module.css";

export async function generateMetadata() {
  const tr = await getI18n();
  return { title: tr("Tra cứu JLPT") };
}

export default async function JlptPage({ searchParams }: PageProps<"/jlpt">) {
  const [user, params, tr] = await Promise.all([learner(), searchParams, getI18n()]);
  const query = archiveQuery(user.target, params);
  const base = archiveUrl(query);
  const tabs = [
    ["history", base, tr("Kỳ thi các năm")],
    ["books", base + "&view=books", tr("Tuyển tập chính thức")],
    ["practice", base + "&view=practice", tr("Bài luyện Hanami")],
  ] as const;
  return (
    <Frame role={user.role}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1>{tr("Tra cứu JLPT")}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/jlpt/n3/thi-thu" className={buttonVariants()}><Timer/>{tr("Thi thử JLPT N3")}</Link>
          <Link href="/jlpt/n3/theo-ky" className={buttonVariants({ variant: "outline" })}><CalendarDays/>{tr("Luyện N3 theo kỳ")}</Link>
          <Link href="/jlpt/n3" className={buttonVariants({ variant: "outline" })}><BookOpen/>{tr("Làm bài N3 từ tuyển tập chính thức")}</Link>
        </div>
      </div>
      <nav aria-label={tr("Chọn tài liệu JLPT")} className={styles.nav}>
        {tabs.map(([id, href, label]) => (
          <Link key={id} href={href} aria-current={query.view === id ? "page" : undefined}>{label}</Link>
        ))}
      </nav>
      {query.view === "practice" ? (
        <Practice user={user} params={params} />
      ) : (
        <SourceBrowser owner={user.id} period={query} showBooks={query.view === "books"} />
      )}
    </Frame>
  );
}

async function Practice({ user, params }: {
  user: Awaited<ReturnType<typeof learner>>;
  params: Record<string, unknown>;
}) {
  const [tr, overview, response] = await Promise.all([
    getI18n(), getPracticeOverview(user),
    user.db.rpc("question_bank_count", { payload: { mode: "jlpt", bank_version: bankVersion } }),
  ]);
  const bank = inventory.safeParse(response.data);
  const open = overview?.open_attempts.filter((item) => item.mode === "jlpt") ?? [];
  return (
    <>
      <ActivityTracker />
      <p className="mb-5 text-muted">{tr("Câu hỏi do Hanami biên soạn. Không thuộc đề thi các năm.")}</p>
      {bank.success ? (
        <JlptSetup key={JSON.stringify(params)} bank={bank.data} open={open} initial={selection(bank.data.facets, user.target, params)} />
      ) : (
        <p role="alert">{tr("Chưa tải được bài luyện Hanami. Hãy tải lại trang.")}</p>
      )}
    </>
  );
}
