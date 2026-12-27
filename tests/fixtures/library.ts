import { randomUUID } from "node:crypto";
import type { Source } from "../../src/features/private-library/model";

// Simulate a single private source. Access rules run in the SQL suite.
export function libraryFixture() {
  let source: Source | undefined;
  let fingerprint = "";
  return (
    cmd: Partial<Source> & { action: string; duration: number; position: number; job: string; fingerprint: string },
  ) => {
    if (cmd.action === "list") return source ? [source] : [];
    if (cmd.action === "begin") {
      fingerprint = cmd.fingerprint;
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
      return { id: source.id, state: source.state };
    }
    if (!source || cmd.id !== source.id) return null;
    switch (cmd.action) {
      case "upload":
        return { bytes: source.bytes, kind: source.kind, fingerprint };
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
        source = undefined;
        return { ok: true };
      default:
        return null;
    }
  };
}
