export function VoiceCredit({ asset }: { asset: string | null | undefined }) {
  if (!asset || !/^hanami-n[35]-\d{3}-s-\d{2}-v\d+\.wav$/.test(asset)) return null;
  return <span className="text-xs text-muted">Giọng tổng hợp · VOICEVOX Nemo</span>;
}
