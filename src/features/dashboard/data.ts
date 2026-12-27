import { stepLinks } from "@/features/lesson/model";
export const learner = {
  name: "Việt",
  fullName: "Nguyễn Hữu Việt",
  streak: 12,
  goal: 20,
  minutes: 12,
  level: "N5",
  completed: 18,
  lessons: 40,
};

export const featuredLesson = { minutes: 10, requiredSteps: 3 };

export const activity = [
  { label: "7 ngày qua", values: [20, 35, 15, 28, 40, 25, learner.minutes] },
  { label: "7 ngày trước", values: [10, 25, 0, 17, 20, 35, 30] },
];
export const suggestions = [
  { title: "Gọi nước ở quán", tag: "Từ vựng", time: 3, art: "drinks", href: stepLinks[1] },
  { title: "Gọi món lịch sự", tag: "Ngữ pháp", time: 5, art: "rice", href: stepLinks[2] },
  { title: "Hỏi đường đến ga", tag: "Hội thoại", time: 10, art: "train", href: null },
];

export function learningDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const field = (name: string) => Number(parts.find((p) => p.type === name)?.value);
  return new Date(field("year"), field("month") - 1, field("day"));
}

export function dateLabel(now: Date, locale = "vi") {
  if (locale !== "vi") return now.toLocaleDateString(locale, { dateStyle: "full" });
  const day = now.toLocaleDateString("vi-VN", { weekday: "long" });
  return day + ", " + now.getDate() + " tháng " + (now.getMonth() + 1) + " năm " + now.getFullYear();
}
