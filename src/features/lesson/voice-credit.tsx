"use client";

import { useI18n } from "@/i18n/client";

const voicevoxPattern = /^hanami-n[35]-\d{3}-s-\d{2}-v\d+\.wav$/;

export function hasVoicevoxAudio(assets: (string | null | undefined)[]) {
  return assets.some((asset) => Boolean(asset && voicevoxPattern.test(asset)));
}

export function VoiceCredit({ asset }: { asset: string | null | undefined }) {
  const tr = useI18n();
  if (!hasVoicevoxAudio([asset])) return null;
  return <span className="text-xs text-muted">{tr("Âm thanh: VOICEVOX Nemo")}</span>;
}

export function VoiceCreditFooter({
  assets,
  className = "",
}: {
  assets: (string | null | undefined)[];
  className?: string;
}) {
  const tr = useI18n();
  if (!hasVoicevoxAudio(assets)) return null;
  return (
    <p className={"mt-8 text-center text-[11px] text-muted opacity-70 " + className}>
      {tr("Âm thanh: VOICEVOX Nemo")}
    </p>
  );
}
