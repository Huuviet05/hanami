export type Playback = Pick<HTMLMediaElement, "play" | "pause" | "paused" | "currentTime" | "playbackRate"> & {
  readonly seeking?: boolean;
};

export type Video = {
  getDuration(): number;
  getCurrentTime(): number;
  getPlayerState(): number;
  getPlaybackRate(): number;
  seekTo(at: number, allowSeekAhead: boolean): void;
  loadVideoById?(options: { videoId: string; startSeconds: number }): void;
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
  reload?: (at: number) => boolean;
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
  let playingSince: number | undefined;
  let softRetried = false;
  let beforeSeek = start;

  function resetClock() {
    previous = undefined;
    playingSince = undefined;
    lastMotion = now();
    corrected = false;
  }
  function begin() {
    if (!playing) resetClock();
    playing = true;
    blocked = false;
  }
  function seek(at: number) {
    beforeSeek = confirmed;
    target = at;
    softRetried = false;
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
  function recover() {
    if (!video || stopped || !playing || blocked || softRetried || !events.reload) return false;
    // Mark the attempt before invoking the player. Some implementations
    // dispatch pause/ready events synchronously during loadVideoById.
    const oldTarget = target;
    softRetried = true;
    target ??= confirmed;
    if (events.reload(target)) {
      resetClock();
      return true;
    }
    target = oldTarget;
    return false;
  }
  function tick() {
    if (!video || stopped || blocked) return;
    const state = video.getPlayerState();
    const at = video.getCurrentTime();
    const valid = Number.isFinite(at) && at >= 0;
    const stamp = now();
    const elapsed = playing ? stamp - lastMotion : 0;
    if (state !== 1) playingSince = undefined;
    if (state === 1 && valid) {
      begin();
      // Only widen the arrival window while the video is playing. Buffering
      // time cannot justify accepting an old frame far beyond the new cue.
      playingSince ??= stamp;
      const advance = Math.min(2, (Math.max(0, stamp - playingSince) * wantedRate) / 1000);
      if (target !== null && (at < target - 0.25 || at > target + 0.45 + advance)) {
        // A cached frame from the old position is common while seeking.
        // Correct a keyframe landing just once after the seek settles.
        if (!corrected && elapsed >= 750) {
          corrected = true;
          previous = undefined;
          playingSince = undefined;
          video.seekTo(target, true);
        }
      } else {
        const moved = previous !== undefined && at > previous && at - previous < 2;
        previous = at;
        if (moved || (target === null && at !== confirmed)) {
          const arrived = target !== null;
          confirmed = at;
          target = null;
          softRetried = false;
          lastMotion = now();
          if (arrived || waiting) events.status("playing");
          waiting = false;
          events.tick(arrived);
          return;
        }
      }
    }
    if (!playing) return;
    if (
      elapsed > 5000 &&
      elapsed <= 12000 &&
      (state === 3 || state === -1) &&
      target !== null &&
      Math.abs(target - beforeSeek) >= 30 &&
      recover()
    )
      return;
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
    recover,
    destination: () => target ?? confirmed,
    wantsPlay: () => playing,
    attach(v: Video, rate: number, initialSecond?: number) {
      video = v;
      resetClock();
      wantedRate = rate;
      if (rate !== 1) v.setPlaybackRate(rate);
      if (target !== null && target !== initialSecond) v.seekTo(target, true);
      if (playing) v.playVideo();
    },
    state(value: number) {
      if (!video || stopped) return;
      if (value !== 1) playingSince = undefined;
      if (value === 1) {
        if (blocked) events.status("playing");
        begin();
        playingSince ??= now();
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
