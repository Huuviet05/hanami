import { UserFacingError } from "../../i18n/service-errors";
import { detectDelimiter, parseDelimitedText } from "../content/import/parsers/csv";
import { stripVietnameseDiacritics as fold } from "../content/shared/text";
import type { Note } from "./model";
import { importRow, type ImportRow } from "./operations";

export const columns = ["Chữ", "Cách đọc", "Nghĩa", "Ví dụ", "Dịch ví dụ", "Nhãn"] as const;
const aliases = [
  ["chu", "tu", "surface", "japanese", "expression", "front", "kanji", "word", "表記"],
  ["cach doc", "reading", "kana", "furigana", "読み方"],
  ["nghia", "nghia tieng viet", "gloss", "meaning", "back", "vietnamese", "意味"],
  ["vi du", "example", "example_ja", "例文"],
  ["dich vi du", "example_vi", "example translation", "例文の訳"],
  ["nhan", "tags", "tag", "タグ"],
];
export function readTable(bytes: Uint8Array, name: string, header: boolean) {
  if (bytes.length > 1024 * 1024) throw new UserFacingError("Tệp vượt 1 MB. Hãy chia nhỏ rồi nhập.");
  let text;
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
  catch { throw new UserFacingError("Hãy lưu tệp với mã hóa UTF-8."); }
  const { rows } = parseDelimitedText(text, detectDelimiter(text, name));
  const first = rows[0]?.values;
  if (!first?.length || rows.length <= Number(header)) throw new UserFacingError("Tệp chưa có dòng dữ liệu.");
  if (rows.length - Number(header) > 1000) throw new UserFacingError("Mỗi lần nhập tối đa 1.000 ghi chú.");
  const headers = first.map((h) => header ? h : "");
  // Folding Vietnamese also decomposes kana such as グ. Recompose only the lookup keys.
  const keys = headers.map((name) => fold(name).normalize("NFC"));
  const mapping = aliases.map((names, i) => header ? keys.findIndex((key) => names.includes(key)) :
    i < first.length ? i : -1);
  return { headers, mapping, rows: rows.slice(Number(header)) };
}
export type Sheet = ReturnType<typeof readTable>;

const key = (r: Pick<Note, "surface" | "reading" | "gloss">) =>
  JSON.stringify([r.surface, r.reading, r.gloss].map((s) => s.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ")));
export function prepare(sheet: Sheet, mapping: number[], notes: Note[]) {
  const used = mapping.filter((idx) => idx >= 0);
  const valid = new Set(used).size === used.length && mapping.slice(0, 3).every((idx) => idx >= 0);
  const known = new Map(notes.filter((n) => n.manual).map(n => [key(n), n]));
  const matches: Note[] = [];
  const seen = new Set<string>();
  const errors: string[][] = [];
  const rows: ImportRow[] = [];
  let duplicates = 0, repeated = 0;
  const preview = sheet.rows.map(({ row_number, values }) => {
    const fields = mapping.map((i) => values[i]?.trim() ?? "");
    const [surface, reading, gloss, ja, vi, labels] = fields;
    const translations = mapping[4] < 0 ? [] : (values[mapping[4]] ?? "").split("\n");
    const examples = ja.split("\n").map((line, i) => ({ ja: line, vi: translations[i]?.trim() ?? "" }));
    const parsed = importRow.safeParse({ surface, reading, gloss, examples: ja ? examples : [],
      tags: [...new Set(labels.split(/[\s,;]+/).filter(Boolean))] });
    let status = "Mới";
    if (!parsed.success || (!ja && vi) || translations.length > examples.length || values.length > sheet.headers.length) {
      status = !surface || !reading || !gloss ? "Thiếu trường bắt buộc" : "Kiểm tra số cột, độ dài, ví dụ và nhãn";
      errors.push([String(row_number), status]);
    } else if (seen.has(key(parsed.data))) {
      repeated++;
      status = "Lặp trong tệp";
    } else {
      const id = key(parsed.data);
      const existing = known.get(id);
      if (existing) { matches.push(existing); duplicates++; status = "Đã có"; }
      seen.add(id);
      rows.push(parsed.data);
    }
    return { line: row_number, fields, status };
  }).slice(0, 10);
  return { valid, errors, rows, duplicates, repeated, preview, matches };
}

function cell(text: string) {
  // Keep potentially executable spreadsheet formulas inert in downloaded files.
  const value = /^[\s]*[=+@-]/u.test(text) ? "'" + text : text;
  return /["\t\n\r]/.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value;
}
export function tsv(rows: readonly (readonly string[])[]) {
  return rows.map((row) => row.map(cell).join("\t")).join("\r\n") + "\r\n";
}
export function exportNotes(notes: Note[], header = true, labels: readonly string[] = columns) {
  return tsv([...(header ? [labels] : []), ...notes.map((n) => [
    n.surface, n.reading, n.gloss, n.examples.map((e) => e.ja).join("\n"),
    n.examples.map((e) => e.vi).join("\n"), (n.tags ?? []).join(" "),
  ])]);
}
export function download(text: string, file: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/tab-separated-values;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = file;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
