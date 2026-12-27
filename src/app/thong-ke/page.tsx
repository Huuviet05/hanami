import { getI18n } from "@/i18n/server";
import { Frame } from "@/features/account/frame";
import { learner } from "@/features/study/repository";
import { skillAnalyticsSchema } from "@/features/analytics/model";
import { SkillsAnalyticsView } from "@/features/analytics/skills-view";

export async function generateMetadata() {
  const tr = await getI18n();
  return { title: tr("Thống kê theo kỹ năng") };
}

export default async function AnalyticsPage() {
  const tr = await getI18n();
  const user = await learner();
  const { data, error } = await user.db.rpc("skill_analytics", {
    payload: { days: 30, include_retry: false, include_hinted: false },
  });
  const parsed = skillAnalyticsSchema.safeParse(data);
  return (
    <Frame role={user.role}>
      {error || !parsed.success ? (
        <p role="alert" className="surface p-6 text-accent">
          {tr("Chưa tải được thống kê. Hãy tải lại trang.")}
        </p>
      ) : (
        <SkillsAnalyticsView initial={parsed.data} />
      )}
    </Frame>
  );
}
