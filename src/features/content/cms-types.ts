import { z } from "zod";
import type { LessonFile } from "./schema";

export const cmsRevisionSummarySchema = z.object({
  id: z.string(),
  lesson_id: z.string(),
  revision: z.number(),
  title_vi: z.string(),
  level: z.string(),
  topic: z.string(),
  rights_status: z.string(),
  submitted_at: z.string(),
  updated_at: z.string(),
  edit_version: z.number().int().positive(),
  published_at: z.string().nullable(),
  withdrawn_at: z.string().nullable(),
  withdrawal_mode: z.string().nullable(),
  dialogue_count: z.number(),
  vocabulary_count: z.number(),
  grammar_count: z.number(),
  question_count: z.number(),
  missing_audio_count: z.number(),
  missing_media_count: z.number(),
  issues: z.array(z.string()),
  report_count: z.number(),
});
export type CmsRevisionSummary = z.infer<typeof cmsRevisionSummarySchema>;

export const cmsAssetSchema = z.object({
  bucket: z.enum(["lesson-audio", "lesson-media"]),
  name: z.string(),
  mimetype: z.string(),
  size: z.number(),
  created_at: z.string().nullable(),
});
export type CmsAsset = z.infer<typeof cmsAssetSchema>;

export type EditorSectionId =
  | "general"
  | "dialogue"
  | "vocabulary"
  | "grammar"
  | "quiz"
  | "assets"
  | "checklist";

export type ChecklistItem = {
  id: string;
  label_vi: string;
  status: "ok" | "warn" | "error";
  detail_vi: string;
  section: EditorSectionId;
  anchor?: string;
};

export function formatAssetSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function createEmptyLessonTemplate(seedCode = "LES-N5-NEW"): LessonFile {
  const safeId = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(seedCode) ? seedCode : "LES-N5-NEW";
  return {
    id: safeId,
    revision: 1,
    title_vi: "Bài học mới",
    topic: "Giao tiếp",
    level: "N5",
    status: "draft",
    source: "Tình huống tự biên soạn cho Hanami",
    rights_status: "pending_editor_review",
    required_steps: ["read_dialogue", "open_word", "pass_quiz"],
    dialogue: [
      {
        id: "s-01",
        speaker_vi: "Người học",
        ja: "こんにちは。",
        vi: "Xin chào.",
        audio_asset_id: null,
        terms: [{ surface: "こんにちは", sense_id: "w-01" }],
      },
    ],
    vocabulary: [
      {
        sense_id: "w-01",
        surface: "こんにちは",
        reading: "こんにちは",
        gloss_vi: "xin chào (ban ngày)",
        part_of_speech: "expression",
        example_ja: "こんにちは、元気ですか。",
        example_vi: "Xin chào, bạn khỏe không?",
      },
    ],
    grammar: [
      {
        id: "g-01",
        pattern: "N + です",
        explanation_vi: "Mẫu câu khẳng định lịch sự cơ bản.",
        formula: "Danh từ (N) + です",
        context_vi: "Dùng khi giới thiệu tên, đồ vật hoặc trạng thái một cách lịch sự.",
        note_vi: "Thể phủ định tương ứng là じゃありません / ではありません.",
        example_ja: "学生です。",
        example_vi: "Tôi là học sinh.",
      },
    ],
    quiz: {
      id: "quiz-01",
      pass_min_correct: 1,
      questions: [
        {
          id: "q-01",
          level: "N5",
          skill: "vocab",
          jlpt_group: "vocab",
          topic: "Giao tiếp",
          type: "single_choice",
          prompt: "Từ こんにちは thường dùng khi nào?",
          prompt_ja: "こんにちは",
          sense_id: "w-01",
          choices: {
            A: "Chào ban ngày",
            B: "Chúc ngủ ngon",
            C: "Tạm biệt lâu dài",
          },
          correct_option_id: "A",
          explanation_vi: "こんにちは là lời chào lịch sự vào ban ngày.",
        },
      ],
    },
  };
}

export function buildPrePublishChecklist(
  lesson: LessonFile,
  assets: CmsAsset[],
  serverIssues: string[] = [],
  schemaValid = true,
): ChecklistItem[] {
  const audioSet = new Set(
    assets.filter((a) => a.bucket === "lesson-audio" && a.size > 0).map((a) => a.name),
  );
  const mediaSet = new Set(
    assets.filter((a) => a.bucket === "lesson-media" && a.size > 0).map((a) => a.name),
  );

  const items: ChecklistItem[] = [];

  // 1. General info
  const generalOk =
    Boolean(lesson.id.trim()) &&
    Boolean(lesson.title_vi.trim()) &&
    Boolean(lesson.source.trim()) &&
    Boolean(lesson.topic?.trim());
  items.push({
    id: "general",
    label_vi: "Thông tin bài học",
    status: generalOk ? "ok" : "warn",
    detail_vi: generalOk
      ? `${lesson.id} · ${lesson.level} · Chủ đề ${lesson.topic}`
      : "Bổ sung mã bài, tiêu đề, chủ đề hoặc nguồn biên soạn.",
    section: "general",
    anchor: "field-title-vi",
  });

  // 2. Dialogue
  const badDialogue = lesson.dialogue.find((d) => !d.ja.trim() || !d.speaker_vi.trim());
  items.push({
    id: "dialogue",
    label_vi: "Hội thoại",
    status: lesson.dialogue.length === 0 || badDialogue ? "error" : "ok",
    detail_vi:
      lesson.dialogue.length === 0
        ? "Cần ít nhất 1 câu thoại."
        : badDialogue
          ? `Kiểm tra vai thoại hoặc câu tiếng Nhật ở ${badDialogue.id}.`
          : `${lesson.dialogue.length} câu thoại đầy đủ.`,
    section: "dialogue",
    anchor: badDialogue ? `dialogue-${badDialogue.id}` : undefined,
  });

  // 3. Vietnamese translations
  const missingVi = lesson.dialogue.find((d) => !d.vi.trim());
  items.push({
    id: "translations",
    label_vi: "Bản dịch tiếng Việt",
    status: missingVi ? "error" : "ok",
    detail_vi: missingVi
      ? `Thiếu bản dịch ở câu ${missingVi.id}.`
      : `Đã có bản dịch cho cả ${lesson.dialogue.length} câu thoại.`,
    section: "dialogue",
    anchor: missingVi ? `dialogue-${missingVi.id}` : undefined,
  });

  // 4. Vocabulary & links
  const vocabIds = new Set(lesson.vocabulary.map((v) => v.sense_id));
  let brokenTerm: { lineId: string; senseId: string } | null = null;
  for (const line of lesson.dialogue) {
    for (const term of line.terms) {
      if (!line.ja.includes(term.surface) || !vocabIds.has(term.sense_id)) {
        brokenTerm = { lineId: line.id, senseId: term.sense_id };
        break;
      }
    }
    if (brokenTerm) break;
  }
  const kanaBad = lesson.vocabulary.find((v) => !/^[ぁ-ゖァ-ヺー・ 　]+$/.test(v.reading));
  items.push({
    id: "vocabulary",
    label_vi: "Từ vựng và liên kết",
    status: brokenTerm || kanaBad || lesson.vocabulary.length === 0 ? "error" : "ok",
    detail_vi: brokenTerm
      ? `Liên kết từ ${brokenTerm.senseId} trong ${brokenTerm.lineId} chưa khớp câu thoại hoặc kho từ.`
      : kanaBad
        ? `Cách đọc của ${kanaBad.sense_id} phải viết hoàn toàn bằng kana.`
        : `${lesson.vocabulary.length} từ vựng hợp lệ.`,
    section: brokenTerm ? "dialogue" : "vocabulary",
    anchor: brokenTerm ? `dialogue-${brokenTerm.lineId}` : kanaBad ? `vocab-${kanaBad.sense_id}` : undefined,
  });

  // 5. Grammar (5 publish-required keys)
  const reqGrammar = ["formula", "context_vi", "note_vi", "example_ja", "example_vi"] as const;
  const incompleteGrammar = lesson.grammar.find((g) =>
    reqGrammar.some((k) => typeof g[k] !== "string" || !g[k].trim()),
  );
  items.push({
    id: "grammar",
    label_vi: "Ngữ pháp (5 trường xuất bản)",
    status: incompleteGrammar ? "error" : "ok",
    detail_vi: incompleteGrammar
      ? `Mẫu ${incompleteGrammar.id} thiếu công thức, ngữ cảnh, lưu ý hoặc ví dụ song ngữ.`
      : `${lesson.grammar.length} mẫu ngữ pháp đủ điều kiện.`,
    section: "grammar",
    anchor: incompleteGrammar ? `grammar-${incompleteGrammar.id}` : undefined,
  });

  // 6. Quiz & explanations
  const badQuestion = lesson.quiz.questions.find((q) => {
    const vals = Object.values(q.choices).map((s) => s.trim());
    return (
      !q.prompt.trim() ||
      !q.explanation_vi.trim() ||
      vals.length < 2 ||
      new Set(vals).size !== vals.length ||
      !Object.hasOwn(q.choices, q.correct_option_id)
    );
  });
  const passInvalid = lesson.quiz.pass_min_correct > lesson.quiz.questions.length;
  items.push({
    id: "quiz",
    label_vi: "Câu hỏi và lời giải",
    status: !schemaValid || badQuestion || passInvalid ? "error" : "ok",
    detail_vi: passInvalid
      ? "Ngưỡng đạt vượt quá tổng số câu hỏi."
      : badQuestion
        ? `Kiểm tra phương án, khóa đúng hoặc lời giải tại câu ${badQuestion.id}.`
        : !schemaValid
          ? "Còn trường chưa đúng định dạng schema."
          : `${lesson.quiz.questions.length} câu hỏi hợp lệ (đạt từ ${lesson.quiz.pass_min_correct}).`,
    section: "quiz",
    anchor: badQuestion ? `quiz-${badQuestion.id}` : undefined,
  });

  // 7. Audio assets
  const missingAudioLines = lesson.dialogue.filter(
    (l) => !l.audio_asset_id || !audioSet.has(l.audio_asset_id),
  );
  const missingQuizAudio = lesson.quiz.questions.filter(
    (q) => q.audio_asset_id && !audioSet.has(q.audio_asset_id),
  );
  const totalMissingAudio = missingAudioLines.length + missingQuizAudio.length;
  items.push({
    id: "audio",
    label_vi: "Tệp âm thanh",
    status: totalMissingAudio > 0 ? "error" : "ok",
    detail_vi:
      totalMissingAudio > 0
        ? `Còn thiếu ${totalMissingAudio} bản thu hợp lệ trong kho lesson-audio (${missingAudioLines.map((l) => l.id).concat(missingQuizAudio.map((q) => q.id)).join(", ")}).`
        : "Tất cả câu thoại và câu hỏi có âm thanh đều đã tồn tại trong kho.",
    section: missingAudioLines.length > 0 ? "dialogue" : "assets",
    anchor: missingAudioLines[0] ? `dialogue-${missingAudioLines[0].id}` : undefined,
  });

  // 8. Image assets
  const missingImages = lesson.quiz.questions.filter(
    (q) => q.image_asset_id && !mediaSet.has(q.image_asset_id),
  );
  items.push({
    id: "images",
    label_vi: "Hình ảnh minh họa",
    status: missingImages.length > 0 ? "error" : "ok",
    detail_vi:
      missingImages.length > 0
        ? `Thiếu tệp ảnh trong kho lesson-media ở câu: ${missingImages.map((q) => q.id).join(", ")}.`
        : "Không có liên kết hình ảnh bị thiếu.",
    section: missingImages.length > 0 ? "quiz" : "assets",
    anchor: missingImages[0] ? `quiz-${missingImages[0].id}` : undefined,
  });

  // 9. Rights approval
  const rightsOk = lesson.rights_status === "approved";
  items.push({
    id: "rights",
    label_vi: "Quyền sử dụng",
    status: rightsOk ? "ok" : "warn",
    detail_vi: rightsOk
      ? "Đã đánh dấu xác nhận quyền sử dụng."
      : "Chưa xác nhận quyền sử dụng. Chỉ đánh dấu sau khi kiểm duyệt bản quyền thật.",
    section: "general",
    anchor: "field-rights",
  });

  // 10. Moderation / server blockers
  const ready = serverIssues.length === 0 && items.every((i) => i.status === "ok");
  items.push({
    id: "review",
    label_vi: "Trạng thái kiểm duyệt",
    status: ready ? "ok" : "warn",
    detail_vi: ready
      ? "Sẵn sàng chuyển quản trị viên duyệt xuất bản."
      : serverIssues.length > 0
        ? `Còn ${serverIssues.length} điều kiện chặn từ máy chủ: ${serverIssues[0]}`
        : "Hoàn tất các mục lỗi/cảnh báo ở trên trước khi gửi quản trị viên duyệt.",
    section: "checklist",
  });

  return items;
}

export function revisionStatusMeta(r: Pick<CmsRevisionSummary, "published_at" | "withdrawn_at" | "withdrawal_mode" | "issues">): {
  key: "draft" | "ready" | "published" | "hidden" | "purged";
  label: string;
  tone: "consolidating" | "correct" | "wrong";
} {
  if (r.withdrawn_at) {
    return r.withdrawal_mode === "purge"
      ? { key: "purged", label: "Đã gỡ hoàn toàn", tone: "wrong" }
      : { key: "hidden", label: "Đã ẩn khẩn cấp", tone: "wrong" };
  }
  if (r.published_at) {
    return { key: "published", label: "Đã xuất bản", tone: "correct" };
  }
  if (r.issues.length === 0) {
    return { key: "ready", label: "Sẵn sàng duyệt", tone: "correct" };
  }
  return { key: "draft", label: "Bản nháp", tone: "consolidating" };
}
