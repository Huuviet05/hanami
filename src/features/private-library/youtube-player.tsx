"use client";
import { useEffect, useEffectEvent, useRef, useState, type RefObject } from "react";

import { transport, type Playback, type Video } from "./youtube-transport";
export type { Playback } from "./youtube-transport";
type Api = { Player: new (el: HTMLElement, options: object) => Video };
let loading: Promise<Api> | undefined;
function load() {
  const w = window as Window & { YT?: Api; onYouTubeIframeAPIReady?: () => void };
  if (w.YT?.Player) return Promise.resolve(w.YT);
  if (!loading)
    loading = new Promise<Api>((resolve, reject) => {
      const script = document.createElement("script");
      const prior = w.onYouTubeIframeAPIReady;
      const fail = () => {
        loading = undefined;
        script.remove();
        reject(Error("YouTube"));
      };
      const timer = setTimeout(fail, 18000);
      w.onYouTubeIframeAPIReady = () => {
        clearTimeout(timer);
        prior?.();
        if (w.YT) resolve(w.YT);
      };
      script.onerror = () => {
        clearTimeout(timer);
        fail();
      };
      script.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(script);
    });
  return loading;
}
type Phase = "ready" | "waiting" | "playing" | "blocked" | "recovering" | "failed" | "unavailable";
export function VideoPlayer({
  id,
  api: apiRef,
  onParallel,
  onTick,
  onPause,
  start,
  rate = 1,
  onDuration,
}: {
  id: string;
  api?: RefObject<Playback | null>;
  onParallel?: () => void;
  onTick?: (landed: boolean) => void;
  onPause?: () => void;
  start?: number;
  rate?: number;
  onDuration?: (n: number) => void;
}) {
  const mount = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [attempt, setAttempt] = useState(0);
  const resume = useRef<{ id: string; at: number; play: boolean; retried: boolean } | null>(null);
  const initial = useEffectEvent(() => ({ at: (start ?? 0) / 1000, rate }));
  const durationChanged = useEffectEvent((size: number) => onDuration?.(size));
  const tick = useEffectEvent((landed: boolean) => onTick?.(landed));
  const paused = useEffectEvent(() => onPause?.());

  useEffect(() => {
    let ended = false,
      failed = false,
      advanced = false;
    let video: Video | undefined, timer: number | undefined;
    const point = resume.current?.id === id ? resume.current : null;
    let stableSince: number | undefined;
    const at = point?.at ?? initial().at;
    const el = document.createElement("div");
    mount.current?.replaceChildren(el);
    const control = transport(at, {
      tick(landed) {
        advanced = true;
        stableSince ??= performance.now();
        if (performance.now() - stableSince > 8000) resume.current = null;
        tick(landed);
      },
      pause: () => paused(),
      status: setPhase,
      stalled: () => fail(5),
      retry(at) {
        if (ended) return;
        resume.current = { id, at, play: true, retried: true };
        setPhase("recovering");
        setAttempt((n) => n + 1);
      },
    });
    document.addEventListener("visibilitychange", control.visible);
    if (apiRef) apiRef.current = control.media;
    if (point?.play) void control.media.play();
    function fail(code?: number) {
      if (ended || failed) return;
      failed = true;
      window.clearInterval(timer);
      window.clearTimeout(readyTimeout);
      const play = control.wantsPlay();
      // Flush the last confirmed sample before replacing a stalled iframe.
      if (advanced && play) paused();
      const recover = code === 5 && play && !resume.current?.retried && !document.hidden;
      resume.current = { id, at: control.destination(), play, retried: recover };
      control.stop();
      if (recover) {
        setPhase("recovering");
        setAttempt((n) => n + 1);
      } else {
        video?.pauseVideo?.();
        setPhase(code && [2, 100, 101, 150, 153].includes(code) ? "unavailable" : "failed");
      }
    }
    const readyTimeout = window.setTimeout(() => fail(), 24000);
    load()
      .then((yt) => {
        if (ended || failed) return;
        video = new yt.Player(el, {
          width: "100%",
          height: "100%",
          videoId: id,
          host: "https://www.youtube-nocookie.com",
          playerVars: { playsinline: 1, origin: location.origin, start: Math.floor(at) },
          events: {
            onReady: ({ target: v }: { target: Video }) => {
              if (ended || failed) return;
              window.clearTimeout(readyTimeout);
              setPhase("ready");
              control.attach(v, initial().rate);
              let known = v.getDuration();
              if (known) durationChanged(Math.round(known * 1000));
              timer = window.setInterval(() => {
                if (!known && v.getDuration() > 0) {
                  known = v.getDuration();
                  durationChanged(Math.round(known * 1000));
                }
                if (!document.hidden) control.tick();
              }, 80);
            },
            onStateChange: ({ data }: { data: number }) => {
              if (data !== 1) stableSince = undefined;
              if (!ended && !failed) control.state(data);
            },
            onAutoplayBlocked: () => {
              if (!ended && !failed) control.autoplayBlocked();
            },
            onError: (event?: { data: number }) => fail(event?.data),
          },
        });
      })
      .catch(() => fail());
    return () => {
      ended = true;
      document.removeEventListener("visibilitychange", control.visible);
      window.clearTimeout(readyTimeout);
      window.clearInterval(timer);
      control.stop();
      video?.destroy();
      if (apiRef) apiRef.current = null;
    };
  }, [id, apiRef, attempt]);

  const failed = phase === "failed" || phase === "unavailable";
  return (
    <div>
      <div className="aspect-video min-h-[200px] w-full max-w-full overflow-hidden rounded-xl bg-black" ref={mount} />
      {(phase === "waiting" || phase === "recovering" || phase === "blocked") && (
        <p role="status" className="mt-2 text-sm text-muted">
          {phase === "waiting"
            ? "YouTube đang tải đoạn đã chọn…"
            : phase === "recovering"
              ? "Đang kết nối lại tại đoạn vừa nghe…"
              : "Nhấn Phát trong video để tiếp tục."}
        </p>
      )}
      {(failed || phase === "waiting" || phase === "recovering") && (
        <div className="flex flex-wrap items-center gap-1 text-sm">
          {failed && (
            <>
              <p role="alert" className="w-full pt-2">
                {phase === "unavailable"
                  ? "Video không khả dụng trong trình phát nhúng."
                  : "YouTube chưa phát được đoạn này. Vị trí đã lưu được giữ nguyên."}
              </p>
              <button
                className="min-h-11 px-2 font-semibold text-accent"
                type="button"
                onClick={() => {
                  resume.current = { id, at: (start ?? 0) / 1000, play: !!apiRef, retried: true };
                  setPhase("recovering");
                  setAttempt((n) => n + 1);
                }}
              >
                Tải lại trình phát
              </button>
            </>
          )}
          {onParallel && (
            <button
              type="button"
              className="min-h-11 rounded-lg bg-tint px-3 font-semibold text-accent"
              onClick={onParallel}
            >
              Chuyển sang học song song
            </button>
          )}
          <a
            className="inline-flex min-h-11 items-center px-2 underline underline-offset-4"
            href={"https://www.youtube.com/watch?v=" + id + "&t=" + Math.floor((start ?? 0) / 1000) + "s"}
            onClick={() => {
              apiRef?.current?.pause();
            }}
            target="_blank"
            rel="noreferrer"
          >
            Mở trên YouTube
          </a>
        </div>
      )}
    </div>
  );
}
