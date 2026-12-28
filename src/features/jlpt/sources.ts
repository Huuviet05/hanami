import { jlptLevel, type JlptLevel } from "../quiz/model";

// Session metadata only. The dates do not establish availability of the exam paper.
// Coverage and exceptions documented in docs/JLPT_BANK.md.
export const years = [
  2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018,
  2017, 2016, 2015, 2014, 2013, 2012, 2011, 2010,
] as const;
type Year = typeof years[number];
type Month = 7 | 12;
export type Period = { level: JlptLevel; year: Year; month: Month };

export function sessions(level: JlptLevel, year: Year): Month[] {
  if (year === 2020 || (year === 2010 && (level === "N4" || level === "N5"))) return [12];
  return [12, 7];
}

export function archiveQuery(target: string, params: Record<string, unknown>) {
  const level = jlptLevel.safeParse(params.level).data ?? jlptLevel.catch("N5").parse(target);
  const year = years.find((y) => String(y) === params.year) ?? years[0];
  const months = sessions(level, year);
  const month = months.find((m) => String(m) === params.month) ?? months[0];
  const view = params.view === "books" ? "books" : params.view === "practice" ||
    (!params.view && !params.year && !params.month && (params.form || params.jlpt_group || params.topic || params.count))
    ? "practice" : "history";
  return { level, year, month, view } as const;
}

export const periodKey = ({ level, year, month }: Period) => level + "-" + year + "-" + month;
export const archiveUrl = (p: Period) =>
  "/jlpt?level=" + p.level + "&year=" + p.year + "&month=" + p.month;

// Selected public landing pages only. No question data, access to tests or provenance implied.
const references = new Map([
  ["N3-2025-7", "https://onjlpt.com/n3/202507"],
  ["N3-2025-12", "https://onjlpt.com/n3/202512"],
  ["N4-2025-12", "https://onjlpt.com/n4/202512"],
  ["N1-2024-12", "https://onjlpt.com/n1/202412"],
]);

export function externalPractice(period: Period) {
  const url = references.get(periodKey(period));
  return url ? { kind: "session", url } as const :
    { kind: "level", url: "https://onjlpt.com/" + period.level.toLowerCase() } as const;
}

// Publisher catalogue numbers and ISBNs. These dates are publication years only.
const editions = {
  N1: [[8170, "9784893588173"], [9360, "9784893589361"]],
  N2: [[8180, "9784893588180"], [9370, "9784893589378"]],
  N3: [[8190, "9784893588197"], [9380, "9784893589385"]],
  N4: [[8200, "9784893588203"], [9390, "9784893589392"]],
  N5: [[8210, "9784893588210"], [9400, "9784893589408"]],
} as const;

export function books(level: JlptLevel) {
  return editions[level].map(([id, isbn], index) => ({
    volume: index + 1,
    published: index === 0 ? 2012 : 2018,
    isbn,
    url: "https://www.bonjinsha.com/item/" + id,
  }));
}

// Old grades are separate publications. Never reinterpret them as N1–N5.
export const historicalBooks = [
  { title: "2009 第2回 1・2級", isbn: "9784893587442", record: "000010915856" },
  { title: "2009 第2回 3・4級", isbn: "9784893587459", record: "000010915861" },
  { title: "2009 第1回 1・2級", isbn: "9784893587275", record: "000010635122" },
  { title: "2008 1・2級", isbn: "9784893587008", record: "000010122738" },
  { title: "2008 3・4級", isbn: "9784893587015", record: "000010122755" },
] as const;
