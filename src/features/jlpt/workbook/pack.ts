import { editions, plan, type Edition, type Subject } from "./plan";

// Only metadata is shipped. Read the small directory first, then verify each
// requested slice before decoding it. No extraction, filenames or keys from a server.
type Entry = [number, number, string];
const directories = new Map<number, Entry>([
  // Original package without volume 2 audio. Its question order and drafts remain valid.
  [60100625, [60078998, 13601, "557cbbc1ec5919f6eff4e1b38bcaf9caa159bd3614a9e415dc3946a72e96ea16"]],
  [69971574, [69945467, 16429, "aae2eb52852e1b5a1ca22eac79dd45e18cabb28f3b19a0102e73ce98c0b92de8"]],
]);

async function read(file: Blob, [offset, size, digest]: Entry) {
  const bytes = await file.slice(offset, offset + size).arrayBuffer();
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  if (Array.from(hash, n => n.toString(16).padStart(2, "0")).join("") !== digest) {
    throw new Error("Invalid workbook data");
  }
  return bytes;
}

export async function openWorkbook(file: Blob) {
  const directory = directories.get(file.size);
  if (!directory) throw new Error("Invalid workbook size");
  const index: Record<string, Entry> = JSON.parse(new TextDecoder().decode(await read(file, directory)));
  const entry = (year: Edition, name: string) => read(file, index[year + "/" + name]);

  const audioEditions = new Set(editions.filter(year =>
    plan(year, "L").every(item => item.track && index[year + "/" + item.track])));
  return {
    hasAudio: (year: Edition) => audioEditions.has(year),
    async page(year: Edition, subject: Subject, page: number) {
      return new Blob([await entry(year, subject + page + ".png")], { type: "image/png" });
    },
    async audio(year: Edition, track: string) {
      return new Blob([await entry(year, track)], { type: "audio/mpeg" });
    },
    async submit(year: Edition, subject: Subject) {
      const items = plan(year, subject);
      const key = Array.from(new Uint8Array(await entry(year, subject + ".key")));
      if (key.length !== items.length || key.some((v, i) => v < 1 || v > items[i].choices)) {
        throw new Error("Invalid workbook key");
      }
      return {
        key,
        async script(page: number) {
          return new Blob([await entry(year, "script" + page + ".png")], { type: "image/png" });
        },
      };
    },
  };
}

export type Workbook = Awaited<ReturnType<typeof openWorkbook>>;
export type Review = Awaited<ReturnType<Workbook["submit"]>>;
