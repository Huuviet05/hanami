import { z } from "zod";
import { parseJson } from "../parse-json";

const label = z.string().trim().min(1).max(120);
const shortLabel = z.string().trim().min(1).max(60);
const index = z.int().positive().max(999999);

export const placement = z.strictObject({
  series: label,
  edition: shortLabel,
  unit: index.max(9999),
  title: label,
  lesson: index.max(9999).nullable(),
  position: index,
  source_range: z.string().trim().min(1).max(60).nullable().optional(),
});
export type Placement = z.infer<typeof placement>;

export const placementRecordSchema = z.object({
  id: z.string().optional(),
  collection_name: z.string(),
  edition: z.string(),
  level: z.string(),
  unit_number: z.number().int(),
  group_name: z.string(),
  lesson_number: z.number().int().nullable(),
  source_order: z.number().int(),
  source_range: z.string().nullable().optional(),
  status: z.string().optional(),
  import_batch_id: z.string().nullable().optional(),
});
export type PlacementRecord = z.infer<typeof placementRecordSchema>;

export function slot(p: Placement) {
  return JSON.stringify([p.series, p.edition, p.unit, p.title, p.lesson ?? 0, p.position]);
}

export const placements = z.array(placement).min(1).max(64).refine(
  (list) => new Set(list.map(slot)).size === list.length,
  "Trùng vị trí của từ trong cùng bộ.",
);

export function parsePlacements(cell: string) {
  const parsed = parseJson(cell);
  return "data" in parsed ? parsed.data : null;
}

export function formatPlacementLabel(p: Pick<PlacementRecord, "collection_name" | "unit_number" | "group_name" | "lesson_number" | "source_order" | "source_range">): string {
  const unit = `Unit ${String(p.unit_number).padStart(2, "0")}`;
  const lesson = p.lesson_number !== null ? ` · Bài ${p.lesson_number}` : p.source_range ? ` (${p.source_range})` : "";
  return `${p.collection_name} · ${unit} · ${p.group_name}${lesson} · #${p.source_order}`;
}

export function formatShortPlacement(p: Pick<PlacementRecord, "unit_number" | "group_name" | "lesson_number" | "source_order">): string {
  const unit = `Unit ${String(p.unit_number).padStart(2, "0")}`;
  const lesson = p.lesson_number !== null ? ` · Bài ${p.lesson_number}` : "";
  return `${unit} · ${p.group_name}${lesson} · #${p.source_order}`;
}

const FLAT_KEYS = [
  "collection_name",
  "edition",
  "unit_number",
  "group_name",
  "lesson_number",
  "source_order",
  "source_range",
] as const;

export function hasFlatPlacementFields(m: Record<string, string>): boolean {
  return FLAT_KEYS.some((k) => Boolean((m[k] ?? "").trim()));
}

/**
 * Chuyển các cột phẳng (Excel/CSV/TSV) thành mảng placements tương thích ngược.
 * Trả `undefined` nếu không điền cột nào; trả `null` nếu điền thiếu hoặc sai kiểu số nguyên dương.
 */
export function buildPlacementFromFlatColumns(m: Record<string, string>): Placement[] | null | undefined {
  if (!hasFlatPlacementFields(m)) return undefined;
  const series = (m.collection_name ?? "").trim();
  const edition = (m.edition ?? "").trim() || "1";
  const group = (m.group_name ?? "").trim();
  const unitRaw = (m.unit_number ?? "").trim();
  const lessonRaw = (m.lesson_number ?? "").trim();
  const orderRaw = (m.source_order ?? "").trim();
  const range = (m.source_range ?? "").trim();

  if (!series || !group || !/^\d+$/.test(unitRaw) || !/^\d+$/.test(orderRaw)) return null;
  if (lessonRaw && !/^\d+$/.test(lessonRaw)) return null;

  const candidate = {
    series,
    edition,
    unit: Number(unitRaw),
    title: group,
    lesson: lessonRaw ? Number(lessonRaw) : null,
    position: Number(orderRaw),
    ...(range ? { source_range: range } : {}),
  };
  const checked = placement.safeParse(candidate);
  return checked.success ? [checked.data] : null;
}

export function normalizePlacementList(raw: unknown): PlacementRecord[] {
  if (!Array.isArray(raw)) return [];
  const out: PlacementRecord[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const obj = entry as Record<string, unknown>;
    if (typeof obj.collection_name === "string" && typeof obj.unit_number === "number") {
      const p = placementRecordSchema.safeParse(obj);
      if (p.success) out.push(p.data);
      continue;
    }
    if (typeof obj.series === "string" && typeof obj.unit === "number") {
      out.push({
        collection_name: obj.series,
        edition: String(obj.edition ?? "1"),
        level: String(obj.level ?? ""),
        unit_number: obj.unit,
        group_name: String(obj.title ?? ""),
        lesson_number: typeof obj.lesson === "number" ? obj.lesson : null,
        source_order: Number(obj.position ?? 0),
        source_range: typeof obj.source_range === "string" ? obj.source_range : null,
      });
    }
  }
  return out;
}
