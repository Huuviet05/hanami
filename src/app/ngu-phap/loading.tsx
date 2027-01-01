import { getI18n } from "@/i18n/server";
import { HanamiLoadingShell } from "@/components/ui/loading-shell";

export default async function GrammarLoading() {
  const tr = await getI18n();
  return <HanamiLoadingShell label={tr("Đang tải ngữ pháp…")} />;
}
