import { z } from "zod";
import { jlptGroup, jlptLevel, type JlptGroup, type JlptLevel } from "../quiz/model";
import { bankVersion, formId, forms, type FormId } from "./forms";

const facet = z.object({
  level: jlptLevel,
  skill: jlptGroup,
  topic: z.string(),
  form: formId,
  size: z.int().min(1).max(20),
  units: z.int().positive(),
}).refine((f) => forms[f.form].skill === f.skill);

export const inventory = z.object({
  bank_version: z.literal(bankVersion),
  facets: z.array(facet),
  issues: z.array(z.object({
    level: jlptLevel, skill: jlptGroup, form: formId.nullable(), issue: z.string(), total: z.int(),
  })).optional(),
  reported: z.array(z.object({ level: jlptLevel, skill: jlptGroup, total: z.int() })).optional(),
  drafts: z.array(z.object({ level: z.string().nullable(), total: z.int() })).optional(),
});
export type Inventory = z.infer<typeof inventory>;
type Facet = z.infer<typeof facet>;
export type Selection = {
  level: JlptLevel;
  skill: JlptGroup | "";
  form: FormId | "";
  topic: string;
  count: number;
};

export function catalogEntry(level: JlptLevel, form: FormId) {
  const { skill } = forms[form];
  return {
    code: level + "." + form + ".v" + bankVersion, level, skill, form, year: 2026,
    section: skill === "reading" || skill === "listening" ? skill : "knowledge",
    answer: "single_choice", order: "question_id",
    passage: skill === "reading", replay: skill === "listening" ? "manual" : null,
    reference: "docs/JLPT_BANK.md",
  } as const;
}

export function total(rows: Facet[]) {
  return rows.reduce((n, r) => n + r.units * r.size, 0);
}

// Each bit indicates an attainable length. Never split a passage or reuse a unit.
export function capacity(rows: Facet[], wanted: number) {
  const mask = (1 << (wanted + 1)) - 1;
  let bits = 1;
  for (const { size, units } of rows) {
    if (size > wanted) continue;
    for (let i = 0; i < Math.min(units, Math.floor(wanted / size)); i++) {
      bits |= (bits << size) & mask;
    }
    if (bits & (1 << wanted)) break;
  }
  return 31 - Math.clz32(bits);
}

export function options(rows: Facet[], s: Selection) {
  const level = rows.filter((r) => r.level === s.level);
  const skill = level.filter((r) => !s.skill || s.skill === r.skill);
  const form = skill.filter((r) => !s.form || s.form === r.form);
  const active = form.filter((r) => !s.topic || s.topic === r.topic);
  return {
    level, skill, form, available: total(active), fit: capacity(active, s.count),
    topics: Array.from(new Set(form.map((r) => r.topic))),
  };
}

export function selection(rows: Facet[], target: string, query: Record<string, unknown>): Selection {
  const level = jlptLevel.catch(jlptLevel.catch("N5").parse(target)).parse(query.level);
  const skill = jlptGroup.safeParse(query.jlpt_group).data ?? "";
  const form = formId.safeParse(query.form).data;
  const s: Selection = {
    level, skill, form: form && forms[form].skill === skill ? form : "",
    count: z.coerce.number().int().min(1).max(20).catch(5).parse(query.count), topic: "",
  };
  if (typeof query.topic === "string" && options(rows, s).topics.includes(query.topic)) s.topic = query.topic;
  return s;
}

export function retryBank(config: Record<string, unknown>) {
  const query = new URLSearchParams({ view: "practice" });
  for (const key of ["level", "jlpt_group", "form", "topic"] as const) {
    if (typeof config[key] === "string") query.set(key, config[key]);
  }
  if (typeof config.actual === "number") query.set("count", String(config.actual));
  return "/jlpt?" + query;
}
