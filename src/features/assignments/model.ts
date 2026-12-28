import { z } from "zod";
import { MAX_QUESTIONS } from "../quiz-studio/model";
import { name, quizSource } from "../live-quiz/model";
import type { Card, Report } from "../live-quiz/report";

export const duration = z.union([z.literal(1),z.literal(24),z.literal(168)]);
export const creation = z.strictObject({source:quizSource,count:z.int().min(1).max(MAX_QUESTIONS),hours:duration});
export const request = z.discriminatedUnion("op",[
  z.strictObject({op:z.literal("read")}),
  z.strictObject({op:z.literal("close")}),
  z.strictObject({op:z.literal("join"),name}),
  z.strictObject({op:z.literal("answer"),turn:z.int().min(0).max(MAX_QUESTIONS-1),choice:z.int().min(0).max(15)}),
]);
export type Request=z.infer<typeof request>;
export type Item={id:string;title:string;end:string;count:number;closed:boolean};
export type View={
  host:boolean;title:string;end:number;now:number;count:number;closed:boolean;
  members?:{name:string;count:number}[]; turn?:number; question?:Card["question"]; report?:Report;
};
export const problems={
  missing:"Không tìm thấy bài giao.",signin:"Hãy đăng nhập để tạo phòng.",denied:"Bạn không thể thực hiện thao tác này.",
  duplicate:"Tên này đã được dùng trong phòng.",full:"Phòng đã đủ 30 người.",
  unavailable:"Chưa kết nối được kho quiz. Hãy thử lại.",invalid:"Kiểm tra tên hiển thị và lựa chọn của bạn.",
  limit:"Bạn đang có ba bài còn hạn. Hãy kết thúc một bài trước khi giao thêm.",
  conflict:"Bài vừa thay đổi. Hãy thử lại.",
};
export type Failure={error:keyof typeof problems};
export type Response=Failure|{view:View};
