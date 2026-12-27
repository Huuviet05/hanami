import "server-only";
import type { session } from "@/features/account/session";
import { overview, queue, library } from "./model";

type Member = NonNullable<Awaited<ReturnType<typeof session>>>;
export async function getQueue(user: Member, limit = 1, deck_id?: string) {
  const { data, error } = await user.db.rpc("review_queue", { payload: { limit, deck_id } });
  return error ? null : (queue.safeParse(data).data ?? null);
}
export async function getLibrary(user: Member) {
  const { data, error } = await user.db.rpc("deck_library");
  return error ? null : (library.safeParse(data).data ?? null);
}
export async function getOverview(user: Member) {
  const { data, error } = await user.db.rpc("deck_overview");
  if (!error) return overview.safeParse(data).data ?? null;
  return null;
}
