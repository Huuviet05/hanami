import { getAdminI18n } from "@/i18n/admin";
import { HanamiLoadingShell } from "@/components/ui/loading-shell";

export default async function CmsLoading() {
  const tr = await getAdminI18n();
  return (
    <HanamiLoadingShell label={tr("Đang tải kho học liệu…")}>
      <div className="hanami-skeleton h-10 w-72 max-w-full" style={{ ["--skel-d" as string]: "40ms" }} />
      <div className="cms-metrics">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="hanami-skeleton h-20" style={{ ["--skel-d" as string]: `${100 + i * 60}ms` }} />
        ))}
      </div>
      <div className="hanami-skeleton h-72 w-full" style={{ ["--skel-d" as string]: "320ms" }} />
    </HanamiLoadingShell>
  );
}
