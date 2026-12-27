import { z } from "zod";
import { summary, item, type Summary } from "./model";

const id = z.uuid(),
  location = { parent: id.nullable() },
  target = { kind: z.enum(["folder", "file"]), id };
const title = z.string().trim().min(1).max(100);
export const folder = z.object({ id, title, parent_id: id.nullable() });
export type Folder = z.infer<typeof folder>;
export const catalog = z.object({
  folders: z.array(folder),
  items: z.array(z.object({ media_id: id, folder_id: id.nullable(), permission: summary.shape.rights.nullable() })),
  links: z.array(
    z.object({
      id,
      folder_id: id.nullable(),
      media_id: id.nullable(),
      expires_at: z.string().nullable(),
      token: z.string().optional(),
    }),
  ),
});
export type Catalog = z.infer<typeof catalog>;
export type Target = { kind: "folder" | "file"; id: string; title: string };
export const operation = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("create"), title, ...location }),
  z.strictObject({ action: z.literal("move"), ...target, ...location }),
  z.strictObject({ action: z.literal("rename"), ...target, title }),
  z.strictObject({ action: z.literal("remove"), kind: z.literal("folder"), id }),
  z.strictObject({
    action: z.literal("share"),
    ...target,
    confirmed: z.literal(true),
    expires: z.iso.datetime().nullable(),
  }),
  z.strictObject({ action: z.literal("revoke"), ...target, link: id }),
  z.strictObject({
    action: z.literal("permission"),
    kind: z.literal("file"),
    id,
    permission: summary.shape.rights,
    evidence: z.string().trim().max(240),
    confirmed: z.literal(true),
  }),
]);
export type Operation = z.infer<typeof operation>;
export const guestSource = item.pick({
  id: true,
  title: true,
  version: true,
  kind: true,
  duration_ms: true,
  bytes: true,
  cues: true,
  origin: true,
});
export const listing = z.object({
  root: id,
  folders: z.array(folder),
  files: z.array(
    summary.pick({ id: true, title: true, duration_ms: true, count: true, kind: true }).extend({ folder_id: id }),
  ),
});
export type Listing = z.infer<typeof listing>;
export const tokenSchema = z.string().regex(/^[a-f0-9]{64}$/);
export const guestResult = z.union([z.object({ source: guestSource }), listing]);

export function trail(folders: Folder[], id: string | null) {
  const path: Folder[] = [];
  while (id && path.length < 12) {
    const f = folders.find((x) => x.id === id);
    if (!f) break;
    path.unshift(f);
    id = f.parent_id;
  }
  return path;
}
export function placement(data: Catalog, id: string) {
  return data.items.find((i) => i.media_id === id)?.folder_id ?? null;
}
export function rights(data: Catalog, file: Summary) {
  const override = data.items.find((i) => i.media_id === file.id)?.permission;
  return override ?? (file.rights === "own" ? "own" : "personal");
}
export function linkFor(data: Catalog, id: string | null) {
  return id
    ? data.links.find(
        (l) => (l.folder_id === id || l.media_id === id) && (!l.expires_at || Date.parse(l.expires_at) > Date.now()),
      )
    : undefined;
}
export function sharedParent(data: Catalog, id: string | null) {
  return trail(data.folders, id)
    .reverse()
    .find((f) => linkFor(data, f.id));
}
export function canShare(data: Catalog, file: Summary) {
  return file.state === "done" && !file.expired && rights(data, file) !== "personal";
}
