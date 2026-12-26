import "server-only";
import { catalog } from "@/features/study/model";
import { resources } from "@/features/study/repository";
import { isCourse } from "./course";
import { keyFor } from "./n3-keys";

export async function practiceSource(code: string) {
  if (!isCourse(code)) return null;
  const { books, prefs, role, db } = await resources();
  const { data, error } = await db.rpc("catalog");
  const entries = catalog.safeParse(data).data;
  if (!entries || !books || error) throw Error("Không đọc được học liệu.");
  const entry = entries.find(l => l.lesson_id === code && l.level === "N3");
  const book = books.find(b => b.code === code);
  if (!entry || !book || !book.lines.length) return null;
  const lines = book.lines.map(l => ({
    id: l.id, asset: l.audio_asset_id, speaker: l.speaker_vi, mode: keyFor(l.ja).mode,
  }));
  return { prefs, role, revision: entry.revision, title: entry.title, lines, book };
}
export type Prompt = NonNullable<Awaited<ReturnType<typeof practiceSource>>>["lines"][number];
