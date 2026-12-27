import { getAdminI18n } from "@/i18n/admin";
import { HanamiLoadingShell } from "@/components/ui/loading-shell";

export default async function LoadingLibrary() {
  const tr = await getAdminI18n();
  return (
    <HanamiLoadingShell label={tr("Đang tải kho học liệu…")}>
      <div className="hanami-skeleton h-9 w-56 max-w-full" style={{ ["--skel-d" as string]: "40ms" }} />
      <div className="hanami-skeleton h-11 w-full" style={{ ["--skel-d" as string]: "120ms" }} />
      <div className="hanami-skeleton h-72 w-full" style={{ ["--skel-d" as string]: "220ms" }} />
    </HanamiLoadingShell>
  );
}
