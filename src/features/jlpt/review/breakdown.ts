import type { Item } from "../exam/model";
import type { Subject } from "../workbook/plan";

export const kinds: Record<string,string> = {
  "読み方": "Đọc kanji", "漢字表記": "Viết kanji", "文脈規定": "Từ trong ngữ cảnh",
  "言い換え類義": "Từ gần nghĩa", "用法": "Cách dùng từ",
  "文法形式の判断": "Chọn mẫu ngữ pháp", "文の組み立て": "Sắp xếp câu", "文章の文法": "Ngữ pháp đoạn văn",
  "内容理解(短文)": "Đọc đoạn ngắn", "内容理解(中文)": "Đọc đoạn vừa", "内容理解(長文)": "Đọc đoạn dài",
  "情報検索": "Tìm thông tin", "課題理解": "Nghe nhiệm vụ", "ポイント理解": "Nghe chi tiết",
  "概要理解": "Nghe ý chính", "発話表現": "Chọn cách nói", "即時応答": "Phản hồi nhanh",
};

export type Breakdown = {
  subject: Subject; kind: string; total: number; right: number; wrong: number; blank: number;
  errors: Item[]; rows: Item[];
};

export function breakdown(items: Item[], marks: number[], key: number[]) {
  const groups = new Map<string,Breakdown>();
  for (const item of items) {
    const { subject, kind, index } = item;
    const name = subject + "/" + kind;
    const group: Breakdown = groups.get(name) ?? {subject,kind,total:0,right:0,wrong:0,blank:0,errors:[],rows:[]};
    group.rows.push(item);
    group.total++;
    if (marks[index] === key[index]) group.right++;
    else {
      if (marks[index]) group.wrong++;
      else group.blank++;
      group.errors.push(item);
    }
    groups.set(name, group);
  }
  // A skipped question is not evidence of a wrong choice. Prioritise mistakes
  // among answered questions, then the number of misses and skipped items.
  const rate = (g: Breakdown) => g.wrong / Math.max(1,g.total-g.blank);
  return [...groups.values()].sort((a,b) => rate(b)-rate(a) || b.wrong-a.wrong || b.blank-a.blank);
}
