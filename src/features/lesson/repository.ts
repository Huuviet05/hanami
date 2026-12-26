import "server-only";
import raw from "../../../seed/LES-N5-001.json";
import type { Card, Lesson, Question } from "./model";

// Draft data is read only in this server adapter. Explicit allowlist for the RSC payload.
export function getLesson(): Lesson {
  const word = raw.vocabulary[0];
  const grammar = raw.grammar[0];
  return {
    ...getOverview(),
    dialogue: raw.dialogue.map(({ id, ja, vi, speaker_vi, terms, audio_asset_id }) => ({
      id, ja, vi, speaker_vi, terms, audio_asset_id,
    })),
    word: {
      id: word.sense_id,
      word: word.surface,
      reading: word.reading,
      meaning: word.gloss_vi,
      example: word.example_ja,
      translation: word.example_vi,
    },
    grammar: { pattern: grammar.pattern, note: grammar.explanation_vi },
    questions: raw.quiz.questions.map(({ id, prompt, choices }): Question => ({ id, prompt, choices })),
    passMark: raw.quiz.pass_min_correct,
  };
}

export function getOverview() {
  return { id: raw.id, revision: raw.revision, title: raw.title_vi, level: raw.level };
}

export const privateQuestions = raw.quiz.questions;
export const reviewCards: Card[] = [
  { id: "rice", word: "ご飯", reading: "ごはん", meaning: "cơm, bữa ăn" },
  { id: "tea", word: "お茶", reading: "おちゃ", meaning: "trà" },
  { id: "fish", word: "魚", reading: "さかな", meaning: "cá" },
  { id: "shop", word: "店", reading: "みせ", meaning: "cửa hàng" },
  { id: "vegetable", word: "野菜", reading: "やさい", meaning: "rau" },
  { id: "egg", word: "卵", reading: "たまご", meaning: "trứng" },
  { id: "milk", word: "牛乳", reading: "ぎゅうにゅう", meaning: "sữa bò" },
  { id: "coffee", word: "コーヒー", reading: "コーヒー", meaning: "cà phê" },
];

export function getDeck() {
  return [...reviewCards, getLesson().word];
}
