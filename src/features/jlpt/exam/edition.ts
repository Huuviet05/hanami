import type { Session } from "../session/cache";
import type { Subject } from "../workbook/plan";
import type { Entry } from "../workbook/slice";

// These are full replacement sections for exams only. Practice drafts keep their v1 indices.
export const supplements: Partial<Record<Session, Subject>> = {
  "2025-12": "V", "2024-07": "L", "2023-12": "L", "2023-07": "L", "2020-12": "L",
  "2017-12": "L", "2016-12": "G", "2015-12": "G", "2014-12": "G", "2014-07": "G",
  "2013-12": "G", "2013-07": "G", "2012-12": "G", "2011-12": "L",
};
export const extraDirectory: Entry = [9725773,6582,"dca7750d13479b2dc93a7e70d481ac9698c1815d3016e84f9cc51d8078abc91f"];
export const extraSize = 9732355;

export function shape(period: Session) {
  return {
    V: period === "2022-07" ? 34 : 35,
    G: period >= "2020-12" ? 22 : 23,
    R: 16,
    L: period.startsWith("2011-") ? 27 : 28,
  };
}
