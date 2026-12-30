import type { Session } from "../session/cache";
import type { Subject } from "../workbook/plan";
import type { Edition } from "../session/errata";

export type Mistake = {
  id: string; idx: number; period: Session; edition: Edition; subject: Subject; num: number;
  misses: number; last_seen: string; streak: number; revision: number; blank: boolean;
};
export type NotebookData = { items: Mistake[]; active: Session | null };
export type Filters = { period: string; subject: string; type: string; progress: string };
export const rowKey = (r: Mistake) => r.id + "/" + r.idx;
export function filterErrors(items: Mistake[], query: Filters) {
  return items.filter(r =>
    (!query.period || r.period === query.period) &&
    (!query.subject || r.subject === query.subject) &&
    (!query.type || r.blank === (query.type === "blank")) &&
    (!query.progress || (r.streak >= 2) === (query.progress === "resolved")));
}
