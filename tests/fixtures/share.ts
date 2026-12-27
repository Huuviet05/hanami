import { randomUUID } from "node:crypto";
import type { libraryFixture } from "./library";
import type { Source } from "../../src/features/private-library/model";
import type { Catalog } from "../../src/features/private-library/catalog";
import { canShare, placement, trail } from "../../src/features/private-library/catalog";

export function mockCatalog(library: ReturnType<typeof libraryFixture>) {
  const data: Catalog = { folders: [], items: [], links: [] };
  const keys = new Map<string, string>();
  const all = () => library({ action: "list", position: 0, duration: 0, job: "", fingerprint: "" }) as Source[];
  return {
    owner(cmd: Record<string, string>) {
      const folder = data.folders.find((f) => f.id === cmd.id);
      const source = all().find((s) => s.id === cmd.id);
      switch (cmd.action) {
        case "catalog":
          return data;
        case "create": {
          const f = { id: randomUUID(), title: cmd.title, parent_id: cmd.parent ?? null };
          data.folders.push(f);
          return { id: f.id };
        }
        case "move":
        case "permission": {
          if (folder) {
            folder.parent_id = cmd.parent;
            break;
          }
          const item = data.items.find((i) => i.media_id === cmd.id) ?? {
            media_id: cmd.id,
            folder_id: null,
            permission: null,
          };
          if (cmd.action === "move") item.folder_id = cmd.parent;
          else item.permission = cmd.permission as Source["rights"];
          if (!data.items.includes(item)) data.items.push(item);
          break;
        }
        case "rename":
          if (folder) folder.title = cmd.title;
          else if (source) source.title = cmd.title;
          break;
        case "remove":
          data.folders = data.folders.filter((f) => f.id !== cmd.id);
          break;
        case "share":
          keys.set(cmd.verifier, cmd.link);
          data.links.push({
            id: cmd.link,
            folder_id: folder?.id ?? null,
            media_id: source?.id ?? null,
            expires_at: cmd.expires,
          });
          return { id: cmd.link };
        case "revoke":
          data.links = data.links.filter((l) => l.id !== cmd.link);
          break;
      }
      return { ok: true };
    },
    read(cmd: Record<string, string>) {
      const link = data.links.find((l) => l.id === keys.get(cmd.verifier));
      if (!link) return null;
      const root = link.folder_id;
      const folders = data.folders.filter((f) => trail(data.folders, f.id).some((p) => p.id === root));
      const files = all().filter(
        (s) => canShare(data, s) && (s.id === link.media_id || folders.some((f) => f.id === placement(data, s.id))),
      );
      if (cmd.id || link.media_id) {
        const source = files.find((f) => f.id === (cmd.id ?? link.media_id));
        return source ? { source } : null;
      }
      return {
        root,
        folders,
        files: files.map((f) => ({ ...f, count: f.cues.length, folder_id: placement(data, f.id) })),
      };
    },
  };
}
