import type { SkillAnalytics } from "../analytics/model";
import type { JlptLevel, PracticeOverview } from "./model";

export const practiceWindow = { days: 14, include_retry: false, include_hinted: false } as const;
const minimumSample = 5;
export const practiceSize = 5;

export type FocusTopic = {
  topic: string;
  level: JlptLevel;
  available: number;
  correct: number;
  total: number;
};

export type PracticeGuide =
  | { kind: "topics"; topics: FocusTopic[] }
  | { kind: "lesson"; title: string; attempt: string }
  | { kind: "empty" | "unavailable" | "error" };

// Analytics groups a topic across levels. Choose a level only for the next
// practice, preferring the learner's goal, then the closest available level.
export function rankTopics(
  scores: SkillAnalytics["by_topic"],
  bank: PracticeOverview["topics"],
  target: JlptLevel,
): FocusTopic[] {
  const distance = (level: JlptLevel) => Math.abs(Number(level[1]) - Number(target[1]));
  const choices = new Map<string, PracticeOverview["topics"][number]>();
  for (const entry of bank) {
    const { topic, level, count } = entry;
    if (count < 1 || !topic || topic.trim() !== topic || topic.length > 120) continue;
    const previous = choices.get(topic);
    if (!previous || distance(level) < distance(previous.level) ||
        (distance(level) === distance(previous.level) && level > previous.level)) {
      choices.set(topic, entry);
    }
  }
  const ranked: FocusTopic[] = [];
  for (const { topic, correct, total } of scores) {
    const choice = choices.get(topic);
    if (!choice || total < minimumSample || correct < 0 || correct > total) continue;
    ranked.push({ topic, level: choice.level, available: choice.count, correct, total });
  }
  // Compare exact fractions before rounding percentages for display.
  return ranked.sort((a, b) => a.correct * b.total - b.correct * a.total ||
    b.total - a.total || a.topic.localeCompare(b.topic, "vi"));
}

export function practiceGuide(
  stats: Pick<SkillAnalytics, "filters" | "by_topic"> | null,
  bank: PracticeOverview["topics"],
  target: JlptLevel,
): PracticeGuide {
  if (!stats) return { kind: "error" };
  const { filters, by_topic } = stats;
  if (filters.days !== practiceWindow.days || filters.include_hinted || filters.include_retry ||
      filters.mode || filters.skill || filters.topic) return { kind: "error" };
  const topics = rankTopics(by_topic, bank, target);
  if (topics.length) return { kind: "topics", topics };
  return { kind: by_topic.some(row => row.total >= minimumSample) ? "unavailable" : "empty" };
}
