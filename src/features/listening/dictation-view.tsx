"use client";

import { useI18n } from "@/i18n/client";
import { useRef, useState } from "react";
import { ArrowRight, Check, Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { VoiceCreditFooter } from "@/features/lesson/voice-credit";
import { cleanAnswer } from "@/features/quiz/japanese-answer";
import type { Prompt } from "./dictation";
import { checkLine } from "./check-line";

type Reply = NonNullable<Awaited<ReturnType<typeof checkLine>>>;
const instructions = {
  writing: "Viết đúng hệ chữ của lời gốc, gồm cả katakana.",
  reading: "Có thể viết nguyên câu bằng kana hoặc theo lời gốc.",
  variants: "Chấp nhận cách viết số bằng chữ hoặc chữ số và các biến thể đã chọn.",
};
const feedback = {
  correct: "Chính xác",
  reading: "Cách đọc còn khác",
  spelling: "Đúng cách đọc, cần sửa cách viết",
  different: "Còn chỗ cần sửa",
};

function Correction({ reply }: { reply: Reply }) {
  const tr = useI18n();
  const { result, ja, vi, reading } = reply;
  return <section className="mt-5 border-t pt-4" aria-live="polite">
    <h2 className="flex items-center gap-2 text-base font-semibold">
      {result?.feedback === "correct" && <Check className="text-success" />}
      {result ? tr(feedback[result.feedback]) : tr("Đã xem lời gốc")}
    </h2>
    {!!result?.parts.length && <>
      <p className="mt-2 text-sm text-muted">{tr("Dấu gạch ngang chỉ chỗ thiếu. Chữ bị gạch là phần thừa hoặc cần thay.")}</p>
      <div className="my-4 flex flex-wrap gap-y-2 text-xl" lang="ja">
        {result.parts.map(({ typed, expected }, i) => typed === expected ? <span key={i}>{typed}</span> :
          <span className="inline-grid justify-items-center border-b-2 border-accent bg-tint px-0.5" key={i}>
            <del className="text-accent">{typed || "＿"}</del>
            <ins className="text-success no-underline">{expected || "＿"}</ins>
          </span>)}
      </div>
    </>}
    <p className="mt-3 text-sm text-muted">{tr("Lời gốc")}</p>
    <p className="spoken mt-1" lang="ja">{ja}</p>
    {reading && <p className="mt-2 leading-7 text-muted" lang="ja">{reading}</p>}
    <p className="mt-2">{vi}</p>
  </section>;
}

type Mark = "correct" | "retry" | "seen";
export function Dictation({ code, revision, lines, initial }: {
  code: string; revision: number; lines: Prompt[]; initial: number;
}) {
  const tr = useI18n();
  const [index, setIndex] = useState(initial);
  const [marks, setMarks] = useState<Record<number, Mark>>({});
  const [rate, setRate] = useState(1);
  const [busy, setBusy] = useState(false);
  const values = Object.values(marks);
  const next = lines.findIndex((_, n) => n > index && !marks[n]);
  const remaining = next < 0 ? lines.findIndex((_, n) => !marks[n]) : next;
  return <>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-sm font-medium">{tr("Câu")} {index + 1}/{lines.length} · {lines[index].speaker}</span>
      <div className="flex flex-wrap gap-1" aria-label={tr("Chọn câu")}>
        {lines.map((l, i) => <Button key={l.id} size="icon" disabled={busy}
          aria-label={(tr("Câu") + " ") + (i + 1) + (marks[i] ? " · " + tr(({ correct: "đúng", retry: "cần sửa", seen: "đã xem" })[marks[i]]) : "")}
          aria-current={index === i ? "step" : undefined}
          variant={index === i ? "ink" : marks[i] ? "soft" : "ghost"} onClick={() => setIndex(i)}>{i + 1}</Button>)}
      </div>
    </div>
    <Exercise key={index} prompt={lines[index]} code={code} revision={revision} rate={rate} setRate={setRate}
      busy={busy} setBusy={setBusy} mark={mark => setMarks(old => old[index] ? old : { ...old, [index]: mark })}
      next={remaining < 0 ? null : () => setIndex(remaining)} />
    <p role="status" className="mt-4 text-sm leading-6 text-muted">
      {values.length === lines.length && (tr("Đã luyện hết bài.") + " ")}
      {tr("Lần đầu trong phiên ·")} {values.filter(x => x === "correct").length} {tr("đúng ·")} {values.filter(x => x === "retry").length} {tr("cần sửa ·")} {values.filter(x => x === "seen").length} {tr("xem lời")}
    </p>
    <VoiceCreditFooter assets={lines.map(l => l.asset)} />
  </>;
}

function Exercise({ prompt, code, revision, rate, setRate, busy, setBusy, mark, next }: {
  prompt: Prompt; code: string; revision: number; rate: number; setRate: (rate: number) => void;
  busy: boolean; setBusy: (value: boolean) => void; mark: (mark: Mark) => void; next: (() => void) | null;
}) {
  const tr = useI18n();
  const audio = useRef<HTMLAudioElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const lock = useRef(false);
  const composing = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState("");
  const [reply, setReply] = useState<Reply | null>(null);
  const [error, setError] = useState(false);
  async function submit(answer: string | null) {
    if (lock.current || composing.current || reply || (answer !== null && !cleanAnswer(answer, true))) return;
    lock.current = true;
    setBusy(true);
    setError(false);
    try {
      const value = await checkLine({ code, line: prompt.id, revision, answer });
      if (!value) throw Error();
      mark(!value.result ? "seen" : value.result.feedback === "correct" ? "correct" : "retry");
      setReply(value);
    } catch { setError(true); }
    finally { lock.current = false; setBusy(false); }
  }
  function play(restart = false) {
    const el = audio.current;
    if (!el) return;
    if (playing && !restart) return el.pause();
    if (failed) el.load();
    setFailed(false);
    if (restart) el.currentTime = 0;
    el.playbackRate = rate;
    void el.play().catch(e => { if (e.name !== "AbortError") setFailed(true); });
  }
  return <section className="surface mt-4 min-w-0 p-4 sm:p-6">
    <div className="flex flex-wrap items-center gap-2">
      {prompt.asset && <audio ref={audio} preload="none" src={"/am-thanh/" + prompt.asset}
        onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
        onError={() => { setPlaying(false); setFailed(true); }} />}
      <Button variant="ink" onClick={() => play()} disabled={!prompt.asset}>
        {playing ? <Pause /> : <Play />}{playing ? tr("Tạm dừng") : failed ? tr("Thử lại") : tr("Nghe câu")}
      </Button>
      <Button variant="ghost" size="icon" aria-label={tr("Nghe lại từ đầu")} disabled={!prompt.asset}
        onClick={() => play(true)}><RotateCcw /></Button>
      <label className="ml-auto text-sm">{tr("Tốc độ")}
        <select className="min-h-11" aria-label={tr("Tốc độ")} value={rate} onChange={e => {
          const speed = Number(e.target.value);
          setRate(speed);
          if (audio.current) audio.current.playbackRate = speed;
        }}>{[0.5, 0.75, 0.9, 1, 1.25].map(v => <option key={v} value={v}>{v}×</option>)}</select>
      </label>
    </div>
    {(failed || !prompt.asset) && <p role="alert" className="mt-3 text-accent">{tr("Chưa phát được câu này. Bạn có thể xem lời hoặc chuyển câu.")}</p>}
    <div hidden={!!reply && !text.trim()}>
    <label htmlFor="dictation" className="mt-5 font-semibold">{reply ? tr("Câu bạn viết") : tr("Viết câu bạn nghe được")}</label>
    <p hidden={!!reply} className="my-2 text-sm leading-6 text-muted" id="dictation-help">
      {tr(instructions[prompt.mode])} {tr("Bỏ qua khoảng trắng và dấu câu.")}
    </p>
    <textarea id="dictation" lang="ja" ref={input} aria-describedby="dictation-help" readOnly={busy || !!reply}
      maxLength={300} value={text} className="dictation-paper" autoComplete="off" spellCheck={false}
      onCompositionStart={() => { composing.current = true; }}
      onCompositionEnd={() => { composing.current = false; }}
      onChange={event => setText(event.target.value)}
      onKeyDown={event => {
        if (event.key !== "Enter" || event.nativeEvent.isComposing || composing.current || event.keyCode === 229) return;
        if (event.ctrlKey || event.metaKey) { event.preventDefault(); void submit(text); }
      }} />
    </div>
    {reply ? <Correction reply={reply} /> : error && <p role="alert">{tr("Chưa kiểm tra được. Hãy thử lại hoặc tải lại bài nếu nội dung đã đổi.")}</p>}
    <div className="mt-4 flex flex-wrap items-center gap-2">
      {reply ? <>
        {next && <Button onClick={next}>{tr("Câu tiếp theo")} <ArrowRight /></Button>}
        <Button variant="outline" onClick={() => {
          setReply(null); setText(""); requestAnimationFrame(() => input.current?.focus());
        }}>{tr("Viết lại")}</Button>
      </> : <>
        <Button disabled={busy || !cleanAnswer(text, true)} onClick={() => void submit(text)}>{busy ? tr("Đang kiểm tra…") : tr("Kiểm tra")}</Button>
        <Button variant="ghost" disabled={busy} onClick={() => void submit(null)}>{tr("Xem lời gốc")}</Button>
        <span className="ml-auto hidden text-sm text-muted sm:block">{tr("Ctrl + Enter để nộp")}</span>
      </>}
    </div>
  </section>;
}
