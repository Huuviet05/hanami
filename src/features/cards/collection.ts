import type { Note } from "./model";
import { normalizeJa, stripVietnameseDiacritics } from "../content/shared/text";

export const initialFilters = { q: "", state: "", date: "", tag: "" };
export function matching(notes: Note[], filters: typeof initialFilters, tz: string) {
  const q = normalizeJa(filters.q);
  const day = new Intl.DateTimeFormat("sv-SE", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" });
  return notes.filter((n) => {
    if (filters.tag && !n.tags?.includes(filters.tag)) return false;
    if (q && !normalizeJa(n.surface + " " + n.reading).includes(q) &&
      !stripVietnameseDiacritics(n.gloss + " " + (n.tags ?? []).join(" ")).includes(stripVietnameseDiacritics(q))) return false;
    return n.cards.some((c) => {
      if (filters.date && (c.state === "new" || day.format(Date.parse(c.due_at)) !== filters.date)) return false;
      return !filters.state || (filters.state === "suspended" ? c.suspended :
        filters.state === "buried" ? c.buried : c.state === filters.state && !c.suspended);
    });
  });
}
export function totalCards(notes: Note[]) {
  return notes.reduce((sum, n) => sum + n.cards.length, 0);
}
