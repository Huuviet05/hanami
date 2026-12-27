import { useI18n } from "@/i18n/client";
import { Mic, Square, Trash2, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { useRecording } from "./use-recording";

export function Recording({ mic, index, stop, sample, ready }: {
  mic: ReturnType<typeof useRecording>; index: number; stop: () => void;
  sample: (index: number) => void; ready: boolean;
}) {
  const tr = useI18n();
  const { take, state, busy, discard, finish, record, error, attachPlayer } = mic;
  return <section aria-label={tr("Ghi âm và đối chiếu")} className="mt-5 border-t pt-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-semibold">{tr("Đối chiếu giọng đọc")}</h3>
      {busy ? <Button onClick={state === "asking" ? discard : finish}>
        <Square />{state === "asking" ? tr("Hủy yêu cầu") : tr("Dừng ghi")}
      </Button> : <Button variant="outline" onClick={() => { stop(); void record(index); }}>
        <Mic />{take ? tr("Ghi lại") : tr("Ghi âm")} {tr("câu")} {index + 1}
      </Button>}
    </div>
    <p role="status" className="mt-2 text-sm leading-6 text-muted">
      {state === "asking" ? tr("Đang chờ quyền mic…") : state === "recording" ? tr("Đang ghi · Tự dừng sau 30 giây") :
        tr("Tối đa 30 giây. Bản thu chỉ ở trên máy và sẽ mất khi rời bài hoặc ghi lại.")}
    </p>
    {error && <p className="mt-2 text-sm text-accent" role="alert">{tr(error)}</p>}
    {take && <div className="mt-3 flex flex-wrap gap-2">
      <audio className="w-full" controls ref={attachPlayer} src={take.url} onPlay={stop} aria-label={(tr("Giọng của bạn · Câu") + " ") + (take.index + 1)} />
      <Button disabled={!ready} variant="soft" onClick={() => sample(take.index)}><Volume2 />{tr("Nghe mẫu câu")} {take.index + 1}</Button>
      <Button variant="ghost" onClick={discard}><Trash2 />{tr("Bỏ bản thu")}</Button>
    </div>}
  </section>;
}
