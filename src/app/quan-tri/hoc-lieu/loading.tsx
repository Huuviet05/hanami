import { getAdminI18n } from "@/i18n/admin";
export default async function CmsLoading() {
  const tr = await getAdminI18n();
  return (
    <div className="account mx-auto grid hanami-frame gap-5 py-10" aria-busy="true" aria-live="polite">
      <span className="sr-only">{tr("Đang tải kho học liệu…")}</span>
      <div className="hanami-skeleton h-10 w-72" />
      <div className="cms-metrics">
        <div className="hanami-skeleton h-20" />
        <div className="hanami-skeleton h-20" />
        <div className="hanami-skeleton h-20" />
        <div className="hanami-skeleton h-20" />
      </div>
      <div className="hanami-skeleton h-72" />
    </div>
  );
}
