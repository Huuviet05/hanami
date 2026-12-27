export const clampTime = (ms: number, duration: number) => Math.max(0, Math.min(Math.round(ms), duration));

export function clockValue(raw: string, duration: number) {
  const match = /^(?:(\d{1,2}):)?([0-5]?\d):([0-5]\d)(?:[.,](\d{1,3}))?$/.exec(raw.trim());
  if (!match) return null;
  const result =
    (Number(match[1] ?? 0) * 3600 + Number(match[2]) * 60 + Number(match[3])) * 1000 +
    Number((match[4] ?? "").padEnd(3, "0"));
  return result <= duration ? result : null;
}

export type ClockAnchor = { at: number; since: number; rate: number };
export function clockAt(anchor: ClockAnchor, now: number, duration: number) {
  return clampTime(anchor.at + Math.max(0, now - anchor.since) * anchor.rate, duration);
}

export function companionTime(data: unknown, channel: string, duration: number) {
  if (!channel || !data || typeof data !== "object") return null;
  const { source, channel: key, type, state, ms } = data as Record<string, unknown>;
  if (source !== "hanami-clock" || key !== channel) return null;
  if (type === "installed" || type === "closed") return { type } as const;
  if (
    type !== "clock" ||
    typeof ms !== "number" ||
    !Number.isSafeInteger(ms) ||
    ms < 0 ||
    ms > duration + 1000 ||
    (state !== "playing" && state !== "paused" && state !== "waiting" && state !== "ad")
  )
    return null;
  return { type, state, ms: Math.min(duration, ms) } as const;
}
