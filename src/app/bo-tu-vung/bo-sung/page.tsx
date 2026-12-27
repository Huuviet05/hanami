import { getI18n } from "@/i18n/server";
import { Frame } from "@/features/account/frame";
import Link from "next/link";
import { learner } from "@/features/study/repository";
import { ActivityTracker } from "@/features/study/activity-tracker";
import { JLPT_LEVELS, type JlptLevel } from "@/features/content/shared/types";
import { wordSetOverviewSchema } from "@/features/word-sets/model";
import { WordSetsBrowser } from "@/features/word-sets/browser";

export async function generateMetadata() {
  const tr = await getI18n();
  return { title: tr("Bài bổ sung") };
}

export default async function WordSetsPage() {
  const tr = await getI18n();
  const user = await learner();
  const { data, error } = await user.db.rpc("list_word_sets", { filters: {} });
  const parsed = wordSetOverviewSchema.safeParse(data);
  const initialLevel: JlptLevel = (JLPT_LEVELS as readonly string[]).includes(user.target)
    ? (user.target as JlptLevel)
    : "N5";

  return (
    <Frame role={user.role}>
      <ActivityTracker />
      <Link className="inline-flex min-h-11 items-center font-semibold text-accent" href="/bo-tu-vung">{tr("← Từ vựng")}</Link>
      <h1 className="mb-5">{tr("Bài bổ sung")}</h1>
      {error || !parsed.success ? (
        <p role="alert" className="my-6 text-accent">
          {tr("Chưa tải được danh sách bộ từ vựng. Vui lòng tải lại trang.")}
        </p>
      ) : (
        <WordSetsBrowser initialOverview={parsed.data} initialLevel={initialLevel} />
      )}
    </Frame>
  );
}
