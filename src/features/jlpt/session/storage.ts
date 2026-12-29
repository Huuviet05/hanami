import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { sessionName, type Settings } from "@/lib/supabase/client";
import type { Entry } from "../workbook/slice";
import { extraDirectory, shape, supplements } from "../exam/edition";
import { directory } from "./catalog";
import { sessionBook, type Session } from "./cache";

type Index = Record<string, Entry>;
const indexes = new Map<number, Index>();

export async function storedBook(config: Settings, exam?: Session) {
  const token = (await cookies()).get(sessionName)?.value ?? "";
  if (!token) throw Error("Session required");
  async function fetchEntry([, size, digest]: Entry, version: 1 | 2) {
    const bucket = version === 1 ? "n3-sessions" : "n3-exam";
    const proof = createHash("sha256").update("n3-read-v" + version)
      .update(createHash("sha256").update(config.issuer).digest()).digest("hex");
    const response = await fetch(config.url + "/storage/v1/object/authenticated/" + bucket + "/" + digest + ".bin", {
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(20000),
      headers: { apikey: config.key, "x-hanami-session": token, "x-hanami-n3": proof },
    });
    if (!response.ok) throw Error("Unavailable asset");
    const data = await response.arrayBuffer();
    if (data.byteLength !== size || createHash("sha256").update(new Uint8Array(data)).digest("hex") !== digest)
      throw Error("Corrupt asset");
    return data;
  }

  // Only immutable indexes may be cached. Each object read checks the live session and release.
  async function index(version: 1 | 2, entry: Entry): Promise<Index> {
    const cached = indexes.get(version);
    if (cached) return cached;
    const data = JSON.parse(new TextDecoder().decode(await fetchEntry(entry, version)));
    indexes.set(version, data);
    return data;
  }
  const [base, extra] = await Promise.all([
    index(1, directory), exam && supplements[exam] ? index(2, extraDirectory) : undefined,
  ]);
  const descriptor = (name: string) => {
    if (extra && Object.hasOwn(extra, name)) return extra[name];
    if (!Object.hasOwn(base, name)) throw Error("Unknown asset");
    return base[name];
  };
  const book = sessionBook(name => fetchEntry(descriptor(name), extra && Object.hasOwn(extra, name) ? 2 : 1),
    exam ? shape : undefined);
  return { ...book, descriptor };
}
