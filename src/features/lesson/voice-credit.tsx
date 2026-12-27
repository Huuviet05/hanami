"use client";

import { useI18n } from "@/i18n/client";
export function VoiceCredit({ asset }: { asset: string | null | undefined }) {
  const tr = useI18n();
  if (!asset || !/^hanami-n[35]-\d{3}-s-\d{2}-v\d+\.wav$/.test(asset)) return null;
  return <span className="text-xs text-muted">{tr("Giọng tổng hợp · VOICEVOX Nemo")}</span>;
}
