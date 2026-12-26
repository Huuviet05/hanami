import type { Line } from "@/features/study/model";

// The same clock schedules speech, silence and subtitle transitions. Never put
// authenticated audio in persistent browser storage or a public URL.
export async function decodeLesson(context: AudioContext, lines: Line[], signal: AbortSignal) {
  const clips = await Promise.all(lines.map(async line => {
    if (!line.audio_asset_id) throw Error();
    const response = await fetch("/am-thanh/" + line.audio_asset_id, { signal, cache: "no-store" });
    if (!response.ok) throw Error();
    const clip = await context.decodeAudioData(await response.arrayBuffer());
    if (clip.duration <= 0 || clip.duration > 30) throw Error();
    return clip;
  }));
  const length = clips.reduce((n, c) => n + c.length, 0);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const starts = [0];
  let offset = 0;
  for (const clip of clips) {
    buffer.getChannelData(0).set(clip.getChannelData(0), offset);
    offset += clip.length;
    starts.push(offset / context.sampleRate);
  }
  return { buffer, starts };
}
