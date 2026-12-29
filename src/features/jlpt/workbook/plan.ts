export const editions = [2012, 2018] as const;
export const subjects = { V: "Từ vựng", G: "Ngữ pháp", R: "Đọc hiểu", L: "Nghe hiểu" };
export type Edition = typeof editions[number];
export type Subject = keyof typeof subjects;
export const sections = Object.keys(subjects) as Subject[];

export type Item = {
  number: number;
  group: number;
  pages: number[];
  choices: number;
  script: number[];
  track?: string;
  instructions?: number;
};

// Each entry lists only the PDF pages containing that question. A response
// can end on the same page that introduces the next listening group.
const transcripts: Record<Edition, number[][][]> = {
  2012: [
    [[1], [2], [2], [2, 3], [3], [3, 4]],
    [[4, 5], [5], [5, 6], [6], [6], [6, 7]],
    [[7, 8], [8], [8, 9]],
    [[9], [9, 10], [10], [10]],
    [[10], [11], [11], [11], [11], [11], [12], [12]],
  ],
  2018: [
    [[1], [2], [2], [3], [3], [3, 4]],
    [[5], [5], [6], [6], [7], [7, 8]],
    [[9], [9], [10]],
    [[10], [11], [11], [11]],
    [[12], [12], [12], [12], [12], [13], [13], [13], [13]],
  ],
};

function listening(year: Edition, group: number, n: number) {
  const pair = Math.floor((n - 1) / 2);
  const second = year === 2018;
  const pages = second
    ? [4 + Math.floor(n / 2), 9 + pair, 12, 14 + pair, 16]
    : [4 + pair, 8 + pair, 11, 13 + pair, 15];
  return {
    number: n, group, choices: group >= 4 ? 3 : 4,
    pages: [pages[group - 1]], script: transcripts[year][group - 1][n - 1],
    instructions: (second ? [3, 8, undefined, 13] : [3, 7, undefined, 12])[group - 1],
    track: "L" + group + "-" + n + ".mp3",
  };
}

// Page numbers in the PDF, including covers. Reading continues the grammar
// numbering. Listening restarts at one for each group, excluding examples.
export function plan(year: Edition, subject: Subject): Item[] {
  const second = year === 2018;
  if (subject === "L") {
    return [6, 6, 3, 4, second ? 9 : 8].flatMap((count, index) =>
      Array.from({ length: count }, (_, i) => listening(year, index + 1, i + 1)));
  }
  const items: Item[] = [];
  function add(count: number, group: number, ...pages: number[]) {
    for (let i = 0; i < count; i++) {
      items.push({ number: items.length + (subject === "R" ? 24 : 1), group, choices: 4, pages, script: [] });
    }
  }
  if (subject === "V") {
    [8, 6, second ? 11 : 9, 5, 5].forEach((count, i) => add(count, i + 1, i + 3));
  } else if (subject === "G") {
    add(7, 1, 3);
    add(second ? 5 : 6, 1, 4);
    if (second) add(1, 1, 5);
    add(3, 2, second ? 6 : 5);
    add(2, 2, second ? 7 : 6);
    add(5, 3, 8, 9);
  } else {
    for (let page = 1; page <= 4; page++) add(1, 4, page);
    add(3, 5, 5, 6);
    add(3, 5, ...(second ? [7] : [7, 8]));
    add(4, 6, 9, 10);
    add(2, 7, 11, 12);
  }
  return items;
}

export function restoreDraft(raw: string | null, items: Pick<Item, "choices">[]) {
  try {
    const draft = JSON.parse(raw ?? "null");
    if (Array.isArray(draft?.marks) && draft.marks.length === items.length &&
      items.every((item, i) => Number.isInteger(draft.marks[i]) && draft.marks[i] >= 0 && draft.marks[i] <= item.choices) &&
      Number.isInteger(draft.at) && draft.at >= 0 && draft.at < items.length) {
      return { at: Number(draft.at), marks: draft.marks as number[] };
    }
  } catch { /* Discard invalid saved data. */ }
  return { at: 0, marks: items.map(() => 0) };
}
