import Link from "next/link";
import { getI18n } from "@/i18n/server";
import { Frame } from "@/features/account/frame";
import { learner } from "@/features/study/repository";
import { getPracticeGuide, getPracticeOverview } from "@/features/quiz/repository";
import { PracticeSetup } from "@/features/quiz/setup";
import { ActivityTracker } from "@/features/study/activity-tracker";
import { jlptGroup, jlptLevel } from "@/features/quiz/model";

export async function generateMetadata() {
  const tr = await getI18n();
  return { title: tr("Luyện tập") };
}
export default async function PracticePage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const tr = await getI18n();
  const query = await searchParams;
  const group = jlptGroup.safeParse(query.group).data;
  const user = await learner();
  const bank = getPracticeOverview(user);
  const target = jlptLevel.parse(user.target);
  const [overview, guide, { data: prof }] = await Promise.all([
    bank,
    query.level || query.topic || group ? undefined : getPracticeGuide(user, bank, target),
    user.db.from("profiles").select("timezone").eq("user_id", user.id).maybeSingle(),
  ]);
  return (
    <Frame role={user.role}>
      <ActivityTracker />
      <p className="kicker">{tr("Làm bài và kiểm tra")}</p>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2"><h1>{tr("Luyện tập")}</h1>
        <Link href="/quiz/luot-lam" className="inline-flex min-h-11 items-center font-semibold text-accent">{tr("Lượt làm của tôi")}</Link></div>
      {overview ? (
        <PracticeSetup
          overview={overview}
          guide={guide}
          key={JSON.stringify([user.id, query.level, query.topic, group])}
          defaultLevel={jlptLevel.safeParse(query.level).data ?? target}
          defaultTopic={query.topic}
          defaultGroup={group}
          timezone={prof?.timezone ?? "Asia/Ho_Chi_Minh"}
          mode="quick"
        />
      ) : (
        <p role="alert">{tr("Chưa tải được ngân hàng câu hỏi. Hãy tải lại trang.")}</p>
      )}
    </Frame>
  );
}
