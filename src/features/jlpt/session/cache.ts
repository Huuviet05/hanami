import type { Draft, Sync } from "./cloud";
import type { Subject } from "../workbook/plan";
import { readEntry, type Entry } from "../workbook/slice";
import { correctedIndex, revisedDirectory, revisedLength } from "./errata";
import { catalog, directory, length } from "./catalog";

export type Session = keyof typeof catalog;
export const sessions = Object.keys(catalog) as Session[];
export const isSession = (s: unknown): s is Session => typeof s === "string" && Object.hasOwn(catalog, s);
export const label = (s: Session) => s.slice(5) + "/" + s.slice(0, 4);
export const reference = (s: Session, subject: Subject) =>
  "https://learnwithsubs.uk/vi/jlpt/n3/" + s + "/" + (subject === "R" ? "reading" : subject === "L" ? "listening" : "");

type Cell = [text: string, colspan: number, rowspan: number];
export type SessionItem = {
  id: string;
  group: number;
  number: number;
  kind: string;
  prompt: string;
  choices: number;
  options: string[];
  passage?: string;
  tables?: Cell[][][];
  sound?: string;
  images?: string[];
};

// The approved directory authenticates every byte range. Do not open an
// arbitrary archive or pass question text, keys or media to a remote API.
export async function openSessions(file: Blob) {
  const revised = file.size === revisedLength;
  if (!revised && file.size !== length) throw new Error("Unknown session file");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const [offset, size] = directory;
  let corrected = revised;
  const bytes = revised ? await readEntry(file, revisedDirectory) : await readEntry(file, directory).catch(async () => {
    const checked = await readEntry(file, [offset, size, correctedIndex]);
    corrected = true;
    return checked;
  });
  const entries: Record<string, Entry> = JSON.parse(decoder.decode(bytes));
  async function part(name: string) {
    if (!Object.hasOwn(entries, name)) throw new Error("Missing entry");
    return readEntry(file, entries[name]);
  }
  return { ...sessionBook(part), corrected, revised };
}

export function sessionBook(part: (name: string) => Promise<ArrayBuffer>,
  counts: (s: Session) => Record<Subject, number> = s => catalog[s]) {
  const decoder = new TextDecoder("utf-8", { fatal: true });
  return {
    async section(session: Session, subject: Subject) {
      const path = session + "/" + subject;
      const rows: SessionItem[] = JSON.parse(decoder.decode(await part(path + ".json")));
      if (!rows.length || rows.length !== counts(session)[subject] || rows.some(item =>
        ![3, 4].includes(item.choices) || item.choices !== item.options.length ||
        (subject === "L") !== !!item.sound || (subject === "R" && !item.passage))) {
        throw new Error("Invalid section");
      }
      return {
        rows,
        async submit() {
          const key = Array.from(new Uint8Array(await part(path + ".key")));
          if (key.length !== rows.length || key.some((v, i) => v < 1 || v > rows[i].choices)) {
            throw new Error("Invalid key");
          }
          return { key };
        },
      };
    },
    async asset(name: string) {
      if (!/^[0-9a-f]{16}\.(mp3|png)$/.test(name)) throw new Error("Invalid asset");
      const bytes = await part(name);
      const type = name.endsWith(".mp3") ? "audio/mpeg" :
        new Uint8Array(bytes)[0] === 255 ? "image/jpeg" : "image/png";
      return new Blob([bytes], { type });
    },
  };
}

export type Loaded = {
  rows: SessionItem[];
  submit: (sheet: Draft, revision?: number) => Promise<{ key: number[] }>;
  sync?: Sync;
};
export type SessionBook = {
  corrected?: boolean;
  revised?: boolean;
  section: (session: Session, subject: Subject) => Promise<Loaded>;
  asset: (name: string) => Promise<Blob>;
};
