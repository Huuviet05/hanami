import { z } from "zod";

const revision = z.string().regex(/^[a-f0-9]{64}$/);
const ids = z.array(z.uuid()).min(1).max(1000);
const deck = z.uuid();
export const tag = z.string().trim().min(1).max(40).regex(/^(?![=+@-])[^\s,;]+$/u).refine((s) => !s.includes("\0"));
const field = (length: number) => z.string().trim().min(1).max(length).refine((s) => !s.includes("\0"));
const text = { surface: field(300), reading: field(300), gloss: field(500) };
export const importRow = z.strictObject({
  ...text,
  examples: z.array(z.strictObject({ ja: field(2000), vi: z.string().max(2000).refine((s) => !s.includes("\0")) })).max(50),
  tags: z.array(tag).max(64),
});
export type ImportRow = z.infer<typeof importRow>;
export const clips = z.array(z.object({
  lesson: z.string(), ja: z.string(), vi: z.string(), asset: z.string().regex(/^[\w-]{1,96}\.(mp3|wav)$/),
}));
export type Clip = z.infer<typeof clips>[number];
const newDeck = { new_name: field(80), parent: deck.nullable() };
const file = { action: z.literal("import"), duplicates: z.enum(["skip", "update"]),
  reverse: z.boolean(), rows: z.array(importRow).min(1).max(1000) };
const purge = {revision, confirmed:z.literal(true)};
const empty = {...purge, count:z.int().positive(), confirmation:z.literal("XÓA")};
export const purgeRequest = z.discriminatedUnion("scope",[
  z.strictObject({...purge,scope:z.literal("single"),card:z.uuid(),count:z.literal(1)}),
  z.strictObject({...empty,scope:z.literal("deck"),deck}),
  z.strictObject({...empty,scope:z.literal("account")}),
]);

export const operation = z.union([
  z.strictObject({ revision, action: z.literal("move"), ids, deck }),
  z.strictObject({ revision, action: z.enum(["tag", "untag"]), ids, tag }),
  z.strictObject({ revision, action: z.enum(["suspend", "resume"]), ids }),
  z.strictObject({ revision, ...file, deck }),
  z.strictObject({ revision, ...file, ...newDeck }),
  z.strictObject({ revision, action: z.literal("move"), ids, ...newDeck }),
  z.strictObject({ revision, action: z.enum(["trash", "trash_note", "recover"]), id: z.uuid() }),
  z.strictObject({ revision, action: z.literal("template"), deck, kind: z.literal("audio"),
    media: clips.element.shape.asset }),
  z.strictObject({ revision, action: z.literal("template"), deck, kind: z.literal("image"), ...text,
    media: z.string().max(180000).regex(/^data:image\/webp;base64,UklGR[A-Za-z0-9+/]+=*$/) }),
  z.strictObject({ revision, action: z.literal("template"), deck, kind: z.literal("cloze"),
    marked: field(308), gloss: text.gloss }),
]);
export const counts = z.object({ deck: z.uuid().nullish(), changed: z.int().optional(), added: z.int().optional(), skipped: z.int().optional() });
export type Counts = z.infer<typeof counts>;

export function cloze(marked: string) {
  const parts = marked.trim().split(/\[\[([^\[\]]+)\]\]/u);
  if (![3, 5].includes(parts.length) || parts.some((p, i) => /[\[\]]/.test(p) || (i % 2 && !p.trim()))) return null;
  const surface = parts.join("");
  if (surface.length > 300) return null;
  const cues = parts.flatMap((_, i) => i % 2 ? [parts.map((p, j) => j === i ? "［…］" : p).join("")] : []);
  return { surface, reading: surface, cues };
}
