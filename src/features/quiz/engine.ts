import type { MistakeStatus } from "./model";

export type ScoreInputItem = {
  question_code: string;
  choices: Record<string, string>;
  correct_option_id: string;
  selected_option_id: string | null | undefined;
};

export type ScoreSummary = {
  correct: number;
  wrong: number;
  blank: number;
  total: number;
  percent: number | null;
  mistake_item_ids: string[];
  outcomes: Record<string, "correct" | "wrong" | "blank">;
};

/**
 * Pure server-grade scoring using fixed option codes (never visual order).
 * Returns percent = null when total === 0 ("Chưa có dữ liệu").
 */
export function computeScore(items: ScoreInputItem[]): ScoreSummary {
  const outcomes: Record<string, "correct" | "wrong" | "blank"> = {};
  const mistake_item_ids: string[] = [];
  let correct = 0;
  let wrong = 0;
  let blank = 0;
  for (const item of items) {
    const picked = item.selected_option_id;
    if (!picked) {
      blank++;
      outcomes[item.question_code] = "blank";
      mistake_item_ids.push(item.question_code);
    } else if (Object.hasOwn(item.choices, picked) && picked === item.correct_option_id) {
      correct++;
      outcomes[item.question_code] = "correct";
    } else {
      wrong++;
      outcomes[item.question_code] = "wrong";
      mistake_item_ids.push(item.question_code);
    }
  }
  const total = correct + wrong + blank;
  const percent = total === 0 ? null : Math.round((correct * 1000) / total) / 10;
  return { correct, wrong, blank, total, percent, mistake_item_ids, outcomes };
}

/**
 * Fisher-Yates shuffle returning a new array of fixed option codes.
 */
export function shuffleOptionOrder(ids: string[], rng: () => number = Math.random): string[] {
  const copy = [...ids];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

/**
 * Selects distinct questions without ever duplicating entries to pad count.
 */
export function selectDistinctQuestions<T extends { id: string }>(
  pool: T[],
  requested: number,
  allowFewer: boolean,
  rng: () => number = Math.random,
):
  | { ok: true; items: T[]; available: number; requested: number }
  | { ok: false; reason: "NO_QUESTIONS" | "INSUFFICIENT_QUESTIONS"; available: number; requested: number } {
  const seen = new Set<string>();
  const unique: T[] = [];
  for (const item of pool) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      unique.push(item);
    }
  }
  if (unique.length === 0) {
    return { ok: false, reason: "NO_QUESTIONS", available: 0, requested };
  }
  if (unique.length < requested && !allowFewer) {
    return { ok: false, reason: "INSUFFICIENT_QUESTIONS", available: unique.length, requested };
  }
  const shuffled = shuffleOptionOrder(
    unique.map((_, i) => String(i)),
    rng,
  ).map((idx) => unique[Number(idx)]!);
  return {
    ok: true,
    items: shuffled.slice(0, Math.min(requested, shuffled.length)),
    available: unique.length,
    requested,
  };
}

export function localDayInTimezone(utcIso: string, timezone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(utcIso));
}

export type MistakeState = {
  status: MistakeStatus;
  correct_day_streak: number;
  last_correct_local_day: string | null;
  wrong_count: number;
};

export type MistakeEvent = {
  outcome: "correct" | "wrong" | "blank";
  used_hint: boolean;
  local_day: string;
};

/**
 * Pure state machine implementing all 6 ERR-03 mistake recovery rules:
 * 1. Wrong or blank -> needs_review, streak 0, wrong_count + 1
 * 2. Correct without hint on a new day -> streak + 1 (1 => consolidating, >=2 => resolved)
 * 3. Multiple corrects on the same local_day -> count as 1 day
 * 4. Correct with hint -> do not advance streak
 * 5. Wrong again -> reopen needs_review and reset streak to 0
 * 6. Historical local_day stays frozen at event time (not recomputed on timezone change)
 */
export function advanceMistakeState(current: MistakeState | null, event: MistakeEvent): MistakeState {
  if (event.outcome === "wrong" || event.outcome === "blank") {
    return {
      status: "needs_review",
      correct_day_streak: 0,
      last_correct_local_day: null,
      wrong_count: (current?.wrong_count ?? 0) + 1,
    };
  }
  if (!current) {
    return {
      status: "resolved",
      correct_day_streak: 0,
      last_correct_local_day: event.local_day,
      wrong_count: 0,
    };
  }
  if (event.used_hint || current.status === "resolved" || current.last_correct_local_day === event.local_day) {
    return { ...current };
  }
  const streak = current.correct_day_streak + 1;
  return {
    status: streak >= 2 ? "resolved" : "consolidating",
    correct_day_streak: streak,
    last_correct_local_day: event.local_day,
    wrong_count: current.wrong_count,
  };
}

export function isImeComposing(event: { isComposing?: boolean; keyCode?: number }) {
  return Boolean(event.isComposing || event.keyCode === 229);
}
