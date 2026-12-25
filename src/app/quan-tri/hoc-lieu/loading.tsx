export default function CmsLoading() {
  return (
    <div className="account mx-auto grid max-w-6xl gap-5 px-4 py-10 sm:px-8" aria-busy="true" aria-live="polite">
      <span className="sr-only">Đang tải kho học liệu…</span>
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
