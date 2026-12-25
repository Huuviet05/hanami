export default function AnalyticsLoading() {
  return (
    <div className="account mx-auto grid max-w-6xl gap-5 px-4 py-10 sm:px-8" aria-busy="true" aria-live="polite">
      <span className="sr-only">Đang tải thống kê học tập…</span>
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
