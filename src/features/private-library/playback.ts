import type { Cue } from "./captions";

// Keep the editor, downloads and saved card references on the original speech times.
// Give the YouTube player room to seek without dropping the first syllable.
export function videoWindows(cues: Cue[], duration: number) {
  let previousEnd = 0;
  return cues.map((cue, i) => {
    if (!cue.autoJa || cue.manualTiming) {
      previousEnd = Math.max(previousEnd, cue.end);
      return cue;
    }
    const next = cues[i + 1];
    const gap = (next?.start ?? duration) - cue.end;
    const start = Math.min(cue.start, Math.max(previousEnd, cue.start - 320));
    const end = cue.end + Math.min(120, Math.max(0, next ? Math.floor(gap / 3) : gap));
    previousEnd = Math.max(previousEnd, end);
    return { ...cue, start, end };
  });
}

export function currentLine(cues: Cue[], position: number) {
  const index = cues.findLastIndex((c) => position >= c.start && position < c.end);
  if (index >= 0) return cues[index];
  // Bridge brief pauses, without extending the interval used for looping.
  const last = cues.findLastIndex((c) => c.start <= position);
  if (last < 0) return;
  const next = cues[last + 1];
  if (next && next.start - cues[last].end <= 1000) return cues[last];
}
