export type Mode = "listen" | "echo" | "shadow";
export type Range = { a: number; b: number };
export type Settings = { mode: Mode; rate: number; repeat: number; gap: number };

export function validRange({ a, b }: Range, duration: number) {
  return Number.isFinite(a) && Number.isFinite(b) && a >= 0 && b > a && b <= duration;
}

export function cueAt(starts: number[], time: number) {
  const after = starts.findIndex(t => t > time);
  return Math.max(0, (after < 0 ? starts.length : after) - 1);
}

export function plan(starts: number[], range: Range, settings: Settings) {
  const { a, b } = range;
  const { rate, mode, repeat, gap } = settings;
  if (!validRange(range, starts.at(-1) ?? 0) || !Number.isInteger(repeat) || repeat < 1 || repeat > 10
    || !(rate >= 0.5 && rate <= 1.5) || !(gap >= 0 && gap <= 10)) return [];
  const cuts = [a, ...(mode === "echo" ? starts.filter(t => t > a && t < b) : []), b];
  let clock = 0;
  return Array.from({ length: repeat }, (_, turn) => cuts.slice(1).map((end, i) => {
    const start = cuts[i];
    const duration = (end - start) / rate;
    const at = clock;
    const echo = mode === "echo" ? duration : 0;
    clock += duration + echo + (end === b && turn + 1 < repeat ? gap : 0);
    return { turn: turn + 1, at, start, end, soundEnd: at + duration, echoEnd: at + duration + echo, until: clock };
  })).flat();
}

export function frame(slices: ReturnType<typeof plan>, elapsed: number, rate: number) {
  const part = slices.find(s => elapsed < s.until);
  if (!part) return null;
  const phase = elapsed < part.soundEnd ? "play" : elapsed < part.echoEnd ? "echo" : "gap";
  const position = phase === "play" ? part.start + Math.max(0, elapsed - part.at) * rate : part.end;
  return { phase, position, turn: part.turn, remaining: Math.ceil((phase === "echo" ? part.echoEnd : part.until) - elapsed) } as const;
}

export const stamp = (time: number) => Math.max(0, time).toFixed(1).replace(".", ",") + " s";
