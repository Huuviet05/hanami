import { z } from "zod";

export const GRAMMAR_LEVELS = ["N5", "N4", "N3", "N2", "N1"] as const;
export type GrammarLevel = (typeof GRAMMAR_LEVELS)[number];

export const GRAMMAR_ID_REGEX = /^jlpt-n[1-5]-u[0-9]{2}-[0-9]{3}$/;

export const grammarEntrySchema = z
  .object({
    id: z.string().min(1).regex(GRAMMAR_ID_REGEX),
    level: z.enum(GRAMMAR_LEVELS),
    unit: z.number().int().min(1),
    unit_title_vi: z.string().min(1),
    stt: z.number().int().min(1),
    stt_unit: z.number().int().min(1),
    structure: z.string().min(1),
    meaning_vi: z.string().min(1),
    example_ja: z.string().min(1),
    example_vi: z.string().min(1),
  })
  .strict();

export type GrammarPart = [base: string, reading: string, target?: boolean];
export type GrammarSource = z.infer<typeof grammarEntrySchema>;
export type GrammarEntry = GrammarSource & {
  formula: GrammarPart[];
  sentence: GrammarPart[];
  contrasts?: (Pick<GrammarSource, "id" | "structure" | "example_vi"> & {
    formula: GrammarPart[];
    sentence: GrammarPart[];
    note: string;
    difference: string;
  })[];
};

export type GrammarUnitSummary = {
  key: string; // e.g. "N5-01"
  level: GrammarLevel;
  unit: number;
  unit_title_vi: string;
  count: number;
  stt_start: number;
  stt_end: number;
  ids: string[];
};

export type GrammarLevelSummary = {
  level: GrammarLevel;
  count: number;
  unit_count: number;
  units: GrammarUnitSummary[];
};

export type GrammarStatus = "unseen" | "learning" | "mastered";

export type GrammarProgressItem = {
  status: GrammarStatus;
  favorite: boolean;
  updated_at: string;
};

export type GrammarProgressMap = Record<string, GrammarProgressItem>;

export type GrammarNotationItem = {
  symbol: string;
  description: string;
};

/** Bảng ký hiệu bám sát seed/Bo-ngu-phap-JLPT-N5-N1/nguon-va-ky-hieu.md */
export const GRAMMAR_NOTATIONS: GrammarNotationItem[] = [
  { symbol: "N / V / S", description: "Danh từ / động từ / mệnh đề" },
  {
    symbol: "Aい / Aな",
    description: "Tính từ đuôi い / tính từ đuôi な. Dùng gốc trước な khi công thức ghi riêng な.",
  },
  { symbol: "V辞", description: "Thể từ điển, ví dụ 読む" },
  { symbol: "Vます–", description: "Bỏ ます, ví dụ 読みます → 読み" },
  { symbol: "Vて / Vた / Vない / Vば", description: "読んで / 読んだ / 読まない / 読めば" },
  { symbol: "V可能 / V意向 / V受身", description: "Thể khả năng 読める, thể ý chí 読もう, bị động 読まれる" },
  { symbol: "V未然形", description: "Gốc trước ない, ví dụ 読む → 読ま" },
  { symbol: "場所 / 時 / 人 / 数量", description: "Địa điểm / thời gian / người / số lượng" },
  { symbol: "+ / 〜", description: "Ghép thành phần hoặc vị trí điền nội dung" },
  { symbol: "/", description: "Các phương án khác nhau" },
];

export const GRAMMAR_NOTATION_NOTE =
  "Khi nối mệnh đề hãy lưu ý dạng của danh từ, tính từ đuôi な và các động từ bất quy tắc. Đối chiếu với ví dụ. Chẳng hạn 雨だそうだ là “nghe nói trời mưa”, còn 雨のようだ là “có vẻ trời mưa”.";

export const GRAMMAR_SOURCES = [
  { name: "日本語NET", url: "https://nihongokyoshi-net.com/jlpt-grammars/" },
  { name: "JLPT Sensei", url: "https://jlptsensei.com/complete-jlpt-grammar-list/" },
  { name: "Hướng dẫn của JLPT", url: "https://www.jlpt.jp/e/reference/pdf/guidebook_s_e.pdf#page=10" },
] as const;

export const LEVEL_DESCRIPTIONS: Record<GrammarLevel, string> = {
  N5: "Nền tảng giao tiếp hằng ngày",
  N4: "Diễn đạt mạch lạc trong sinh hoạt",
  N3: "Kết nối hội thoại và bài đọc trung cấp",
  N2: "Lập luận, văn viết và công việc",
  N1: "Sắc thái tinh tế, học thuật và trang trọng",
};

export function parseGrammarLevel(value: string | null | undefined): GrammarLevel | null {
  if (!value) return null;
  const upper = value.trim().toUpperCase();
  return (GRAMMAR_LEVELS as readonly string[]).includes(upper) ? (upper as GrammarLevel) : null;
}

export function unitKey(level: GrammarLevel, unit: number) {
  return `${level}-${String(unit).padStart(2, "0")}`;
}

export function grammarUnitHref(level: GrammarLevel, unit: number) {
  return `/ngu-phap/${level.toLowerCase()}/${unit}`;
}

export function grammarPracticeHref(level: GrammarLevel, unit: number, id?: string, writing = true) {
  const params = new URLSearchParams();
  if (writing) params.set("mode", "viet");
  if (id) params.set("id", id);
  return grammarUnitHref(level, unit) + "/luyen" + (params.size ? "?" + params : "");
}

export function grammarFocusHref(
  level: GrammarLevel,
  unit: number,
  options?: { id?: string; mode?: "chua-nho" },
) {
  const base = `/ngu-phap/${level.toLowerCase()}/${unit}/hoc`;
  const params = new URLSearchParams();
  if (options?.id) params.set("id", options.id);
  if (options?.mode) params.set("chedo", options.mode);
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

export function grammarDetailHref(id: string) {
  return `/ngu-phap/mau/${encodeURIComponent(id)}`;
}

export function unitProgress(ids: readonly string[], progress: GrammarProgressMap) {
  let mastered = 0;
  let learning = 0;
  let favorites = 0;
  for (const id of ids) {
    const item = progress[id];
    if (!item) continue;
    if (item.status === "mastered") mastered++;
    else if (item.status === "learning") learning++;
    if (item.favorite) favorites++;
  }
  const total = ids.length;
  const percent = total > 0 ? Math.round((mastered / total) * 100) : 0;
  const state: "not_started" | "in_progress" | "completed" =
    total > 0 && mastered === total
      ? "completed"
      : mastered > 0 || learning > 0
        ? "in_progress"
        : "not_started";
  return { total, mastered, learning, unseen: total - mastered - learning, favorites, percent, state };
}

export function levelProgress(units: readonly GrammarUnitSummary[], progress: GrammarProgressMap) {
  let total = 0;
  let mastered = 0;
  let learning = 0;
  let favorites = 0;
  let completedUnits = 0;
  for (const u of units) {
    const stats = unitProgress(u.ids, progress);
    total += stats.total;
    mastered += stats.mastered;
    learning += stats.learning;
    favorites += stats.favorites;
    if (stats.state === "completed") completedUnits++;
  }
  return {
    total,
    mastered,
    learning,
    unseen: total - mastered - learning,
    favorites,
    completedUnits,
    totalUnits: units.length,
    percent: total > 0 ? Math.round((mastered / total) * 100) : 0,
  };
}

export function courseProgressStats(levels: readonly GrammarLevelSummary[], progress: GrammarProgressMap) {
  let total = 0;
  let mastered = 0;
  let learning = 0;
  let favorites = 0;
  let completedUnits = 0;
  let totalUnits = 0;
  for (const lv of levels) {
    const stats = levelProgress(lv.units, progress);
    total += stats.total;
    mastered += stats.mastered;
    learning += stats.learning;
    favorites += stats.favorites;
    completedUnits += stats.completedUnits;
    totalUnits += stats.totalUnits;
  }
  return {
    total,
    mastered,
    learning,
    unseen: total - mastered - learning,
    favorites,
    completedUnits,
    totalUnits,
    percent: total > 0 ? Math.round((mastered / total) * 100) : 0,
  };
}
