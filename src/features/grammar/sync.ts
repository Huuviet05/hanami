import { z } from "zod";
import { GRAMMAR_ID_REGEX, type GrammarProgressItem, type GrammarProgressMap } from "./model";

export const grammarStatusSchema = z.enum(["unseen", "learning", "mastered"]);

export const grammarItemStateSchema = z.object({
  status: grammarStatusSchema,
  favorite: z.boolean(),
  updated_at: z.string().min(1).max(64),
});

export const grammarSyncCommandSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("read"),
    owner: z.uuid(),
    since: z.number().int().min(0),
  }),
  z.object({
    action: z.literal("position"),
    owner: z.uuid(),
    since: z.number().int().min(0),
    last: z.string().regex(GRAMMAR_ID_REGEX).nullable(),
  }),
  z.object({
    action: z.literal("update"),
    field: z.enum(["favorite", "status"]).optional(),
    owner: z.uuid(),
    since: z.number().int().min(0),
    id: z.string().regex(GRAMMAR_ID_REGEX),
    status: grammarStatusSchema,
    favorite: z.boolean(),
    last: z.string().regex(GRAMMAR_ID_REGEX).nullable().optional(),
  }),
  z.object({
    action: z.literal("import"),
    owner: z.uuid(),
    since: z.number().int().min(0),
    items: z.record(z.string().regex(GRAMMAR_ID_REGEX), grammarItemStateSchema),
    last: z.string().regex(GRAMMAR_ID_REGEX).nullable(),
  }),
]);

export type GrammarSyncCommand = z.infer<typeof grammarSyncCommandSchema>;

export const grammarSyncChangeSchema = z.object({
  id: z.string().regex(GRAMMAR_ID_REGEX),
  revision: z.number().int().min(1),
  status: grammarStatusSchema,
  favorite: z.boolean(),
  updated_at: z.string(),
});

export const grammarSyncResultSchema = z.object({
  version: z.number().int().min(0),
  last: z.string().regex(GRAMMAR_ID_REGEX).nullable(),
  status: z.enum(["ok", "conflict"]),
  changes: z.array(grammarSyncChangeSchema),
});

export type GrammarSyncResult = z.infer<typeof grammarSyncResultSchema>;

export type GrammarSnapshot = {
  version: number;
  last: string | null;
  progress: GrammarProgressMap;
};

export function emptyGrammarSnapshot(): GrammarSnapshot {
  return { version: 0, last: null, progress: {} };
}

export function mergeGrammarChanges(current: GrammarSnapshot, result: GrammarSyncResult): GrammarSnapshot {
  if (result.version < current.version) return current;
  const next: GrammarProgressMap = { ...current.progress };
  for (const ch of result.changes) {
    if (ch.status === "unseen" && !ch.favorite) {
      delete next[ch.id];
    } else {
      next[ch.id] = {
        status: ch.status,
        favorite: ch.favorite,
        updated_at: ch.updated_at,
      };
    }
  }
  return {
    version: result.version,
    last: result.last,
    progress: next,
  };
}

const statusRank: Record<GrammarProgressItem["status"], number> = {
  unseen: 0,
  learning: 1,
  mastered: 2,
};

/** Hợp nhất an toàn giữa dữ liệu khách và dữ liệu mây: không làm mất trạng thái cao hơn hoặc dấu yêu thích. */
export function mergeGrammarItem(
  existing: GrammarProgressItem | undefined,
  incoming: GrammarProgressItem,
): GrammarProgressItem {
  if (!existing) return incoming;
  const status = statusRank[incoming.status] >= statusRank[existing.status] ? incoming.status : existing.status;
  const favorite = existing.favorite || incoming.favorite;
  const updated_at =
    Date.parse(incoming.updated_at) > Date.parse(existing.updated_at) ? incoming.updated_at : existing.updated_at;
  return { status, favorite, updated_at };
}
