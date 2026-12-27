import { getI18n } from "@/i18n/server";
import { HanamiLoadingShell } from "@/components/ui/loading-shell";

export default async function RootLoading() {
  const tr = await getI18n();
  return (
    <HanamiLoadingShell label={tr("Đang tải không gian học tập Hanami…")}>
      <div className="grid gap-3">
        <div className="hanami-skeleton h-4 w-36 rounded-full" style={{ ["--skel-d" as string]: "0ms" }} />
        <div className="hanami-skeleton h-9 w-56 max-w-full" style={{ ["--skel-d" as string]: "70ms" }} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <div className="grid gap-5">
          {/* Hero card silhouette */}
          <div className="hanami-skel-card grid gap-4 p-6 sm:p-7">
            <div className="hanami-skeleton h-4 w-32 rounded-full" style={{ ["--skel-d" as string]: "90ms" }} />
            <div className="hanami-skeleton h-9 w-52 max-w-[78%]" style={{ ["--skel-d" as string]: "140ms" }} />
            <div className="hanami-skeleton h-4 w-72 max-w-[90%]" style={{ ["--skel-d" as string]: "190ms" }} />
            <div className="mt-2 flex flex-wrap gap-3">
              <div className="hanami-skeleton hanami-skeleton-accent h-11 w-32 rounded-xl" style={{ ["--skel-d" as string]: "230ms" }} />
              <div className="hanami-skeleton h-11 w-28 rounded-xl" style={{ ["--skel-d" as string]: "270ms" }} />
            </div>
          </div>

          {/* Shortcut strip silhouette */}
          <div className="hanami-skel-card grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="grid justify-items-center gap-2.5 py-2">
                <div className="hanami-skeleton size-11 rounded-xl" style={{ ["--skel-d" as string]: `${220 + i * 55}ms` }} />
                <div className="hanami-skeleton h-3.5 w-16 rounded-full" style={{ ["--skel-d" as string]: `${260 + i * 55}ms` }} />
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-5">
          {/* Today goal ring card silhouette */}
          <div className="hanami-skel-card grid gap-4 p-6">
            <div className="hanami-skeleton h-5 w-36" style={{ ["--skel-d" as string]: "120ms" }} />
            <div className="flex items-center gap-4">
              <div className="hanami-skeleton size-16 shrink-0 rounded-full" style={{ ["--skel-d" as string]: "180ms" }} />
              <div className="grid flex-1 gap-2">
                <div className="hanami-skeleton h-6 w-28" style={{ ["--skel-d" as string]: "220ms" }} />
                <div className="hanami-skeleton h-3.5 w-40 max-w-full" style={{ ["--skel-d" as string]: "270ms" }} />
              </div>
            </div>
            <div className="hanami-skeleton h-14 w-full" style={{ ["--skel-d" as string]: "320ms" }} />
          </div>

          {/* Secondary card silhouette */}
          <div className="hanami-skel-card grid gap-3 p-6">
            <div className="hanami-skeleton h-5 w-32" style={{ ["--skel-d" as string]: "250ms" }} />
            <div className="hanami-skeleton h-24 w-full" style={{ ["--skel-d" as string]: "310ms" }} />
          </div>
        </div>
      </div>
    </HanamiLoadingShell>
  );
}
