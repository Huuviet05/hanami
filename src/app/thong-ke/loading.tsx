import { getI18n } from "@/i18n/server";
import { HanamiLoadingShell } from "@/components/ui/loading-shell";

export default async function AnalyticsLoading() {
  const tr = await getI18n();
  return (
    <HanamiLoadingShell label={tr("Đang tải thống kê học tập…")}>
      <div className="hanami-skeleton h-10 w-64 max-w-full" style={{ ["--skel-d" as string]: "40ms" }} />
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="hanami-skel-card grid gap-3 p-5">
            <div className="hanami-skeleton h-4 w-24 rounded-full" style={{ ["--skel-d" as string]: `${100 + i * 70}ms` }} />
            <div className="hanami-skeleton h-8 w-20" style={{ ["--skel-d" as string]: `${150 + i * 70}ms` }} />
          </div>
        ))}
      </div>
      <div className="hanami-skel-card grid gap-4 p-6">
        <div className="hanami-skeleton h-5 w-44" style={{ ["--skel-d" as string]: "240ms" }} />
        <div className="hanami-skeleton h-52 w-full" style={{ ["--skel-d" as string]: "310ms" }} />
      </div>
    </HanamiLoadingShell>
  );
}
