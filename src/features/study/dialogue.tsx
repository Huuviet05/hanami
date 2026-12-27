"use client";
import { useI18n } from "@/i18n/client";
import Link from "next/link";
import { useRef, useState } from "react";
import { Eye, EyeOff, Headphones, Languages, Pause, Play, RotateCcw, Flag, Search } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { Line, Word } from "./model";
import { report } from "./actions";
import { segments } from "./text";
import { Japanese, useReading } from "./workspace";
import { isCourse } from "@/features/listening/course";
import { Definition } from "./word";
import { VoiceCredit } from "@/features/lesson/voice-credit";
import { Waveform } from "@/components/ui/waveform";
import { ReportContentButton } from "@/features/reports/report-dialog";

export function Dialogue({
  id,
  line,
  words,
  lessonId,
  lessonRevisionId,
  contentVersion,
  onOpen,
}: {
  id: string;
  line: Line;
  words: Word[];
  lessonId?: string;
  lessonRevisionId?: string | null;
  contentVersion?: number;
  onOpen: (sense: string) => void;
}) {
  const tr = useI18n();
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [translated, setTranslated] = useState(false);
  const [showJa, setShowJa] = useState(true);
  const [word, setWord] = useState<Word | null>(null);
  const [failed, setFailed] = useState(!line.audio_asset_id);
  const [reported, setReported] = useState("");
  const { font_scale } = useReading();
  const origin = useRef<HTMLButtonElement | null>(null);
  async function play(restart = false) {
    const player = audio.current;
    if (!player) return;
    if (!restart && !player.paused) {
      player.pause();
      return;
    }
    try {
      if (failed) {
        player.load();
        setFailed(false);
      }
      if (restart) player.currentTime = 0;
      await player.play();
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setFailed(true);
    }
  }
  async function notify() {
    setReported("Đang gửi…");
    const ok = await report(id, line.id).catch(() => false);
    setReported(ok ? "Đã báo lỗi" : "Gửi lại báo lỗi");
  }
  return (
    <section className="surface reading-pane">
      <div className="flex items-center justify-between gap-2">
        <b className="text-accent">{line.speaker_vi}</b>
        <Button size="small" variant="ghost" aria-pressed={showJa} onClick={() => setShowJa(!showJa)}>
          {showJa ? <EyeOff /> : <Eye />}
          {showJa ? tr("Ẩn lời Nhật") : tr("Hiện lời Nhật")}
        </Button>
      </div>
      <div className="my-2 sm:my-5">
        {showJa && (
          <p lang="ja" className="spoken">
            {segments(line.ja, line.terms).map(({ text, term }, i) => {
              const entry = term && words.find((w) => w.sense_id === term.sense_id);
              if (!entry) return text;
              return (
                <button
                  className="phrase"
                  key={i}
                  onClick={(e) => {
                    origin.current = e.currentTarget;
                    audio.current?.pause();
                    setWord(entry);
                    onOpen(entry.sense_id);
                  }}
                >
                  <Japanese
                    surface={text}
                    reading={term?.reading ?? (text === entry.surface ? entry.reading : undefined)}
                  />
                </button>
              );
            })}
          </p>
        )}
        {translated && <p className="translation mt-3 text-lg text-muted">{line.vi}</p>}
        <Button
          variant="ghost"
          size="small"
          className="-ml-3 mt-2"
          aria-expanded={translated}
          onClick={() => setTranslated(!translated)}
        >
          <Languages />
          {translated ? tr("Ẩn bản dịch") : tr("Hiện bản dịch")}
        </Button>
      </div>
      {line.audio_asset_id && (
        <audio
          preload="none"
          ref={audio}
          src={"/am-thanh/" + line.audio_asset_id}
          onPlaying={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
          onError={() => {
            setPlaying(false);
            setFailed(true);
          }}
        />
      )}
      <VoiceCredit asset={line.audio_asset_id} />
      <div className="flex flex-wrap items-center gap-2 border-t pt-5">
        {failed ? (
          <>
            <p role="alert" className="w-full text-sm text-accent">
              {tr("Không phát được bản thu. Bạn vẫn có thể đọc lời thoại.")}
            </p>
            {line.audio_asset_id && <Button onClick={() => play(true)}>{tr("Thử lại")}</Button>}
            <Button
              variant="outline"
              onClick={notify}
              disabled={reported === "Đang gửi…" || reported === "Đã báo lỗi"}
            >
              <Flag />
              {tr(reported || "Báo lỗi nội dung")}
            </Button>
          </>
        ) : (
          <>
            <Button variant="ink" onClick={() => play()}>
              {playing ? <Pause /> : <Play />}
              {playing ? tr("Tạm dừng") : tr("Nghe câu")}
              {playing && <Waveform playing />}
            </Button>
            <Button variant="outline" onClick={() => play(true)}>
              <RotateCcw />
              {tr("Phát lại")}
            </Button>
          </>
        )}
      </div>
      {isCourse(lessonId) && <Link href={"/luyen-nghe/" + lessonId} className={buttonVariants({ variant: "soft", className: "mt-3" })}>
        <Headphones /> {tr("Luyện nghe và shadowing")}
      </Link>}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm text-muted">
        <p>{line.terms.length ? tr("Chạm từ gạch chân để xem nghĩa.") : tr("Sao chép cụm từ để tìm thủ công.")}</p>
        <div className="flex flex-wrap items-center gap-1">
          <ReportContentButton
            contentType="dialogue"
            contentId={line.id}
            lessonId={lessonId ?? null}
            lessonRevisionId={lessonRevisionId ?? null}
            contentVersion={contentVersion ?? 1}
            defaultReason={failed ? "audio_broken" : "wrong_reading"}
            label={tr("Báo lỗi học liệu")}
          />
          <Link
            className={buttonVariants({ variant: "ghost", size: "small" })}
            href="/tra-tu"
            target="_blank"
            rel="noopener"
          >
            <Search />
            {tr("Tra từ")}
          </Link>
        </div>
      </div>
      <Dialog
        title={tr("Nghĩa trong câu")}
        open={!!word}
        onClose={() => {
          setWord(null);
          requestAnimationFrame(() => origin.current?.focus({ preventScroll: true }));
        }}
      >
        {word && (
          <div className={"learning scale-" + font_scale}>
            <Definition
              word={word}
              line={line}
              attempt={id}
              lessonId={lessonId}
              lessonRevisionId={lessonRevisionId}
              contentVersion={contentVersion}
            />
          </div>
        )}
      </Dialog>
    </section>
  );
}
