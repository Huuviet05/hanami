import { shape } from "./edition";
import type { Item, Run, Sheet } from "./model";

// The archive numbers reading separately. In the combined test booklet it follows
// the three grammar groups. Keep the source group and absolute index for grading.
export function bookletGroup(item: Pick<Item,"subject"|"group">) {
  return item.subject === "R" ? item.group + 3 : item.group;
}

export function bookletItem(item: Item, period: Run["period"]) {
  if (item.subject !== "R") return item;
  return { ...item, group: bookletGroup(item), number: item.index - shape(period).V + 1 };
}

export function sheetGroups(items: Item[]) {
  const groups: { group: number; subject: Item["subject"]; rows: { item: Item; offset: number }[] }[] = [];
  items.forEach((item, offset) => {
    const group = bookletGroup(item);
    const last = groups.at(-1);
    if (last && last.group === group && last.subject === item.subject) last.rows.push({ item, offset });
    else groups.push({ group, subject: item.subject, rows: [{ item, offset }] });
  });
  return groups;
}

export function toggleMark(sheet: Sheet, offset: number, value: number) {
  return sheet.marks.map((m,i) => i !== offset ? m : m === value ? 0 : value);
}
