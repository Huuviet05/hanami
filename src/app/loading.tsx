import { getI18n } from "@/i18n/server";
export default async function RootLoading() {
  const tr = await getI18n();
  return (
    <div className="account mx-auto grid hanami-frame gap-6 py-10" aria-busy="true" aria-live="polite">
      <span className="sr-only">{tr("Đang tải không gian học tập Hanami…")}</span>
      <div className="hanami-skeleton h-12 w-60" />
      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <div className="grid gap-4">
          <div className="hanami-skeleton h-56" />
          <div className="hanami-skeleton h-32" />
        </div>
        <div className="grid gap-4">
          <div className="hanami-skeleton h-48" />
          <div className="hanami-skeleton h-40" />
        </div>
      </div>
    </div>
  );
}
