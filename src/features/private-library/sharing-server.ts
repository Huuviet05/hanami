import "server-only";
import { createHmac, randomUUID } from "node:crypto";
import { settings, client } from "@/lib/supabase/client";
import type { Json } from "@/lib/supabase/database";
import { catalog, guestResult, type Operation } from "./catalog";
import { type Member } from "./repository";

function derive(purpose: string, value: string) {
  const config = settings();
  if (!config) throw Error("Thiếu cấu hình.");
  return createHmac("sha256", config.secret)
    .update("library:" + purpose + ":" + value)
    .digest("hex");
}
// The fragment is never sent to Storage. A separate server-only key is scoped to a single share.
const tokenFor = (id: string) => derive("url", id);
export const verifierFor = (token: string) => derive("read", token);
export const tagFor = (token: string) => derive("tag", token).slice(0, 24);

async function owner(user: Member, cmd: Record<string, Json | undefined>) {
  const { data, error } = await user.db.rpc("manage_library", { payload: { ...cmd, issuer: settings()?.issuer } });
  if (error) throw Error("Không thể quản lý thư viện.");
  return data;
}
export async function loadCatalog(user: Member) {
  const data = catalog.parse(await owner(user, { action: "catalog" }));
  for (const l of data.links) l.token = tokenFor(l.id);
  return data;
}
export async function change(user: Member, op: Operation) {
  if (op.action === "permission" && op.permission === "licensed" && !op.evidence) return { error: "rights" };
  if (op.action !== "share") return owner(user, op);
  const link = randomUUID();
  const result = await owner(user, { ...op, link, verifier: verifierFor(tokenFor(link)) });
  if (result && typeof result === "object" && "id" in result && typeof result.id === "string")
    return { token: tokenFor(result.id) };
  return result;
}
export async function shared(token: string, id?: string, stream = false) {
  const config = settings();
  if (!config) return null;
  const { data, error } = await client(config).rpc("read_share", {
    payload: { verifier: verifierFor(token), id, stream },
  });
  if (error || !data) return null;
  return guestResult.parse(data);
}
