import { z } from "zod";

export const bankVersion = 1;
export const formId = z.enum(["kanji","meaning","context","expression","particle","pattern","short","notice","detail","action"]);
export type FormId = z.infer<typeof formId>;

export const forms = {
  kanji: { skill: "vocab", vi: "Đọc kanji", ja: "漢字読み" },
  meaning: { skill: "vocab", vi: "Nghĩa của từ", ja: "語の意味" },
  context: { skill: "vocab", vi: "Từ trong ngữ cảnh", ja: "文脈理解" },
  expression: { skill: "vocab", vi: "Cách diễn đạt", ja: "表現" },
  particle: { skill: "grammar", vi: "Điền trợ từ", ja: "助詞" },
  pattern: { skill: "grammar", vi: "Chọn mẫu câu", ja: "文法形式の判断" },
  short: { skill: "reading", vi: "Đọc đoạn ngắn", ja: "短文理解" },
  notice: { skill: "reading", vi: "Đọc thông báo", ja: "お知らせの読解" },
  detail: { skill: "listening", vi: "Nghe chi tiết", ja: "ポイント理解" },
  action: { skill: "listening", vi: "Nghe yêu cầu và hành động", ja: "課題理解" },
} as const;

export function matchesSkill(filter: { form?: FormId; jlpt_group?: string }) {
  return !filter.form || forms[filter.form].skill === filter.jlpt_group;
}
