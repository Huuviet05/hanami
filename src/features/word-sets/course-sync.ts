import { z } from "zod";
import { record, type Progress } from "./course-review";

const revision = z.int().nonnegative();
const id = z.string().regex(/^(?:minna-n[45]|mimi-n[123])-u\d{2}-\d{3}$/);
const position = z.string().regex(/^N[1-5]\/\d{1,2}\/\d{1,4}$/).nullable();
const common = { owner: z.uuid(), since: revision };
const edit = { ...common, event: z.uuid(), id, expected: revision, last: position };
export const syncCommand = z.discriminatedUnion("action", [
  z.strictObject({ ...common, action: z.literal("read") }),
  z.strictObject({ ...common, action: z.literal("position"), last: position }),
  z.strictObject({ ...common, action: z.literal("import"), last: position, cards: z.record(id, record) }),
  z.strictObject({ ...edit, action: z.literal("grade"), before: record.nullable(), rating: z.int().min(1).max(4) }),
  z.strictObject({ ...edit, action: z.literal("undo"), undoEvent: z.uuid() }),
]);
export type SyncCommand = z.infer<typeof syncCommand>;
export type CardChange = Extract<SyncCommand, { action: "grade" | "undo" }>;

export const syncResult = z.object({
  status: z.enum(["ok", "duplicate", "conflict"]), version: revision, last: position,
  changes: z.array(z.object({ id, revision, value: record.nullable() })),
});
export type Snapshot = { version: number; last: string | null; progress: Progress; versions: Record<string, number> };
export function emptySnapshot(): Snapshot {
  return { version: 0, last: null, progress: {}, versions: {} };
}
export function mergeChanges(current: Snapshot, delta: z.infer<typeof syncResult>): Snapshot {
  const reset = delta.version < current.version;
  const progress = reset ? {} : { ...current.progress };
  const versions = reset ? {} : { ...current.versions };
  for (const row of delta.changes) {
    versions[row.id] = row.revision;
    if (row.value) progress[row.id] = row.value;
    else delete progress[row.id];
  }
  return { progress, versions, version: delta.version, last: delta.last };
}
