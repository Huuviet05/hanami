import type { SyncCommand } from "../../src/features/word-sets/course-sync";
import type { Review } from "../../src/features/word-sets/course-review";

type Row = { revision: number; value: Review | null; prior?: Review | null; event?: string };
type Saved = { version: number; last: string | null; cards: Map<string, Row> };

export function courseStore() {
  const owners = new Map<string, Saved>();
  return (owner: string, cmd: SyncCommand & { after?: Review }) => {
    if (owner !== cmd.owner) throw new Error("wrong owner");
    const data: Saved = owners.get(owner) ?? { version: 0, last: null, cards: new Map() };
    owners.set(owner, data);
    let status = "ok";
    if (cmd.action === "import") {
      const revision = data.version + 1;
      if (!data.version) data.last = cmd.last;
      for (const [id, value] of Object.entries(cmd.cards)) {
        if (!data.cards.has(id)) {
          data.cards.set(id, { value, revision });
          data.version = revision;
        }
      }
      if (!data.version && data.last) data.version = revision;
    }
    if (cmd.action === "position" && data.version === cmd.since && data.last !== cmd.last) {
      data.last = cmd.last;
      data.version++;
    }
    if (cmd.action === "grade" || cmd.action === "undo") {
      const card = data.cards.get(cmd.id);
      if (card?.event === cmd.event) status = "duplicate";
      else if ((card?.revision ?? 0) !== cmd.expected || (cmd.action === "undo" && cmd.undoEvent !== card?.event))
        status = "conflict";
      else {
        data.cards.set(cmd.id, {
          revision: ++data.version, event: cmd.event,
          value: cmd.action === "grade" ? cmd.after! : card?.prior ?? null,
          prior: card?.value,
        });
        data.last = cmd.last;
      }
    }
    const changes = [...data.cards].filter(([, row]) => row.revision > cmd.since)
      .map(([id, row]) => ({ id, revision: row.revision, value: row.value }));
    return { version: data.version, last: data.last, changes, status };
  };
}
