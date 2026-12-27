import { getI18n } from "@/i18n/server";
export default async function AnalyticsLoading() {
  const tr = await getI18n();
  return (
    <div className="account mx-auto grid hanami-frame gap-5 py-10" aria-busy="true" aria-live="polite">
      <span className="sr-only">{tr("Đang tải thống kê học tập…")}</span>
      <div className="hanami-skeleton h-10 w-64" />
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="hanami-skeleton h-28" />
        <div className="hanami-skeleton h-28" />
        <div className="hanami-skeleton h-28" />
      </div>
      <div className="hanami-skeleton h-64" />
    </div>
  );
}
