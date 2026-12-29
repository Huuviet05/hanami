import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { directory } from "../../src/features/jlpt/session/catalog";

type RecordDraft = { period: string; subject: string; revision: number; marks: number[]; at: number };

export function n3Store(path: string) {
  const file = readFileSync(path);
  const objects = new Map<string, Buffer>();
  const add = ([start, length, hash]: [number, number, string]) => {
    const data = file.subarray(start, start + length);
    if (createHash("sha256").update(data).digest("hex") !== hash) throw Error("Wrong N3 file");
    objects.set(hash + ".bin", data);
    return data;
  };
  const index: Record<string, [number, number, string]> = JSON.parse(add(directory).toString());
  Object.values(index).forEach(add);
  const drafts = new Map<string, RecordDraft>();
  const last = new Map<string, RecordDraft>();
  const proof = createHash("sha256").update("n3-read-v1")
    .update(createHash("sha256").update("b".repeat(64)).digest()).digest("hex");
  return {
    object(name: string, token: unknown) {
      if (token === proof) return objects.get(name);
    },
    progress(actor: string, p: RecordDraft) {
      if (!p.period) return { available: true, ...last.get(actor) };
      const key = [actor, p.period, p.subject].join(":");
      const stored = drafts.get(key);
      if (!p.marks) return stored ?? { revision: 0 };
      if ((stored?.revision ?? 0) !== p.revision) return { error: "conflict" };
      const next = { ...p, revision: p.revision + 1 };
      drafts.set(key, next);
      last.set(actor, next);
      return next;
    },
  };
}
