import { z } from "zod";
import type { Run, Item } from "../exam/model";
import type { Entry } from "../workbook/slice";

export const solutionDirectory: Entry = [6235775,3324,"60ca3c69e1ecc10187f346ec08d88eb7a802459751959641feaf59cd585e5ead"];
// Source examples had a reveal control. Hanami shows the example only after grading.
export function exampleText(value: string) {
  return value.replace(/[ \t]*\((?:nhấn|nhấp|bấm) để (?:hiện|hiển thị)\)/giu, "").trim();
}

const solution = z.strictObject({
  id: z.string().min(1), subject: z.enum(["V", "G", "R", "L"]), number: z.int().positive(),
  key: z.int().min(1).max(4), source: z.enum(["lw", "go", "hanami"]), reason: z.string().trim().min(1),
  warning: z.string().optional(), notes: z.array(z.string()).optional(),
  words: z.array(z.string()).optional(), example: z.string().optional(), translation: z.string().optional(),
});
export type Solution = z.infer<typeof solution>;

export function solutionFile(run: Run) {
  if (run.status !== "done" || !run.key?.length) throw Error("Unsubmitted");
  return run.period + "." + (run.edition ?? 1) + ".json";
}

export function decodeSolutions(raw: ArrayBuffer) {
  return z.array(solution).parse(JSON.parse(new TextDecoder("utf-8", {fatal:true}).decode(raw)));
}

export function parseSolutions(run: Run, raw: ArrayBuffer) {
  solutionFile(run);
  const rows = decodeSolutions(raw);
  if (rows.length !== run.key!.length || rows.some((r,i) => r.key !== run.key![i]))
    throw Error("Mismatched answers");
  return rows;
}

export function matches(row: Solution, item: Item) {
  return row.id === item.id && row.subject === item.subject && row.number === item.number;
}
