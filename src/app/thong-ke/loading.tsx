import { getI18n } from "@/i18n/server";
import { HanamiLoadingShell } from "@/components/ui/loading-shell";

export default async function AnalyticsLoading() {
  const tr = await getI18n();
  return <HanamiLoadingShell label={tr("Đang tải thống kê học tập…")} />;
}
