type GrammarRow = {
  id: string;
  revision: number;
  status: "unseen" | "learning" | "mastered";
  favorite: boolean;
  updated_at: string;
};

type AccountBucket = {
  version: number;
  last: string | null;
  rows: Map<string, GrammarRow>;
};

const rank = { unseen: 0, learning: 1, mastered: 2 } as const;

export function grammarStore() {
  const accounts = new Map<string, AccountBucket>();
  const bucketFor = (owner: string): AccountBucket => {
    let b = accounts.get(owner);
    if (!b) {
      b = { version: 0, last: null, rows: new Map() };
      accounts.set(owner, b);
    }
    return b;
  };

  return function handle(owner: string, payload: Record<string, unknown>) {
    if (payload.owner !== owner) return { error: "denied" };
    const b = bucketFor(owner);
    const action = String(payload.action ?? "");
    const since = Math.max(0, Number(payload.since ?? 0));
    const now = new Date().toISOString();
    let changed = false;

    if (action === "import") {
      const items = (payload.items ?? {}) as Record<
        string,
        { status: "unseen" | "learning" | "mastered"; favorite: boolean; updated_at: string }
      >;
      for (const [id, inc] of Object.entries(items)) {
        if (inc.status === "unseen" && !inc.favorite) continue;
        const cur = b.rows.get(id);
        const nextStatus =
          cur && rank[cur.status] > rank[inc.status] ? cur.status : inc.status;
        const nextFav = Boolean(cur?.favorite) || Boolean(inc.favorite);
        if (!cur || cur.status !== nextStatus || cur.favorite !== nextFav) {
          b.rows.set(id, {
            id,
            revision: b.version + 1,
            status: nextStatus,
            favorite: nextFav,
            updated_at: now,
          });
          changed = true;
        }
      }
      if (!b.last && typeof payload.last === "string") {
        b.last = payload.last;
        changed = true;
      }
    } else if (action === "position") {
      const nextLast = typeof payload.last === "string" ? payload.last : null;
      if (b.last !== nextLast) {
        b.last = nextLast;
        changed = true;
      }
    } else if (action === "update") {
      const id = String(payload.id ?? "");
      const previous = b.rows.get(id);
      const status = payload.field === "favorite" && previous ? previous.status : payload.status as GrammarRow["status"];
      const favorite = payload.field === "status" && previous ? previous.favorite : Boolean(payload.favorite);
      b.rows.set(id, {
        id,
        revision: b.version + 1,
        status,
        favorite,
        updated_at: now,
      });
      if ("last" in payload) {
        b.last = typeof payload.last === "string" ? payload.last : null;
      }
      changed = true;
    }

    if (changed) b.version += 1;
    const floor = since > b.version ? 0 : since;
    const changes = [...b.rows.values()].filter((r) => r.revision > floor && r.revision <= b.version);

    return {
      version: b.version,
      last: b.last,
      status: "ok" as const,
      changes,
    };
  };
}
