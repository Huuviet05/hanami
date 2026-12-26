import { z } from "zod";
import { maxDuration, maxBytes, track } from "./captions";

const origin = z.object({
  title: z.string().trim().min(1).max(140),
  origin: z.string().trim().min(1).max(240),
  rights: z.enum(["own", "licensed", "personal"]),
  expires_at: z.iso.datetime({ offset: true }).nullable(),
  kind: z.enum(["mp3", "mp4", "text"]),
  bytes: z.int().min(0).max(maxBytes),
});
const itemId = { id: z.uuid() };
const source = { ...itemId, version: z.int().positive() };
export const summary = origin.extend({
  ...source,
  state: z.enum(["queued", "processing", "done", "failed", "cancelled", "deleting"]),
  failure: z.string().nullable(),
  updated_at: z.string(),
  expired: z.boolean().optional(),
  duration_ms: z.int().positive().max(maxDuration),
  position_ms: z.int().nonnegative(),
  bookmark: z.string().nullable(),
  count: z.int().optional(),
});
export const item = summary.extend({ cues: track });
export type Source = z.infer<typeof item>;
export type Summary = z.infer<typeof summary>;
export const command = z.discriminatedUnion("action", [
  origin
    .extend({
      action: z.literal("begin"),
      resume: z.uuid().optional(),
      duration: z.int().positive().max(maxDuration),
      confirmed: z.literal(true),
      fingerprint: z.string().regex(/^[0-9a-f]{64}$/),
      cues: track,
    })
    .strict(),
  z.strictObject({ action: z.literal("finish"), ...itemId, duration: z.int().positive().max(maxDuration) }),
  z.strictObject({ action: z.enum(["cancel", "delete"]), ...itemId }),
  z.strictObject({ action: z.literal("edit"), ...source, cues: track }),
  z.strictObject({
    action: z.literal("position"),
    ...source,
    position: z.int().min(0).max(maxDuration),
    bookmark: z.string().max(60).nullable().optional(),
  }),
  z.strictObject({ action: z.literal("card"), ...source, line: z.string().max(60) }),
  z.strictObject({ action: z.literal("export"), ...source, job: z.uuid() }),
]);
export type Command = z.infer<typeof command>;
export const pathFor = (id: string, index: number) => id + "_" + index + ".bin";
export const uploadInfo = origin.pick({ bytes: true, kind: true }).extend({ fingerprint: z.string() });
