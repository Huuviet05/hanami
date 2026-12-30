import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { errataDirectory } from "../../src/features/jlpt/session/errata";
import { directory } from "../../src/features/jlpt/session/catalog";

type RecordDraft = { period: string; subject: string; revision: number; marks: number[]; at: number };

export function n3Store(path: string) {
  const objects = readObjects(path, directory);
  const corrections = process.env.HANAMI_N3_ERRATA && readObjects(process.env.HANAMI_N3_ERRATA, errataDirectory);
  function readObjects(path: string, entry: [number, number, string]) {
    const file = readFileSync(path);
    const objects = new Map<string, Buffer>();
    const add = ([start, length, hash]: [number, number, string]) => {
      const data = file.subarray(start, start + length);
      if (createHash("sha256").update(data).digest("hex") !== hash) throw Error("Wrong N3 file");
      objects.set(hash + ".bin", data);
      return data;
    };
    const index: Record<string, [number, number, string]> = JSON.parse(add(entry).toString());
    Object.values(index).forEach(add);
    return objects;
  }
  const drafts = new Map<string, RecordDraft>();
  const last = new Map<string, RecordDraft>();
  const proof = (v: number) => createHash("sha256").update("n3-read-v" + v)
    .update(createHash("sha256").update("b".repeat(64)).digest()).digest("hex");
  // Browser fixture. PostgreSQL transitions and ownership are checked in n3_exam.sql.
  let exam = { id: randomUUID(), period:"", edition:1, revision:1, status:"running", stage:0, pos:0,
    deadline: "", marks: Array<number>(101).fill(0), flags: [] as number[], checkpoint:0, played:0, faults:0 };
  return {
    expire() { exam.deadline = new Date(0).toISOString(); },
    exam(cmd: { op:string; period:string; edition?:number; marks:number[]; pos:number; flags:number[]; solution:number[] }) {
      const now = new Date().toISOString();
      if (cmd.op === "list") return { available:true, active:null, history:[] };
      if (cmd.op === "start") {
        if (cmd.solution.length !== 101) throw Error("Missing key");
        exam.period = cmd.period;
        exam.edition = cmd.edition ?? 1;
        exam.deadline = new Date(Date.now()+1800000).toISOString();
      } else if (cmd.op === "read" && exam.deadline < now) {
        exam = { ...exam, stage:1, pos:35, status:"break" };
      } else if (cmd.op === "next") {
        exam.status = "running";
        exam.deadline = new Date(Date.now()+4200000).toISOString();
      } else if (cmd.op === "save") {
        exam.marks.splice(exam.stage ? 35 : 0, cmd.marks.length,...cmd.marks);
        exam.pos=cmd.pos;
        exam.flags=cmd.flags;
      }
      exam.revision++;
      return {...exam, now, saved:now};
    },
    object(name: string, token: unknown, corrected: boolean) {
      if (token === proof(corrected ? 3 : 1)) return corrected ? corrections && corrections.get(name) : objects.get(name);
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
