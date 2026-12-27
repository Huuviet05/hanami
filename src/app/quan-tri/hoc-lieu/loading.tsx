import { getAdminI18n } from "@/i18n/admin";
import { HanamiLoadingShell } from "@/components/ui/loading-shell";

export default async function CmsLoading() {
  const tr = await getAdminI18n();
  return <HanamiLoadingShell label={tr("Đang tải kho học liệu…")} />;
}
