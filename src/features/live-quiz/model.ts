import { z } from "zod";
import {variants} from "./outfit";
import {durations} from "./timing";
import type { Report, Team } from "./report";
import type { Question } from "../deck-quiz/model";

export const name = z.string().trim().min(1).max(20).regex(/^[\p{L}\p{M}\p{N} ._-]+$/u);
export const quizSource = z.union([z.string().regex(/^N[1-5]-\d{1,3}$/), z.string().regex(/^(draft|quiz):/).refine(v=>z.uuid().safeParse(v.split(":").slice(1).join(":")).success)]);
const look=z.int().min(0).max(variants-1);
const avatar=look.optional();
const seconds=z.literal(durations);
const pin = z.string().regex(/^[0-9]{8}$/);
const turn = z.int().nonnegative();
export const command = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("create"), name, avatar, source: quizSource,
    teams: z.boolean().optional(),
    count: z.int().positive(), bonus: z.boolean(),
    seconds }),
  z.strictObject({action:z.literal("dress"),pin,avatar:look}),
  z.strictObject({action:z.literal("configure"),pin,seconds,bonus:z.boolean()}),
  z.strictObject({action:z.literal("standings"),pin,hidden:z.boolean()}),
  z.strictObject({action:z.literal("extend"),pin,turn}),
  z.strictObject({ action: z.literal("join"), pin, name, avatar }),
  z.strictObject({ action: z.literal("member"), pin, id: z.uuid(), approve: z.boolean() }),
  z.strictObject({ action: z.literal("lock"), pin, locked: z.boolean() }),
  z.strictObject({ action: z.literal("answer"), pin, turn, activeMs:z.int().min(0).max(70000).optional(), choice: z.number().int().min(0).max(15) }),
  z.strictObject({ action: z.literal("next"), pin, turn }),
  z.strictObject({action:z.literal("admit"),pin,ids:z.array(z.uuid()).min(1).max(29)}),
  z.strictObject({action:z.literal("swap"),pin,a:z.uuid(),b:z.uuid()}),
  z.strictObject({action:z.enum(["pause","resume","seal"]),pin,turn}),
  z.strictObject({action:z.literal("review"),pin,match:z.uuid(),index:z.int().min(-1).max(499)}),
  z.strictObject({action:z.literal("replay"),pin,match:z.uuid()}),
  z.strictObject({ action: z.enum(["read","start","close","leave"]), pin }),
]);
export type Command = z.infer<typeof command>;
export type Phase = "lobby" | "playing" | "reveal" | "finished" | "closed" | "waiting";
export type Score = { avatar?:number; team?: Team; id: string; name: string; right: number; points: number; rank: number; answered: boolean };
export type View = {
  grace?:boolean; extended?:boolean; hideRanks?:boolean; took?:number; counts?:number[];
  match?:string; review?:number; paused?:boolean; joinUntil?:number;
  teams?: boolean; report?: Report; reportId?: string; explanation?: string;
  pin: string; title: string; host: boolean; me: string; phase: Phase; locked: boolean;
  now: number; start: number; end: number; turn: number; count: number; seconds: number; bonus: boolean;
  players: Score[]; queue: { avatar?:number; id: string; name: string }[];
  question?: Question & import("../quiz-studio/choices").Format; answer?: number; correct?: number; reading?: string;
};
export const errors = {
  unavailable: "Chưa kết nối được phòng. Đang thử lại…",
  invalid: "Kiểm tra PIN và tên hiển thị. Chỉ dùng chữ, số, khoảng trắng, dấu chấm, gạch ngang hoặc gạch dưới.",
  signin: "Hãy đăng nhập để tạo phòng.",
  limit: "Bạn đang có ba phòng. Hãy đóng một phòng trước khi tạo thêm.",
  expired: "Không tìm thấy phòng hoặc PIN đã hết hạn.",
  closed: "Phòng đã đóng.",
  locked: "Phòng đã khóa hoặc đã bắt đầu.",
  duplicate: "Tên này đã được dùng trong phòng.",
  full: "Phòng đã đủ 30 người.",
  removed: "Bạn đã rời phòng hoặc đã được mời ra.",
  denied: "Bạn không thể thực hiện thao tác này.",
  alone: "Duyệt ít nhất một người chơi trước khi bắt đầu.",
  changed: "Phòng vừa thay đổi. Hãy kiểm tra lại.",
  needJoin: "Nhập tên để tham gia phòng.",
} as const;
export type Failure = keyof typeof errors;
export type Reply = { view: View } | { error: Failure };
