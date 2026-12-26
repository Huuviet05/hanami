import { courseLink, unitLabel, type Unit } from "./course";

export type Section = {
  level: Unit["level"];
  unit: number;
  part: number;
  from: number;
  to: number;
  label: string;
  summary: boolean;
};

// Số cuối của từng bài chính trên mục lục Mimikara N3. Phần tổng hợp
// có mốc riêng trong mucluc.json và không làm thay đổi số thứ tự.
const ends: Record<number, number[]> = {
  1: [17, 34, 52, 66, 71, 88, 106, 120],
  2: [136, 153, 163, 170, 182, 199, 210, 220],
  3: [270, 281, 291, 298],
  4: [326, 341, 356, 370, 383, 396, 410],
  5: [422, 438, 454, 460, 475, 493, 504, 510],
  6: [550],
  7: [561, 571, 580, 590],
  8: [601, 614, 626, 635],
  9: [651, 666, 675, 690, 705, 715],
  10: [724, 737, 750, 753, 766, 776, 791, 795],
  11: [835],
  12: [857, 867, 876, 880],
};

export function sectionsFor(u: Unit): Section[] {
  const { unit, level } = u;
  const main = level === "N3" ? ends[unit] : [u.stt_to];
  if (main?.at(-1) !== u.stt_from + u.main_count - 1)
    throw Error("Kiểm tra mốc chia bài " + unitLabel(u));
  const limits = u.matome_count ? [...main, u.stt_to] : main;
  return limits.map((to, i) => {
    const from = i ? limits[i - 1] + 1 : u.stt_from;
    const summary = i === main.length;
    if (from > to) throw Error("Sai thứ tự bài " + unitLabel(u));
    const label = level !== "N3" ? unitLabel(u) : summary ? "Tổng hợp"
      : main.length === 1 ? "Katakana " + (unit === 6 ? "A" : "B") : "Bài " + (i + 1);
    return { level, unit, part: i + 1, from, to, label, summary };
  });
}

export function sectionFor(u: Unit, part?: number, stt?: number) {
  const sections = sectionsFor(u);
  return sections.find(s => stt && stt >= s.from && stt <= s.to)
    ?? sections.find(s => s.part === part) ?? sections[0];
}

export function sectionLink(s: Section, stt?: number) {
  return courseLink(s) + (s.level === "N3" ? "&phan=" + s.part : "") + (stt ? "&tu=" + stt : "");
}

export function sectionLabel(s: Section) {
  return s.level === "N3" ? unitLabel(s) + " · " + s.label : s.label;
}
