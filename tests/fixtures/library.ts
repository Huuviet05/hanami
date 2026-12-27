import { randomUUID } from "node:crypto";
import type { Source } from "../../src/features/private-library/model";

// Simulate imports and navigation. Actual access rules run in the SQL suite.
export function libraryFixture() {
  const sources = new Map<string, Source>();
  const fingerprints = new Map<string, string>();
  return (
    cmd: Partial<Source> & { action: string; duration: number; position: number; job: string; fingerprint: string },
  ) => {
    let source = cmd.id ? sources.get(cmd.id) : undefined;
    if (cmd.action === "list") return Array.from(sources.values());
    if (cmd.action === "begin") {
      const duplicate = Array.from(sources.values()).find((s) => fingerprints.get(s.id) === cmd.fingerprint);
      if (duplicate) return { id: duplicate.id, state: duplicate.state };
      source = {
        ...cmd,
        id: randomUUID(),
        state: "queued",
        version: 1,
        duration_ms: cmd.duration,
        failure: null,
        bookmark: null,
        position_ms: 0,
        updated_at: new Date().toISOString(),
      } as Source;
      sources.set(source.id, source);
      fingerprints.set(source.id, cmd.fingerprint);
      return { id: source.id, state: source.state };
    }
    if (!source || cmd.id !== source.id) return null;
    switch (cmd.action) {
      case "upload":
        return { bytes: source.bytes, kind: source.kind, fingerprint: fingerprints.get(source.id) };
      case "finish":
        source.state = "done";
        return { ok: true };
      case "get":
        return source;
      case "position":
        source.position_ms = cmd.position;
        if (cmd.bookmark !== undefined) source.bookmark = cmd.bookmark;
        return { ok: true };
      case "edit":
        if (cmd.version !== source.version) return { error: "conflict" };
        source.cues = cmd.cues!;
        return { version: ++source.version };
      case "export":
        return { id: cmd.job, cues: source.cues };
      case "delete":
        return { bytes: 0 };
      case "removed":
        sources.delete(source.id);
        return { ok: true };
      default:
        return null;
    }
  };
}
