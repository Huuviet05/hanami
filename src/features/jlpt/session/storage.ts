import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { sessionName, type Settings } from "@/lib/supabase/client";
import type { Entry } from "../workbook/slice";
import { extraDirectory, shape, supplements } from "../exam/edition";
import { directory } from "./catalog";
import { sessionBook, type Session } from "./cache";
import { correctedFiles, errataDirectory, readingDirectory, readingFiles, type Edition } from "./errata";

type Version = Edition | 2;
const buckets = { 1: "n3-sessions", 2: "n3-exam", 3: "n3-errata", 4: "n3-reading" };
type Index = Record<string, Entry>;
const indexes = new Map<number, Index>();

export async function storedBook(config: Settings, exam?: Session, edition?: Edition) {
  const token = (await cookies()).get(sessionName)?.value ?? "";
  if (!token) throw Error("Session required");
  async function fetchEntry([, size, digest]: Entry, version: Version) {
    const bucket = buckets[version];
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
  async function index(version: Version, entry: Entry): Promise<Index> {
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
  const book = sessionBook(async name => {
    if ((!edition || edition === 4) && readingFiles.includes(name)) {
      return fetchEntry((await index(4, readingDirectory))[name], 4);
    }
    if ((!edition || edition === 3) && correctedFiles.includes(name)) {
      const corrections = await index(3, errataDirectory);
      return fetchEntry(corrections[name], 3);
    }
    return fetchEntry(descriptor(name), extra && Object.hasOwn(extra, name) ? 2 : 1);
  }, exam ? shape : undefined);
  return { ...book, descriptor };
}
