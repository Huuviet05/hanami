"use client";
import { useEffect, useEffectEvent, useRef, useState, type RefObject } from "react";

export type Playback = Pick<HTMLMediaElement, "play" | "pause" | "paused" | "currentTime" | "playbackRate">;
type Video = {
  getDuration(): number;
  getCurrentTime(): number;
  getPlayerState(): number;
  getPlaybackRate(): number;
  seekTo(at: number, allowSeekAhead: boolean): void;
  playVideo(): void;
  pauseVideo(): void;
  destroy(): void;
  setPlaybackRate(rate: number): void;
};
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
  api,
  onTick,
  onPause,
  start,
  onDuration,
}: {
  id: string;
  api?: RefObject<Playback | null>;
  onTick?: () => void;
  onPause?: () => void;
  start?: number;
  onDuration?: (n: number) => void;
}) {
  const mount = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const initialTime = useEffectEvent(() => Math.max(0, Math.floor((start ?? 0) / 1000)));
  const durationChanged = useEffectEvent((size: number) => onDuration?.(size));
  const tick = useEffectEvent(() => onTick?.());
  const paused = useEffectEvent(() => onPause?.());
  const ready = useEffectEvent((video: Video) => {
    if (start) video.seekTo(start / 1000, true);
    onDuration?.(Math.round(video.getDuration() * 1000));
  });
  useEffect(() => {
    let ended = false,
      timer: number | undefined,
      video: Video | undefined;
    const el = document.createElement("div");
    mount.current?.replaceChildren(el);
    load()
      .then((yt) => {
        if (ended) return;
        video = new yt.Player(el, {
          width: "100%",
          height: "100%",
          videoId: id,
          host: "https://www.youtube-nocookie.com",
          playerVars: { playsinline: 1, origin: location.origin, start: initialTime() },
          events: {
            onReady: ({ target: v }: { target: Video }) => {
              if (ended) return;
              if (api)
                api.current = {
                  get currentTime() {
                    return v.getCurrentTime();
                  },
                  set currentTime(t: number) {
                    v.seekTo(t, true);
                  },
                  get paused() {
                    return v.getPlayerState() !== 1;
                  },
                  get playbackRate() {
                    return v.getPlaybackRate();
                  },
                  set playbackRate(rate: number) {
                    v.setPlaybackRate(rate);
                  },
                  async play() {
                    v.playVideo();
                  },
                  pause() {
                    v.pauseVideo();
                  },
                };
              ready(v);
              let known = v.getDuration();
              timer = window.setInterval(() => {
                if (!known && v.getDuration() > 0) {
                  known = v.getDuration();
                  durationChanged(Math.round(known * 1000));
                }
                if (v.getPlayerState() === 1) tick();
              }, 100);
            },
            onStateChange: ({ data }: { data: number }) => {
              if (!ended && (data === 2 || data === 0)) {
                tick();
                paused();
              }
            },
            onError: () => {
              if (!ended) setFailed(true);
            },
          },
        });
      })
      .catch(() => {
        if (!ended) setFailed(true);
      });
    return () => {
      ended = true;
      window.clearInterval(timer);
      video?.destroy();
      if (api) api.current = null;
    };
  }, [id, api, attempt]);
  return (
    <div>
      <div className="aspect-video min-h-[200px] w-full max-w-full overflow-hidden rounded-xl bg-black" ref={mount} />
      {failed && (
        <p role="alert">
          Không thể phát video nhúng.{" "}
          <button
            className="min-h-11 px-2 font-semibold text-accent"
            type="button"
            onClick={() => {
              setFailed(false);
              setAttempt((n) => n + 1);
            }}
          >
            Tải lại trình phát
          </button>{" "}
          <a
            className="underline"
            href={"https://www.youtube.com/watch?v=" + id + "&t=" + Math.floor((start ?? 0) / 1000) + "s"}
            target="_blank"
            rel="noreferrer"
          >
            Mở trên YouTube
          </a>
        </p>
      )}
    </div>
  );
}
