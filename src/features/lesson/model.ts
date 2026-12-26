export const steps = ["Hội thoại", "Từ vựng", "Ngữ pháp", "Kiểm tra"] as const;
export const lessonPath = "/bai-hoc/goi-mon";
export const stepLinks = steps.map((_, n) => lessonPath + "?buoc=" + n);

export type Question = {
  id: string;
  prompt: string;
  choices: Record<string, string>;
};
export type Selection = Record<string, string>;
export type Card = { id: string; word: string; reading: string; meaning: string };
export type Lesson = {
  id: string;
  revision: number;
  title: string;
  level: string;
  dialogue: {
    id: string;
    speaker_vi: string;
    audio_asset_id: string;
    ja: string;
    vi: string;
    terms: { surface: string; sense_id: string }[];
  }[];
  word: Card & { example: string; translation: string };
  grammar: { pattern: string; note: string };
  questions: Question[];
  passMark: number;
};
export type Summary = {
  correct: number;
  wrong: number;
  blank: number;
  total: number;
  percent: number;
  missed: string[];
};
export type Result = Summary & {
  details: { id: string; answer: string; explanation: string }[];
};
