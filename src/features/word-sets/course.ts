import { normalizeJa, stripVietnameseDiacritics } from "../content/shared/text";

export const levels = ["N5", "N4", "N3", "N2", "N1"] as const;
export type Level = (typeof levels)[number];

export type Unit = {
  level: Level;
  unit: number;
  book: string;
  title_vi: string;
  count: number;
  stt_from: number;
  stt_to: number;
  main_count: number;
  matome_count: number;
};
export type Term = {
  id: string;
  level: Level;
  unit: number;
  stt: number;
  stt_unit: number;
  section: "main" | "matome";
  section_title_vi: string;
  word: string;
  kana: string;
  meaning_vi: string;
  dictionary_form: string | null;
  is_proper_name: boolean;
};

export function isMimikara(level: Level) {
  return level === "N3" || level === "N2" || level === "N1";
}

export function unitLabel({ level, unit }: Pick<Unit, "level" | "unit">) {
  return (isMimikara(level) ? "Unit " : "Bài ") + String(unit).padStart(2, "0");
}

export function courseLink({ level, unit }: Pick<Unit, "level" | "unit">, stt?: number) {
  return `/bo-tu-vung?cap=${level}&bai=${unit}` + (stt ? "&tu=" + stt : "");
}

const fold = (s: string) => stripVietnameseDiacritics(normalizeJa(s));

export function createCourse(index: Unit[], records: Term[]) {
  const units = [...index].sort((a, b) => levels.indexOf(a.level) - levels.indexOf(b.level) || a.unit - b.unit);
  const ids = new Set<string>();
  const groups = new Map<string, Term[]>();
  for (const u of units) {
    if (groups.has(courseLink(u))) throw Error("Trùng bài " + courseLink(u));
    groups.set(courseLink(u), []);
  }
  for (const row of records) {
    const { id, level, unit, stt, stt_unit, section, section_title_vi, word, kana, meaning_vi,
      dictionary_form, is_proper_name } = row;
    const group = groups.get(courseLink(row));
    if (!group || !id || ids.has(id) || !word.trim() || !kana.trim() || !meaning_vi.trim())
      throw Error("Kiểm tra mục từ " + id);
    ids.add(id);
    group.push({ id, level, unit, stt, stt_unit, section, section_title_vi, word, kana, meaning_vi,
      dictionary_form, is_proper_name });
  }
  const contents = units.map(({ level, unit, book, title_vi, count, main_count, matome_count, stt_from, stt_to }, i) => {
    const key = courseLink({ level, unit });
    const words = groups.get(key)!.sort((a, b) => a.stt_unit - b.stt_unit);
    const prev = units[i - 1];
    if (stt_from !== (prev?.level === level ? prev.stt_to + 1 : 1) ||
      count !== words.length || count !== stt_to - stt_from + 1 || count !== main_count + matome_count ||
      words.some((w, j) => w.stt !== stt_from + j || w.stt_unit !== j + 1 ||
        w.section !== (j < main_count ? "main" : "matome")))
      throw Error("Sai số thứ tự tại " + key);
    return { level, unit, book, title_vi, count, main_count, matome_count, stt_from, stt_to };
  });
  const searchIndex = contents.flatMap(u => groups.get(courseLink(u))!.map(term => ({
    term,
    fields: [term.word, term.kana, term.dictionary_form, term.meaning_vi]
      .flatMap(s => s ? s.split(/[／,]/).map(fold) : []),
  })));

  return {
    contents,
    size: ids.size,
    wordsFor: (u: Unit) => groups.get(courseLink(u))!,
    search(input: string) {
      const q = fold(input);
      if (!q) return [];
      if (/^#?\d+$/.test(q)) {
        const n = Number(q.replace("#", ""));
        return searchIndex.filter(x => x.term.stt === n).map(x => x.term);
      }
      return searchIndex.map(({ term, fields }) => ({
        term,
        rank: Math.min(...fields.map(s => s === q ? 0 : s.startsWith(q) ? 1 : s.includes(q) ? 2 : 3)),
      })).filter(x => x.rank < 3).sort((a, b) => a.rank - b.rank).map(x => x.term);
    },
  };
}
