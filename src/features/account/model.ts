import { z } from "zod";

export const levels = ["beginner", "N5", "N4", "N3", "N2", "N1"] as const;
export const label = (level: string) => (level === "beginner" ? "Mới học" : level);
export const roles = {
  learner: "Người học",
  teacher: "Giáo viên",
  editor: "Biên tập viên",
  admin: "Quản trị viên",
};
export type Role = keyof typeof roles;
export const editorial = (role: Role) => role === "editor" || role === "admin";
export const defaultGoal = { target_level: "N5", daily_minutes: 15, timezone: "Asia/Ho_Chi_Minh" } as const;
export const timezones = Array.from(
  new Set([defaultGoal.timezone, "Asia/Tokyo", "UTC", ...Intl.supportedValuesOf("timeZone")]),
);
export const goalSchema = z.object({
  target_level: z.enum(levels),
  daily_minutes: z.coerce.number().int().min(1).max(240),
  timezone: z.string().refine((value) => timezones.includes(value)),
});
