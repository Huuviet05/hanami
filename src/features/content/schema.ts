import { z } from "zod";

const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/);
const text = z.string().regex(/\S/).max(2400);
const level = z.enum(["N5", "N4", "N3", "N2", "N1"]);
const audio = z.string().regex(/^[A-Za-z0-9_-]{1,96}\.(mp3|wav)$/);
const imageAsset = z.string().regex(/^[A-Za-z0-9_-]{1,96}\.(png|webp|jpg|jpeg)$/);
const particle = z.strictObject({
  sentence_ja: text,
  sentence_vi: text,
  role_vi: text,
  distractor_notes_vi: z.record(z.string().regex(/^[A-Z]$/), text),
});
const question = z.strictObject({
  id,
  level,
  skill: id,
  type: z.literal("single_choice"),
  prompt: text,
  topic: text.optional(),
  jlpt_group: z.enum(["vocab", "grammar", "reading", "listening"]).optional(),
  prompt_ja: text.optional(),
  image_asset_id: imageAsset.nullable().optional(),
  audio_asset_id: audio.nullable().optional(),
  sense_id: id.optional(),
  grammar_id: id.optional(),
  particle: particle.optional(),
  choices: z.record(z.string().regex(/^[A-Z]$/), text),
  correct_option_id: z.string().regex(/^[A-Z]$/),
  explanation_vi: text,
});
export const lessonSchema = z.strictObject({
  id,
  revision: z.int().positive().max(1000000),
  title_vi: text,
  topic: text.optional(),
  recommended_before: z.array(id).max(10).optional(),
  level,
  status: z.literal("draft"),
  source: text,
  rights_status: z.enum(["approved", "pending_editor_review"]),
  required_steps: z
    .array(z.enum(["read_dialogue", "open_word", "pass_quiz"]))
    .min(1)
    .max(3),
  dialogue: z
    .array(
      z.strictObject({
        id,
        speaker_vi: text,
        ja: text,
        vi: text,
        audio_asset_id: audio.nullable(),
        terms: z.array(z.strictObject({ surface: text, sense_id: id, reading: text.optional() })).max(100),
      }),
    )
    .min(1)
    .max(100),
  vocabulary: z
    .array(
      z.strictObject({
        sense_id: id,
        surface: text,
        reading: z
          .string()
          .regex(/^[ぁ-ゖァ-ヺー・ 　]+$/)
          .regex(/[ぁ-ゖァ-ヺ]/),
        gloss_vi: text,
        part_of_speech: text,
        example_ja: text,
        example_vi: text,
      }),
    )
    .min(1)
    .max(300),
  grammar: z
    .array(
      z.strictObject({
        id,
        pattern: text,
        explanation_vi: text,
        formula: text.optional(),
        context_vi: text.optional(),
        note_vi: text.optional(),
        example_ja: text.optional(),
        example_vi: text.optional(),
      }),
    )
    .max(100),
  quiz: z.strictObject({
    id,
    pass_min_correct: z.int().positive().max(100),
    questions: z.array(question).min(1).max(100),
  }),
});
export type LessonFile = z.infer<typeof lessonSchema>;

function duplicate(values: string[]) {
  return values.findIndex((value, i) => values.indexOf(value) !== i);
}

export function parsePackage(input: unknown): { error: string } | { lessons: LessonFile[] } {
  const items = Array.isArray(input) ? input : [input];
  if (items.length === 0 || items.length > 25) return { error: "Mỗi tệp cần từ 1 đến 25 bài." };
  const lessons: LessonFile[] = [];
  for (const [i, item] of items.entries()) {
    const at = "Bài " + (i + 1);
    const result = lessonSchema.safeParse(item);
    if (!result.success) {
      const issue = result.error.issues[0],
        path = issue.path;
      const q =
        path[0] === "quiz" && path[1] === "questions" ? item?.quiz?.questions?.[Number(path[2])] : null;
      const ref = q && id.safeParse(q.id).success ? " · " + q.id : "";
      const extra = issue.code === "unrecognized_keys" ? "." + issue.keys[0].slice(0, 50) : "";
      const detail = ref ? " Câu một lựa chọn chỉ được có một khóa đúng." : "";
      return { error: at + ref + " · " + (path.join(".") || "JSON") + extra + " không hợp lệ." + detail };
    }
    const lesson = result.data;
    if (lessons.some((l) => l.id === lesson.id)) return { error: at + " · id trùng " + lesson.id };
    const fields: Record<string, string[]> = {
      dialogue: lesson.dialogue.map((d) => d.id),
      vocabulary: lesson.vocabulary.map((v) => v.sense_id),
      grammar: lesson.grammar.map((g) => g.id),
      "quiz.questions": lesson.quiz.questions.map((q) => q.id),
      required_steps: lesson.required_steps,
    };
    for (const [name, values] of Object.entries(fields)) {
      const idx = duplicate(values);
      if (idx >= 0) return { error: at + " · " + name + "[" + idx + "] trùng mã " + values[idx] };
    }
    for (const line of lesson.dialogue)
      for (const term of line.terms) {
        if (!line.ja.includes(term.surface) || !lesson.vocabulary.some((v) => v.sense_id === term.sense_id))
          return { error: at + " · dialogue." + line.id + " không khớp từ " + term.sense_id };
      }
    if (lesson.quiz.pass_min_correct > lesson.quiz.questions.length)
      return { error: at + " · quiz.pass_min_correct vượt số câu." };
    for (const q of lesson.quiz.questions) {
      const labels = Object.values(q.choices).map((s) => s.trim());
      if (labels.length < 2 || duplicate(labels) >= 0 || !Object.hasOwn(q.choices, q.correct_option_id))
        return {
          error: at + " · quiz.questions." + q.id + " cần các phương án khác nhau và đúng một khóa hợp lệ.",
        };
      if (q.sense_id && !lesson.vocabulary.some((v) => v.sense_id === q.sense_id))
        return { error: at + " · quiz.questions." + q.id + " không khớp từ " + q.sense_id };
      if (q.grammar_id && !lesson.grammar.some((g) => g.id === q.grammar_id))
        return { error: at + " · quiz.questions." + q.id + " không khớp ngữ pháp " + q.grammar_id };
      if (q.particle) {
        const notes = q.particle.distractor_notes_vi;
        for (const key of Object.keys(notes)) {
          if (!Object.hasOwn(q.choices, key))
            return {
              error:
                at + " · quiz.questions." + q.id + " · particle.distractor_notes_vi." + key + " không tồn tại.",
            };
        }
        for (const key of Object.keys(q.choices)) {
          if (key !== q.correct_option_id && !Object.hasOwn(notes, key))
            return {
              error:
                at +
                " · quiz.questions." +
                q.id +
                " thiếu lý do loại trừ cho phương án " +
                key +
                ".",
            };
        }
      }
    }
    lessons.push(lesson);
  }
  return { lessons };
}
