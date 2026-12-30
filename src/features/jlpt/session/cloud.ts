import type { Loaded, Session, SessionBook, SessionItem } from "./cache";
import { sectionEdition } from "./errata";
import type { Subject } from "../workbook/plan";

export type Draft = { at: number; marks: number[] };
export class DraftConflict extends Error {}
export type Snapshot = Draft & { revision: number };
export type Sync = {
  initial: Snapshot | null;
  latest: () => Promise<Snapshot>;
  save: (draft: Draft, revision: number) => Promise<number>;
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
    if (response.status === 409) throw new DraftConflict();
    if (!response.ok) throw Error("Unavailable");
    return response;
  }

  return {
    async asset(name) {
      return (await read({ action: "asset", name })).blob();
    },
    async section(period: Session, subject: Subject): Promise<Loaded> {
      const edition = sectionEdition(period, subject);
      const target = { period, subject, ...(edition === 1 ? {} : { edition }) };
      const { rows, draft }: { rows: SessionItem[]; draft: Snapshot } =
        await (await read({ ...target, action: "open" })).json();
      return {
        rows,
        async submit(sheet, revision) {
          return (await read({ ...target, action: "submit", revision, ...sheet })).json();
        },
        sync: {
          initial: draft.revision ? draft : null,
          async latest() {
            return (await read({ ...target, action: "progress" })).json();
          },
          async save(sheet, revision) {
            const response = await read({ ...target, action: "save", ...sheet, revision });
            return (await response.json()).revision;
          },
        },
      };
    },
  };
}
