"use server";
import { revalidatePath } from "next/cache";
import { session } from "@/features/account/session";
import { command, identity, answer, type Command } from "./model";
import { previewIntervals } from "./fsrs";
import { getLibrary } from "./repository";

export async function editDeck(input: Command) {
  const user = await session();
  const parsed = command.safeParse(input);
  if (!user || !parsed.success) return { error: "Kiểm tra thông tin và đăng nhập lại nếu phiên đã hết." };
  const { data, error } = await user.db.rpc("change_deck", { payload: parsed.data });
  if (error)
    return {
      error:
        error.code === "40001" ? "Dữ liệu đã thay đổi. Hãy tải lại cây trước khi thao tác." : error.code === "23505"
          ? "Có bộ trùng tên ở cùng cấp. Hãy kiểm tra cả các bộ con."
          : "Chưa lưu được. Hãy kiểm tra bộ đích và thử lại.",
    };
  revalidatePath("/bo-the");
  revalidatePath("/on-the");
  revalidatePath("/");
  return { error: null, id: data && typeof data === "object" && "id" in data ? data.id : null };
}
export async function editorData(id?: string, owner?: string) {
  const user = await session();
  if (owner && user?.id !== owner) return null;
  const data = user && (await getLibrary(user));
  return data ? { decks: data.decks, note: data.notes.find((n) => n.id === id) } : null;
}
export async function reveal(card_id: string, version: number) {
  const user = await session();
  const parsed = identity.safeParse({ card_id, version });
  if (!user || !parsed.success) return null;
  const { data, error } = await user.db.rpc("review_step", { payload: parsed.data });
  if (error || !data || typeof data !== "object" || !("answer" in data)) return null;
  const value = answer.safeParse(data.answer).data;
  if (!value) return null;
  return { ...value, intervals: "at" in data ? previewIntervals(data) : [] };
}

export async function revealPractice(card_id: string, version: number) {
  const parsed = identity.safeParse({ card_id, version });
  const user = await session();
  if (!user || !parsed.success) return null;
  const data = await getLibrary(user);
  const note = data?.notes.find((n) => n.cards.some((c) =>
    c.id === parsed.data.card_id && c.version === parsed.data.version && !c.suspended && !c.trashed));
  if (!note || (note.kind === "audio" && !note.audio) || !data?.decks.some((d) => d.id === note.deck && !d.archived)) return null;
  return answer.parse(note);
}
