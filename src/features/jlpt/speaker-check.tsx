import { useState } from "react";
import { Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";

// A short, quiet local test signal. No question asset is fetched or attempt opened.
export function SpeakerCheck() {
  const tr = useI18n();
  const [state, setState] = useState<"idle" | "playing" | "done" | "error">("idle");

  async function play() {
    if (state === "playing") return;
    setState("playing");
    let ctx: AudioContext | undefined;
    try {
      ctx = new AudioContext();
      await ctx.resume();
      const tone = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime;
      tone.frequency.value = 510;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.08, start + 0.04);
      gain.gain.linearRampToValueAtTime(0, start + 0.7);
      tone.connect(gain).connect(ctx.destination);
      const ended = new Promise<void>((resolve) => { tone.onended = () => resolve(); });
      tone.start(start);
      tone.stop(start + 0.7);
      await ended;
      setState("done");
    } catch {
      setState("error");
    } finally {
      await ctx?.close().catch(() => {});
    }
  }

  return (
    <div className="grid gap-2">
      <Button type="button" variant="outline" onClick={() => void play()} disabled={state === "playing"}>
        <Volume2 />{state === "playing" ? tr("Đang phát âm thử…") : tr("Thử loa")}
      </Button>
      {state === "error" && <p role="alert" className="text-sm text-accent">{tr("Không phát được âm thử. Kiểm tra quyền âm thanh của trình duyệt.")}</p>}
      {state === "done" && <p role="status" className="text-sm text-muted">{tr("Nếu chưa nghe tiếng bíp, hãy kiểm tra loa hoặc tai nghe.")}</p>}
    </div>
  );
}
