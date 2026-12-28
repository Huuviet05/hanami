import { z } from "zod";
import { validKey } from "./choices";
export const levels = ["N5","N4","N3","N2","N1"] as const;
export const MAX_QUESTIONS = 500;
export const clean = (s:string) => s.normalize("NFKC").toLowerCase().replace(/\s+/g," ").trim();
// Reject malformed Unicode and control characters before sending the draft to PostgreSQL JSONB.
const field=(limit:number)=>z.string().trim().min(1).max(limit)
  .refine(value=>!/[\p{Cs}\p{Cc}]/u.test(value.replace(/[\t\r\n]/g,"")));
export const item = z.strictObject({
  kind:z.enum(["single","multi","boolean"]).optional(),
  prompt: field(200),
  options:z.array(field(100)).min(2).max(4),
  correct:z.int().min(0).max(15),
  explanation:field(350),
}).refine(q=>validKey(q,q.correct) && new Set(q.options.map(clean)).size===q.options.length);
export const quiz = z.strictObject({
  title:field(80), level:z.enum(levels), rights:z.literal(true),
  questions:z.array(item).min(1).max(MAX_QUESTIONS),
}).refine(d=>new Set(d.questions.map(q=>clean(q.prompt))).size===d.questions.length);
export type Question = z.infer<typeof item>;
export type Quiz = z.infer<typeof quiz>;
export type State = "draft"|"pending"|"approved"|"returned";
export type Summary = { id:string; revision:number; title:string; level:string; count:number; state?:State; published?:boolean };
export type Catalog = { public:Summary[]; mine:Summary[]; queue:Summary[] };
export type Document = { body:Quiz; revision:number; state?:State; mine?:boolean; published?:boolean };
export type Past = { id:string; title:string; count:number; teams:boolean; ended:string };
export const states = { draft:"Bản nháp", pending:"Chờ duyệt", approved:"Đã xuất bản", returned:"Cần chỉnh sửa" };
export const errors = { denied:"Bạn không có quyền thực hiện thao tác này.", missing:"Quiz hoặc báo cáo không còn khả dụng.",
  changed:"Phiên bản đã thay đổi. Tải lại trang để kiểm tra trước khi lưu.",
  invalid:"Kiểm tra câu hỏi, lựa chọn, đáp án đúng và lời giải. Không lặp câu hỏi hoặc lựa chọn.",
  limit:"Đã đạt giới hạn 100 quiz mỗi tài khoản.", unavailable:"Chưa kết nối được kho quiz. Hãy thử lại." };
const current = { id:z.uuid(),revision:z.int().positive() };
export const mutation = z.union([
  z.strictObject({action:z.literal("save"),body:quiz}),
  z.strictObject({action:z.literal("save"),body:quiz,...current}),
  z.strictObject({action:z.enum(["submit","approve","return","withdraw"]),...current}),
]);
export const resource = z.strictObject({ id:z.uuid(), draft:z.boolean() });
export const attempt = resource.extend({revision:z.int().positive(), index:z.int().min(0).max(MAX_QUESTIONS-1),
  choice:z.int().min(-1).max(15)});
export type Attempt = z.infer<typeof attempt>;
export const questionView = (q:Quiz["questions"][number]) => ({ prompt:q.prompt, options:q.options, ...(q.kind ? {kind:q.kind} : {}) });
