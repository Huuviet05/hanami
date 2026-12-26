import type { Entry } from "@/features/study/model";

export const stages = [
  { name: "Di chuyển và hành lý", ja: "移動", goal: "Tìm đường thay thế và mô tả đồ thất lạc.", lessons: [1, 4] },
  { name: "Sắp xếp công việc", ja: "仕事", goal: "Đổi ca, góp ý và chốt thời hạn.", lessons: [2, 7] },
  { name: "Dịch vụ thường ngày", ja: "暮らし", goal: "Hỏi về thời gian, chi phí và điều kiện.", lessons: [6, 8] },
  { name: "Kế hoạch ngoài trời", ja: "自然", goal: "Nghe dự báo, cân nhắc rủi ro và thay đổi kế hoạch.", lessons: [5, 9] },
  { name: "Học tập và trình bày", ja: "学び", goal: "Hiểu quy định và diễn đạt bằng lời của mình.", lessons: [3, 10] },
];

export const isCourse = (code?: string) => !!code && /^LES-N3-0(0[1-9]|10)$/.test(code);

export function courseFor(items: Entry[]) {
  const published = new Map(items.filter(x => x.level === "N3").map(x => [x.lesson_id, x]));
  const groups = stages.map(stage => ({
    ...stage,
    items: stage.lessons.flatMap(n => {
      const item = published.get("LES-N3-" + String(n).padStart(3, "0"));
      return item ? [item] : [];
    }),
  })).filter(g => g.items.length);
  const lessons = groups.flatMap(g => g.items);
  const next = lessons.find(l => l.active) ?? lessons.find(l => !l.completed);
  return { groups, lessons, next, done: lessons.filter(l => l.completed).length };
}
