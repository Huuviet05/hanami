import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { sessionName, type Settings } from "@/lib/supabase/client";
import type { Entry } from "../workbook/slice";
import { directory } from "./catalog";
import { sessionBook } from "./cache";

type Index = Record<string, Entry>;
let index: Index | undefined;

export async function storedBook(config: Settings) {
  const token = (await cookies()).get(sessionName)?.value ?? "";
  if (!token) throw Error("Session required");
  const proof = createHash("sha256").update("n3-read-v1")
    .update(createHash("sha256").update(config.issuer).digest()).digest("hex");

  async function fetchEntry([, size, digest]: Entry) {
    const response = await fetch(config.url + "/storage/v1/object/authenticated/n3-sessions/" + digest + ".bin", {
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(20000),
      headers: { apikey: config.key, "x-hanami-session": token, "x-hanami-n3": proof },
    });
    if (!response.ok) throw Error("Unavailable asset");
    const data = await response.arrayBuffer();
    if (data.byteLength !== size || createHash("sha256").update(new Uint8Array(data)).digest("hex") !== digest)
      throw Error("Corrupt asset");
    return data;
  }

  // The directory is immutable and contains no account state. Never cache a session or a signed URL.
  if (!index) index = JSON.parse(new TextDecoder().decode(await fetchEntry(directory)));
  const entries = index;
  const descriptor = (name: string) => {
    if (!entries || !Object.hasOwn(entries, name)) throw Error("Unknown asset");
    return entries[name];
  };
  return { ...sessionBook(name => fetchEntry(descriptor(name))), descriptor };
}
