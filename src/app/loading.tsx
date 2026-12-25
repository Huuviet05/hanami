export default function RootLoading() {
  return (
    <div className="account mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:px-8" aria-busy="true" aria-live="polite">
      <span className="sr-only">Đang tải không gian học tập Hanami…</span>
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
