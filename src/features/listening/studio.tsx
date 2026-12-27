"use client";
import { useI18n } from "@/i18n/client";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { VoiceCreditFooter } from "@/features/lesson/voice-credit";
import { ReportContentButton } from "@/features/reports/report-dialog";
import Link from "next/link";
import type { Line, Pattern, Word } from "@/features/study/model";
import { Subtitle } from "./subtitle";
import { Controls } from "./controls";
import { cueAt, stamp, type Settings, type Range } from "./timeline";
import { Recording } from "./recording";
import { useRecording } from "./use-recording";
import { usePlayer } from "./use-player";

const modes = [
  ["listen", "Nghe", "Nghe liền mạch. Chọn một câu trong lời thoại để nghe từ đó."],
  ["echo", "Nhại sau", "Sau mỗi câu, bạn có đúng thời gian vừa nghe để nhắc lại."],
  ["shadow", "Nói đuổi", "Nói theo giọng mẫu, chậm hơn một vài âm tiết. Bài nghe chạy liên tục."],
] as const;
const defaults: Settings = { mode: "listen", rate: 1, repeat: 1, gap: 0 };

export function Studio({ lines, words, code, version, patterns, initial }: {
  lines: Line[]; words: Word[]; code: string; version: number; patterns: (Pattern | null)[]; initial: number;
}) {
  const tr = useI18n();
  const audio = usePlayer(lines, initial);
  const mic = useRecording();
  const [options, setOptions] = useState(defaults);
  const [range, setRange] = useState<Range | null>(null);
  const [ja, setJa] = useState(true);
  const [vi, setVi] = useState(false);
  const [offset, setOffset] = useState(0);
  const list = useRef<HTMLOListElement>(null);
  const { position, duration, starts, phase } = audio;
  const failed = phase === "failed";
  const ready = !failed && duration > 0;
  const enabled = ready && !mic.busy;
  const hold = ["echo", "gap", "done"].includes(phase);
  const index = Math.min(lines.length - 1, cueAt(starts, position - (hold ? 0.0001 : offset)));
  const line = lines[index];
  const showJa = ja || options.mode === "shadow" || failed;
  const bounds = range ?? { a: 0, b: duration };
  const mode = modes.find(m => m[0] === options.mode)!;

  useEffect(() => {
    const container = list.current;
    const row = container?.children[index] as HTMLElement | undefined;
    if (!container || !row) return;
    container.scrollTop = row.offsetTop - (container.clientHeight - row.clientHeight) / 2;
  }, [index, showJa, vi]);

  function change(settings: Settings) {
    audio.stop(range?.a ?? starts[index] ?? 0);
    setOptions(settings);
  }
  function selection(value: Range | null) {
    audio.stop(value?.a ?? 0);
    setRange(value);
  }
  function start(segment: Range, settings = options) {
    mic.pause();
    audio.play(segment, settings);
  }
  function jump(n: number, single = false) {
    if (!enabled || n < 0 || n >= lines.length) return;
    setRange(null);
    start({ a: starts[n], b: single ? starts[n + 1] : duration }, single ? defaults : options);
  }
  function toggle() {
    if (audio.playing || phase === "paused") return audio.toggle();
    const a = phase !== "done" && position >= bounds.a && position < bounds.b ? position : bounds.a;
    start({ a, b: bounds.b });
  }
  const playingText = phase === "echo" ? tr("Đến lượt bạn") : phase === "gap" ? tr("Nghỉ giữa lượt")
    : phase === "done" ? tr("Đã nghe xong") : phase === "paused" ? tr("Đã tạm dừng") : phase === "play" ? tr("Đang phát")
    : phase === "loading" ? tr("Đang tải âm thanh…") : failed ? tr("Thiếu âm thanh") : tr("Sẵn sàng");

  return <div className="listening-layout" data-study-playing={phase === "play"}>
    <div className="surface min-w-0 p-4 sm:p-6">
      <div className="listening-modes" role="group" aria-label={tr("Cách luyện")}>
        {modes.map(([key, label]) => <button key={key} aria-pressed={options.mode === key}
          onClick={() => change({ ...options, mode: key })}>{tr(label)}</button>)}
      </div>
      <p className="mt-3 min-h-12 text-sm leading-6 text-muted">{tr(mode[2])}</p>
      <div className="listening-focus">
        <div className="flex flex-wrap items-center justify-between gap-1 text-sm font-semibold text-accent">
          <span>{index + 1}/{lines.length} · {line.speaker_vi}</span>
          <span role="status">{playingText}</span>
          {(phase === "echo" || phase === "gap") && <span>{audio.remaining} s</span>}
        </div>
        {showJa ? <Subtitle key={line.id} line={line} code={code} revision={version}
          start={ready ? starts[index] : undefined} words={words} pattern={patterns[index] ?? undefined}
          pause={() => { if (audio.playing) audio.toggle(); mic.pause(); }} />
          : <p className="my-8 text-muted">{tr("Lời Nhật đang ẩn")}</p>}
        {vi && <p className="mb-4 text-base leading-7">{line.vi}</p>}
        <div className="flex flex-wrap items-center justify-end gap-x-2">
          <Link prefetch={false} className="inline-flex min-h-11 items-center text-sm font-semibold text-accent"
            href={"/luyen-nghe/" + code + "/chep-chinh-ta?cau=" + encodeURIComponent(line.id)}>{tr("Chép câu này")}</Link>
        </div>
      </div>
      {failed && <div role="alert" className="my-3 text-sm text-accent">
        {tr("Chưa phát được bài nghe. Bạn vẫn có thể đọc lời thoại.")}
        <Button variant="outline" onClick={audio.reload}>{tr("Thử lại")}</Button>
      </div>}
      <div className="listening-transport mt-3">
        <input type="range" aria-label={tr("Vị trí phát")} aria-valuetext={stamp(position)}
          min={0} max={duration || 1} step="0.01" value={position} disabled={!enabled}
          onChange={e => { setRange(null); audio.stop(Number(e.target.value)); }} />
        <div className="flex flex-wrap justify-between gap-2 text-xs tabular-nums text-muted">
          <span>{stamp(position)} / {stamp(duration)}</span>
          {range && <span>A–B · {stamp(range.a)} – {stamp(range.b)}</span>}
          <span>{tr("Lượt")} {audio.turn}/{options.repeat}</span>
        </div>
        {range && <Button size="small" variant="ghost" onClick={() => selection(null)}>{tr("Bỏ giới hạn")}</Button>}
        <div className="my-4 flex items-center justify-center gap-1 sm:gap-3">
          <Button variant="ghost" size="icon" aria-label={tr("Câu trước")} disabled={!enabled || !index} onClick={() => jump(index - 1)}><ChevronLeft /></Button>
          <Button variant="ghost" size="icon" aria-label={tr("Phát lại từ đầu")} disabled={!enabled} onClick={() => start(bounds)}><RotateCcw /></Button>
          <Button variant="ink" className="size-14 rounded-full" aria-label={audio.playing ? tr("Tạm dừng") : phase === "paused" ? tr("Tiếp tục") : tr("Phát")}
            disabled={!enabled} onClick={toggle}>{audio.playing ? <Pause /> : <Play />}</Button>
          <Button variant="ghost" size="icon" aria-label={tr("Dừng phát")} disabled={!ready} onClick={() => { mic.pause(); audio.stop(bounds.a); }}><Square /></Button>
          <Button variant="ghost" size="icon" aria-label={tr("Câu sau")} disabled={!enabled || index === lines.length - 1} onClick={() => jump(index + 1)}><ChevronRight /></Button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label>{tr("Tốc độ")}
          <select value={options.rate} onChange={e => change({ ...options, rate: Number(e.target.value) })}>
            {[0.5, 0.75, 0.9, 1, 1.1, 1.25, 1.5].map(n => <option key={n} value={n}>{n}×</option>)}
          </select>
        </label>
        <label>{tr("Số lượt")}
          <select value={options.repeat} onChange={e => change({ ...options, repeat: Number(e.target.value) })}>
            {Array.from({ length: 10 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
          </select>
        </label>
      </div>
      <Controls at={position} duration={duration} settings={options} change={change} selectRange={selection} offset={offset} sync={setOffset} />
      <Recording mic={mic} index={index} stop={() => audio.stop(starts[index])} sample={n => jump(n, true)} ready={ready} />
    </div>
    <section className="listening-script min-w-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2>{tr("Lời thoại")}</h2>
        <div className="flex gap-2">
          <Button size="small" variant={showJa ? "soft" : "outline"} disabled={options.mode === "shadow" || failed}
            aria-pressed={showJa} onClick={() => setJa(!ja)}>{tr("Lời Nhật")}</Button>
          <Button size="small" variant={vi ? "soft" : "outline"} aria-pressed={vi} onClick={() => setVi(!vi)}>{tr("Dịch Việt")}</Button>
        </div>
      </div>
      <ol ref={list} aria-label={tr("Các câu thoại")}>
        {lines.map((l, n) => <li key={l.id}>
          <button disabled={!enabled} aria-current={n === index ? "step" : undefined} onClick={() => jump(n)}>
            <span className="mb-1 flex flex-wrap justify-between gap-2 text-sm font-semibold">
              <span>{tr("Câu")} {n + 1} · {l.speaker_vi}</span><span>{ready ? stamp(starts[n]) : "—"}</span>
            </span>
            {showJa && <span lang="ja">{l.ja}</span>}
            {vi && <span className="mt-1 block text-sm leading-6 text-muted">{l.vi}</span>}
          </button>
        </li>)}
      </ol>
      <div className="mt-3 flex flex-wrap justify-between gap-2">
        <Button variant="soft" disabled={!enabled} onClick={() => selection({ a: starts[index], b: starts[index + 1] })}>{tr("Chỉ luyện câu")} {index + 1}</Button>
        <ReportContentButton contentType="dialogue" contentId={line.id} lessonId={code} contentVersion={version}
          defaultReason="audio_broken" label={tr("Báo lỗi bản thu")} />
      </div>
    </section>
    <VoiceCreditFooter assets={lines.map(l => l.audio_asset_id)} className="lg:col-span-2 !mt-2" />
  </div>;
}
