export type Playback = Pick<HTMLMediaElement, "play" | "pause" | "paused" | "currentTime" | "playbackRate"> & {
  readonly seeking?: boolean;
};

export type Video = {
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

type Events = {
  tick: (landed: boolean) => void;
  pause: () => void;
  stalled: (at: number) => void;
  retry: (at: number) => void;
  status: (state: "waiting" | "blocked" | "playing") => void;
};

// YouTube can report the requested time before any audio has buffered.
// Publish the new position only after observing movement near the target.
export function transport(start: number, events: Events, now = () => performance.now()) {
  let video: Video | undefined;
  let target: number | null = start > 0 ? start : null;
  let confirmed = start;
  let playing = false;
  let lastMotion = now();
  let previous: number | undefined;
  let wantedRate = 1;
  let waiting = false;
  let blocked = false;
  let stopped = false;
  let corrected = false;

  function resetClock() {
    previous = undefined;
    lastMotion = now();
    corrected = false;
  }
  function begin() {
    if (!playing) resetClock();
    playing = true;
    blocked = false;
  }
  function seek(at: number) {
    target = at;
    resetClock();
    video?.seekTo(at, true);
  }
  const media: Playback = {
    get currentTime() {
      return confirmed;
    },
    set currentTime(at: number) {
      seek(at);
    },
    get seeking() {
      return stopped || target !== null;
    },
    get paused() {
      return !video || video.getPlayerState() !== 1;
    },
    get playbackRate() {
      return wantedRate;
    },
    set playbackRate(value: number) {
      wantedRate = value;
      video?.setPlaybackRate(value);
    },
    async play() {
      if (stopped) return events.retry(target ?? confirmed);
      begin();
      video?.playVideo();
    },
    pause() {
      playing = false;
      waiting = false;
      blocked = false;
      video?.pauseVideo();
      if (!stopped) events.status("playing");
    },
  };
  function tick() {
    if (!video || stopped || blocked) return;
    const state = video.getPlayerState();
    const at = video.getCurrentTime();
    if (!Number.isFinite(at) || at < 0) return;
    const elapsed = playing ? now() - lastMotion : 0;
    if (state === 1) {
      begin();
      if (target !== null && (at < target - 0.25 || at > target + 0.45)) {
        // A cached frame from the old position is common while seeking.
        // Correct a keyframe landing just once after the seek settles.
        if (!corrected && elapsed >= 750) {
          corrected = true;
          previous = undefined;
          video.seekTo(target, true);
        }
      } else {
        const moved = previous !== undefined && at > previous && at - previous < 2;
        previous = at;
        if (moved || (target === null && at !== confirmed)) {
          const arrived = target !== null;
          confirmed = at;
          target = null;
          lastMotion = now();
          if (arrived || waiting) events.status("playing");
          waiting = false;
          events.tick(arrived);
          return;
        }
      }
    }
    if (!playing) return;
    if (elapsed > 12000) {
      stopped = true;
      events.stalled(target ?? confirmed);
    } else if (elapsed > 1200 && !waiting) {
      waiting = true;
      events.status("waiting");
    }
  }
  return {
    media,
    tick,
    destination: () => target ?? confirmed,
    wantsPlay: () => playing,
    attach(v: Video, rate: number) {
      video = v;
      resetClock();
      wantedRate = rate;
      if (rate !== 1) v.setPlaybackRate(rate);
      if (target !== null) v.seekTo(target, true);
      if (playing) v.playVideo();
    },
    state(value: number) {
      if (!video || stopped) return;
      if (value === 1) {
        if (blocked) events.status("playing");
        begin();
        if (wantedRate !== 1 && video.getPlaybackRate?.() !== wantedRate) video.setPlaybackRate(wantedRate);
      }
      if (value === 3 && target === null && !playing) begin();
      if (value === 2 || value === 0) {
        if (target !== null && playing) return;
        playing = waiting = blocked = false;
        if (target === null) {
          const at = video.getCurrentTime();
          if (Number.isFinite(at) && Math.abs(at - confirmed) < 1) confirmed = at;
          events.tick(false);
          events.pause();
        }
        events.status("playing");
      }
    },
    autoplayBlocked() {
      playing = false;
      blocked = true;
      events.status("blocked");
    },
    visible() {
      resetClock();
    },
    stop() {
      stopped = true;
      video = undefined;
    },
  };
}
