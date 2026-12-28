import { z } from "zod";

export const kinds = ["single", "multi", "pairs"] as const;
export const labels = { single: "Chọn một", multi: "Chọn nhiều", pairs: "Ghép cặp" };
export const config = z.strictObject({
  source: z.union([z.uuid(), z.string().regex(/^N[1-5]-\d{1,3}$/)]),
  direction: z.enum(["ja", "vi"]),
  kind: z.enum(kinds),
  count: z.int().positive(),
  guided: z.boolean(),
});
export type Config = z.infer<typeof config>;
export type Source = { id: string; name: string; group: string; choices: number; pairs: number };
export function capacity(source: Pick<Source, "pairs" | "choices">, kind: Config["kind"]) {
  return kind === "pairs" ? Math.floor(source.pairs / 4) : source.choices;
}
export type Word = { ja: string; vi: string; kana: string; pos?: string };
export type Question = { prompts: string[]; options: string[] };
export type Review = {
  selected: number[];
  correct: number[];
  right: boolean;
  blank: boolean;
  hints: number;
  readings: string[];
};
export type Round = { ticket: string; number: number; total: number; question: Question; clues: string[] };
export type Outcome = { reportId?:string; review: Review; next?: Round; retry?: Round };
export const request = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("start"), config }),
  z.strictObject({ action: z.literal("hint"), ticket: z.string().max(524288) }),
  z.strictObject({ action: z.literal("check"), ticket: z.string().max(524288), selected: z.array(z.int().min(-1).max(3)).max(4) }),
]);
export type Request = z.infer<typeof request>;
export type Reply = Round | Outcome | { error: string };

export function pairAt(pairs: number[], left: number, right: number) {
  return pairs.map((value, i) => i === left ? right : value === right ? -1 : value);
}
