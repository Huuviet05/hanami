"use client";
import { useEffect, useEffectEvent, useRef, useState, type RefObject } from "react";

import { YouTubeFeedback, type Phase } from "./youtube-feedback";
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
export function VideoPlayer({
  id,
  api: apiRef,
  onParallel,
  onRestore,
  confirmed,
  onTick,
  onPause,
  start,
  rate = 1,
  onDuration,
}: {
  id: string;
  api?: RefObject<Playback | null>;
  onParallel?: () => void;
  onRestore?: () => void;
  confirmed?: () => number;
  onTick?: (landed: boolean) => void;
  onPause?: () => void;
  start?: number;
  rate?: number;
  onDuration?: (n: number) => void;
}) {
  const mount = useRef<HTMLDivElement>(null);
  const [last, setLast] = useState(0);
  const [failureCode, setFailureCode] = useState<number>();
  const remember = useEffectEvent(() => setLast(confirmed?.() ?? 0));
  const [phase, setPhase] = useState<Phase>("ready");
  const [attempt, setAttempt] = useState(0);
  const [standard, setStandard] = useState(false);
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
      status: (phase) => {
        if (phase === "waiting") remember();
        setPhase(phase);
      },
      stalled: () => fail(undefined, true),
      reload(destination) {
        if (ended || failed || !video?.loadVideoById || document.hidden || resume.current?.retried) return false;
        resume.current = { id, at: destination, play: true, retried: true };
        stableSince = undefined;
        remember();
        setPhase("recovering");
        try {
          video.loadVideoById({ videoId: id, startSeconds: destination });
          return true;
        } catch {
          resume.current = null;
          setPhase("waiting");
          return false;
        }
      },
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
    function fail(code?: number, stalled = false) {
      if (ended || failed) return;
      failed = true;
      remember();
      setFailureCode(code);
      window.clearInterval(timer);
      window.clearTimeout(readyTimeout);
      const play = control.wantsPlay();
      // Flush the last confirmed sample before replacing a stalled iframe.
      if (advanced && play) paused();
      const recover = (code === 5 || stalled) && play && !resume.current?.retried && !document.hidden;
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
          host: standard ? "https://www.youtube.com" : "https://www.youtube-nocookie.com",
          playerVars: { playsinline: 1, origin: location.origin, start: Math.floor(at) },
          events: {
            onReady: ({ target: v }: { target: Video }) => {
              if (ended || failed) return;
              window.clearTimeout(readyTimeout);
              setPhase("ready");
              control.attach(v, initial().rate, Math.floor(at));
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
            onError: (event?: { data: number }) => {
              if (ended || failed) return;
              if (event?.data === 5 && control.recover()) return;
              fail(event?.data);
            },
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
  }, [id, apiRef, attempt, standard]);

  function restart(changeHost = false) {
    const at = (start ?? 0) / 1000;
    resume.current = { id, at, play: !!apiRef, retried: !changeHost };
    setPhase("recovering");
    if (changeHost) setStandard((current) => !current);
    else setAttempt((n) => n + 1);
  }
  return (
    <div>
      <div className="aspect-video min-h-[200px] w-full max-w-full overflow-hidden rounded-xl bg-black" ref={mount} />
      <YouTubeFeedback
        id={id}
        phase={phase}
        start={start ?? 0}
        last={last}
        code={failureCode}
        standard={standard}
        restart={restart}
        pause={() => apiRef?.current?.pause()}
        onParallel={onParallel}
        onRestore={onRestore}
      />
    </div>
  );
}
