import type { Loaded, Session, SessionBook, SessionItem } from "./cache";
import type { Subject } from "../workbook/plan";

export type Draft = { at: number; marks: number[] };
export type Sync = {
  initial: Draft | null;
  save: (draft: Draft) => Promise<"saved" | "conflict">;
};

export function cloudBook(account: string): SessionBook {
  async function call(body: object) {
    return fetch("/api/v1/jlpt/n3", {
      method: "POST", cache: "no-store", keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ account, ...body }),
      signal: AbortSignal.timeout(30000),
    });
  }

  async function read(body: object) {
    const response = await call(body);
    if (!response.ok) throw Error("Unavailable");
    return response;
  }

  return {
    async asset(name) {
      return (await read({ action: "asset", name })).blob();
    },
    async section(period: Session, subject: Subject): Promise<Loaded> {
      const target = { period, subject };
      const { rows, draft }: { rows: SessionItem[]; draft: Draft & { revision: number } } =
        await (await read({ ...target, action: "open" })).json();
      let revision = draft.revision;
      return {
        rows,
        async submit(sheet) {
          return (await read({ ...target, action: "submit", ...sheet })).json();
        },
        sync: {
          initial: revision ? { marks: draft.marks, at: draft.at } : null,
          async save(sheet) {
            const response = await call({ ...target, action: "save", ...sheet, revision });
            if (response.status === 409) return "conflict";
            if (!response.ok) throw Error("Save failed");
            revision = (await response.json()).revision;
            return "saved";
          },
        },
      };
    },
  };
}
