import { z } from "zod";

export const reportContentTypes = [
  "lesson",
  "dialogue",
  "vocabulary",
  "grammar",
  "question",
  "explanation",
  "image",
  "audio",
] as const;

export const reportReasons = [
  "typo",
  "wrong_reading",
  "wrong_meaning",
  "wrong_grammar",
  "wrong_answer",
  "wrong_explanation",
  "audio_broken",
  "image_broken",
  "other",
] as const;

export const reportStatuses = ["open", "triaged", "resolved", "dismissed"] as const;

export const contentTypeLabels: Record<(typeof reportContentTypes)[number], string> = {
  lesson: "Bài học",
  dialogue: "Câu hội thoại",
  vocabulary: "Từ vựng",
  grammar: "Ngữ pháp",
  question: "Câu hỏi quiz",
  explanation: "Lời giải",
  image: "Hình ảnh",
  audio: "Âm thanh",
};

export const reasonLabels: Record<(typeof reportReasons)[number], string> = {
  typo: "Sai chính tả",
  wrong_reading: "Sai cách đọc",
  wrong_meaning: "Sai nghĩa",
  wrong_grammar: "Sai ngữ pháp",
  wrong_answer: "Sai đáp án",
  wrong_explanation: "Lời giải chưa chính xác",
  audio_broken: "Âm thanh không hoạt động",
  image_broken: "Hình ảnh không hiển thị",
  other: "Lý do khác",
};

export const statusLabels: Record<(typeof reportStatuses)[number], string> = {
  open: "Chờ xử lý",
  triaged: "Đang phân loại",
  resolved: "Đã xử lý",
  dismissed: "Không hợp lệ / bỏ qua",
};

export const submitReportSchema = z.object({
  content_type: z.enum(reportContentTypes),
  content_id: z.string().trim().min(1).max(160),
  lesson_id: z.string().trim().min(1).max(120).optional().nullable(),
  lesson_revision_id: z.uuid().optional().nullable(),
  question_revision_id: z.uuid().optional().nullable(),
  content_version: z.number().int().min(1).optional(),
  reason: z.enum(reportReasons),
  description: z.string().trim().max(1000).optional(),
});

export const resolveReportSchema = z.object({
  status: z.enum(reportStatuses),
  category: z.string().trim().max(80).optional(),
  resolution_note: z.string().trim().max(1000).optional(),
});

export const contentReportItemSchema = z.object({
  id: z.uuid(),
  report_code: z.string(),
  content_type: z.enum(reportContentTypes),
  content_id: z.string(),
  lesson_id: z.string().nullable(),
  lesson_title: z.string().nullable(),
  lesson_revision_id: z.string().nullable(),
  question_revision_id: z.string().nullable(),
  content_version: z.number().int(),
  reason: z.enum(reportReasons),
  description: z.string().nullable(),
  status: z.enum(reportStatuses),
  category: z.string().nullable(),
  resolution_note: z.string().nullable(),
  handled_at: z.string().nullable(),
  created_at: z.string(),
});

export const contentReportListSchema = z.object({
  total: z.number().int(),
  counts: z.object({
    open: z.number().int(),
    triaged: z.number().int(),
    resolved: z.number().int(),
    dismissed: z.number().int(),
  }),
  items: z.array(contentReportItemSchema),
});

export type ReportContentType = (typeof reportContentTypes)[number];
export type ReportReason = (typeof reportReasons)[number];
export type ReportStatus = (typeof reportStatuses)[number];
export type ContentReportList = z.infer<typeof contentReportListSchema>;
