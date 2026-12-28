import type { Deck, Overview, Library } from "./model";
import { isMimikara, levels, unitLabel, type Unit } from "../word-sets/course";
import { sectionsFor } from "../word-sets/sections";

export type Counts = { fresh: number; learning: number; due: number };
export function branchIds(decks: Deck[], root: string) {
  const ids = new Set([root]);
  for (const id of ids) for (const d of decks) if (d.parent_id === id) ids.add(d.id);
  return ids;
}
export function deckPath(decks: Deck[], id: string, inboxName = "Chưa phân bộ") {
  const names: string[] = [];
  const seen = new Set<string>();
  let current = decks.find((d) => d.id === id);
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    if (!current.is_inbox || current.id === id) names.unshift(current.is_inbox ? inboxName : current.name);
    const parent = current.parent_id;
    current = parent ? decks.find((d) => d.id === parent) : undefined;
  }
  return names.join(" / ");
}
export function personalTree(decks: Overview["decks"]) {
  const rows = new Map(decks.map((d) => [d.id, { ...d, children: [] as string[] }]));
  const roots: string[] = [];
  for (const d of rows.values()) {
    const parent = d.parent_id && rows.get(d.parent_id);
    if (d.is_inbox) continue;
    if (parent && !parent.is_inbox && !d.archived) parent.children.push(d.id);
    else if (!d.archived) roots.push(d.id);
  }
  // Each row contributes its direct cards once, even with several levels of parents.
  const order = roots.slice();
  for (const id of order) order.push(...rows.get(id)!.children);
  for (const id of order.reverse()) {
    const d = rows.get(id)!;
    if (!d.parent_id) continue;
    const parent = rows.get(d.parent_id);
    if (parent && !parent.is_inbox) {
      parent.fresh += d.fresh;
      parent.due += d.due;
      parent.learning += d.learning;
    }
  }
  return { rows, roots };
}
// The trash page never receives the full library or the backs of cards.
export function trashRows({ decks, notes }: Library, inboxName = "Chưa phân bộ") {
  const locations = new Map(
    decks.map((d) => [
      d.id,
      {
        path: deckPath(decks, d.id, inboxName),
        archived: d.archived,
      },
    ]),
  );
  return notes.flatMap((n) => {
    const location = locations.get(n.deck);
    if (!location) return [];
    return n.cards.flatMap((c) =>
      c.id && c.trashed
        ? [
            {
              id: c.id,
              direction: c.direction,
              kind: n.kind,
              surface: n.surface,
              suspended: !!c.suspended,
              ...location,
            },
          ]
        : [],
    );
  });
}
export type TrashRow = ReturnType<typeof trashRows>[number];

export function curriculum(units: Unit[]) {
  return levels
    .filter((level) => units.some((u) => u.level === level))
    .map((level) => {
      const group = units.filter((u) => u.level === level);
      const branches = group.map((u) => ({
        id: level + "-" + u.unit,
        name: unitLabel(u) + " · " + u.title_vi,
        from: u.stt_from,
        to: u.stt_to,
        unit: u.unit,
        level,
        children: isMimikara(level)
          ? sectionsFor(u).map((s) => ({
              id: level + "-" + u.unit + "-" + s.part,
              name: s.label,
              from: s.from,
              to: s.to,
              level,
              unit: u.unit,
              part: s.part,
            }))
          : [],
      }));
      return {
        id: level,
        name: level,
        hint: group[0].book,
        level,
        from: group[0].stt_from,
        to: group.at(-1)!.stt_to,
        children: branches,
      };
    });
}
export type CourseBranch = {
  id: string;
  name: string;
  hint?: string;
  level: Unit["level"];
  unit?: number;
  part?: number;
  from: number;
  to: number;
  children?: CourseBranch[];
};
export function branchLink(b: CourseBranch) {
  return "/on-the?cap=" + b.level + (b.unit ? "&bai=" + b.unit : "") + (b.part ? "&phan=" + b.part : "");
}
