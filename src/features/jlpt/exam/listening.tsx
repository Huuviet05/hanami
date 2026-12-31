import { useEffect, useRef, useState } from "react";
import { Headphones, Play, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import type { Api } from "./client";
import type { useExam } from "./use-exam";
import s from "./exam.module.css";

export function Listening({ api, exam, name }: { api: Api; exam: ReturnType<typeof useExam>; name: string }) {
  const tr = useI18n();
  const { run, busy, expired, failure, action, save } = exam;
  const total = exam.sheet.marks.length;
  const audio = useRef<HTMLAudioElement>(null);
  const position = useRef(run.checkpoint);
  const [attempt, retry] = useState(0);
  const [mode, set] = useState<"load" | "ready" | "playing" | "error" | "ended">("load");
  const [gap, wait] = useState(5);
  const reported = useRef(false);
  useEffect(()=>{
    exam.pace.audio(mode==="playing" || mode==="ended");
    return ()=>exam.pace.audio(false);
  },[exam.pace,mode]);
  useEffect(() => {
    const el = audio.current;
    if (!el || expired || run.played >= total) return;
    let active = true, url = "";
    api.asset(run.id, name).then(blob => {
      if (!active) return;
      url = URL.createObjectURL(blob);
      el.src = url;
    }).catch(() => { if (active) set("error"); });
    return () => {
      active = false;
      el.pause();
      if (url) URL.revokeObjectURL(url);
    };
  }, [api, attempt, expired, name, run.id, run.played, total]);

  useEffect(() => {
    if (expired || failure || busy) return;
    if (mode === "error" && !reported.current) {
      reported.current = true;
      void action("fault");
    }
    if (mode === "ended" && !gap) void action("advance");
  }, [action, busy, expired, failure, gap, mode]);

  useEffect(() => {
    if (mode !== "ended" || !gap || failure || expired) return;
    const id = setTimeout(() => wait(g => g - 1), 1000);
    return () => clearTimeout(id);
  }, [expired, failure, gap, mode]);

  function play() {
    const el = audio.current;
    if (el) void el.play().catch(() => set("ready"));
  }

  if (run.played === total) return <p>{tr("Đã nghe hết {0} câu. Hãy nộp bài.", total)}</p>;
  return <div className={s.listening}>
    <audio ref={audio} preload="auto"
      onLoadedMetadata={e => {
        e.currentTarget.currentTime = Math.min(position.current, Math.max(0, e.currentTarget.duration - .1));
        if (run.played > 0 && !attempt && !position.current) play();
        else set("ready");
      }}
      onPlay={() => set("playing")}
      onPause={e => { if (!e.currentTarget.ended && mode === "playing") set("ready"); }}
      onTimeUpdate={e => {
        const time = Math.floor(e.currentTarget.currentTime);
        if (time >= position.current + 10 && !busy && !failure) {
          position.current = time;
          save({ checkpoint: time });
        }
      }}
      onEnded={() => set("ended")} onError={() => set("error")}/>
    <div className={s.row}><Headphones size={19}/><strong>{tr("Đoạn {0}/{1}", run.played + 1, total)}</strong>
      {mode === "playing" && tr("Đang phát")}
      {mode === "load" && tr("Đang tải âm thanh…")}
      {mode === "ready" && <Button disabled={busy || expired || !!failure} onClick={play}><Play/>{tr("Phát âm thanh")}</Button>}
      {mode === "ended" && tr("Chốt đáp án sau {0} giây", gap)}
      {mode === "error" && <><span role="alert">{tr("Không tải được âm thanh.")}</span>
        <Button disabled={busy} onClick={() => { reported.current = false; set("load"); retry(a => a+1); }}>
          <RefreshCw/>{tr("Thử lại")}</Button></>}
    </div>
    <button className={s.minor} disabled={busy || !!failure} onClick={() => {
      if (confirm(tr("Dừng thi vì sự cố nghe? Lượt này được lưu riêng và không tính điểm."))) void action("incident");
    }}>{tr("Dừng vì sự cố nghe")}</button>
  </div>;
}
