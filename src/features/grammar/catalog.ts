import { z } from "zod";
import { annotateGrammar } from "./annotations";
import { connectContrasts } from "./contrasts";
import { normalizeJa, stripVietnameseDiacritics } from "../content/shared/text";
import {
  GRAMMAR_LEVELS,
  grammarEntrySchema,
  unitKey,
  type GrammarEntry,
  type GrammarLevel,
  type GrammarLevelSummary,
  type GrammarUnitSummary,
} from "./model";

const levelOrder: Record<GrammarLevel, number> = {
  N5: 0,
  N4: 1,
  N3: 2,
  N2: 3,
  N1: 4,
};

type SearchRecord = {
  entry: GrammarEntry;
  idLower: string;
  sttStr: string;
  sttUnitStr: string;
  structureNorm: string;
  meaningNorm: string;
  meaningFolded: string;
  exampleJaNorm: string;
  exampleViNorm: string;
  exampleViFolded: string;
  unitTitleNorm: string;
  unitTitleFolded: string;
  unitLabel: string;
};

export function buildGrammarCatalog(raw: unknown) {
  const parsed = z.array(grammarEntrySchema).parse(raw);
  const seenIds = new Set<string>();
  for (const row of parsed) {
    if (seenIds.has(row.id)) {
      throw new Error(`Trùng mã ngữ pháp trong dữ liệu nguồn: ${row.id}`);
    }
    seenIds.add(row.id);
  }

  const entries = parsed.map(annotateGrammar).sort(
    (a, b) => levelOrder[a.level] - levelOrder[b.level] || a.stt - b.stt || a.stt_unit - b.stt_unit,
  );

  const byId = new Map<string, GrammarEntry>();
  const indexById = new Map<string, number>();
  const entriesByUnit = new Map<string, GrammarEntry[]>();
  const unitMeta = new Map<string, GrammarUnitSummary>();

  entries.forEach((entry, idx) => {
    byId.set(entry.id, entry);
    indexById.set(entry.id, idx);
    const key = unitKey(entry.level, entry.unit);
    let list = entriesByUnit.get(key);
    if (!list) {
      list = [];
      entriesByUnit.set(key, list);
    }
    list.push(entry);

    const existing = unitMeta.get(key);
    if (!existing) {
      unitMeta.set(key, {
        key,
        level: entry.level,
        unit: entry.unit,
        unit_title_vi: entry.unit_title_vi,
        count: 1,
        stt_start: entry.stt,
        stt_end: entry.stt,
        ids: [entry.id],
      });
    } else {
      existing.count++;
      existing.stt_start = Math.min(existing.stt_start, entry.stt);
      existing.stt_end = Math.max(existing.stt_end, entry.stt);
      existing.ids.push(entry.id);
    }
  });

  const levels: GrammarLevelSummary[] = GRAMMAR_LEVELS.map((level) => {
    const units = [...unitMeta.values()]
      .filter((u) => u.level === level)
      .sort((a, b) => a.unit - b.unit);
    const count = units.reduce((sum, u) => sum + u.count, 0);
    return { level, count, unit_count: units.length, units };
  });

  connectContrasts(byId);
  const orderedUnits = levels.flatMap((lv) => lv.units);
  const unitIndexByKey = new Map(orderedUnits.map((u, i) => [u.key, i]));

  const searchIndex: SearchRecord[] = entries.map((entry) => ({
    entry,
    idLower: entry.id.toLowerCase(),
    sttStr: String(entry.stt),
    sttUnitStr: String(entry.stt_unit),
    structureNorm: normalizeJa(entry.structure),
    meaningNorm: normalizeJa(entry.meaning_vi),
    meaningFolded: stripVietnameseDiacritics(entry.meaning_vi),
    exampleJaNorm: normalizeJa(entry.example_ja),
    exampleViNorm: normalizeJa(entry.example_vi),
    exampleViFolded: stripVietnameseDiacritics(entry.example_vi),
    unitTitleNorm: normalizeJa(entry.unit_title_vi),
    unitTitleFolded: stripVietnameseDiacritics(entry.unit_title_vi),
    unitLabel: `unit ${entry.unit} unit ${String(entry.unit).padStart(2, "0")}`,
  }));

  return {
    entries,
    levels,
    orderedUnits,
    totalCount: entries.length,
    totalUnits: orderedUnits.length,
    byId,
    indexById,
    entriesByUnit,
    unitMeta,
    unitIndexByKey,
    searchIndex,
  };
}

export type GrammarCatalog = ReturnType<typeof buildGrammarCatalog>;

export type GrammarSearchParams = {
  q?: string;
  level?: GrammarLevel | null;
  unit?: number | null;
  ids?: string[] | null;
  page?: number;
  limit?: number;
};

export function searchGrammarInCatalog(catalog: GrammarCatalog, params: GrammarSearchParams) {
  const rawQuery = (params.q ?? "").trim();
  const limit = Math.min(Math.max(1, params.limit ?? 20), 60);
  const idFilter = params.ids ? new Set(params.ids) : null;

  let candidates = catalog.searchIndex;
  if (params.level) {
    candidates = candidates.filter((r) => r.entry.level === params.level);
  }
  if (params.unit && params.unit > 0) {
    candidates = candidates.filter((r) => r.entry.unit === params.unit);
  }
  if (idFilter) {
    candidates = candidates.filter((r) => idFilter.has(r.entry.id));
  }

  let matched: GrammarEntry[];
  if (!rawQuery) {
    matched = candidates.map((r) => r.entry);
  } else {
    const qNorm = normalizeJa(rawQuery);
    const qFolded = stripVietnameseDiacritics(rawQuery);
    const numMatch = /^#?(\d{1,4})$/.exec(rawQuery);
    const numTarget = numMatch ? String(Number(numMatch[1])) : null;
    const isHashNum = rawQuery.startsWith("#") && numTarget !== null;

    const scored: { entry: GrammarEntry; rank: number; order: number }[] = [];
    for (let i = 0; i < candidates.length; i++) {
      const r = candidates[i]!;
      let rank = Infinity;

      if (r.idLower === qNorm) rank = Math.min(rank, 0);
      else if (r.idLower.includes(qNorm)) rank = Math.min(rank, 10);

      if (numTarget !== null) {
        if (r.sttStr === numTarget) rank = Math.min(rank, isHashNum ? 1 : 4);
        else if (!isHashNum && r.sttUnitStr === numTarget) rank = Math.min(rank, 18);
      }

      if (r.structureNorm === qNorm) rank = Math.min(rank, 2);
      else if (r.structureNorm.startsWith(qNorm)) rank = Math.min(rank, 6);
      else if (r.structureNorm.includes(qNorm)) rank = Math.min(rank, 12);

      if (r.meaningNorm.includes(qNorm)) rank = Math.min(rank, 14);
      else if (qFolded && r.meaningFolded.includes(qFolded)) rank = Math.min(rank, 16);

      if (r.unitTitleNorm.includes(qNorm) || r.unitLabel.includes(qFolded)) rank = Math.min(rank, 20);
      else if (qFolded && r.unitTitleFolded.includes(qFolded)) rank = Math.min(rank, 22);

      if (r.exampleJaNorm.includes(qNorm)) rank = Math.min(rank, 24);
      if (r.exampleViNorm.includes(qNorm)) rank = Math.min(rank, 26);
      else if (qFolded && r.exampleViFolded.includes(qFolded)) rank = Math.min(rank, 28);

      if (Number.isFinite(rank)) scored.push({ entry: r.entry, rank, order: i });
    }

    scored.sort((a, b) => a.rank - b.rank || a.order - b.order);
    matched = scored.map((s) => s.entry);
  }

  const total = matched.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(Math.max(1, params.page ?? 1), totalPages);
  const start = (page - 1) * limit;
  const items = matched.slice(start, start + limit);

  return {
    items,
    total,
    page,
    limit,
    total_pages: totalPages,
  };
}

function grammarCoreTokens(text: string): string[] {
  const cleaned = normalizeJa(text)
    .replace(/[a-z0-9+＋()（）「」・.,。、]/g, " ")
    .replace(/[～〜~]/g, " ")
    .replace(/[→←–—-]/g, " ");
  const parts = cleaned
    .split(/[/／\s]+/)
    .map((s) =>
      s.replace(/^(場所|時|人|数量|期間|時点|疑問詞|自動詞|他動詞|普通|常体|辞書|未然形|可能|意向|受身)+/, "").trim(),
    )
    .filter((s) => s.length >= 2 && /[\u3041-\u3096\u4e00-\u9faf]/.test(s));
  return [...new Set(parts)];
}

export function findRelatedLessons(
  entry: GrammarEntry,
  books: { code: string; title: string; grammar: { id: string; pattern: string; formula?: string }[] }[] | null,
) {
  if (!books?.length) return [];
  const targetTokens = grammarCoreTokens(entry.structure);
  if (!targetTokens.length) return [];
  const matched: { code: string; title: string; patternId: string; pattern: string }[] = [];
  for (const book of books) {
    for (const g of book.grammar) {
      const bookTokens = grammarCoreTokens(g.pattern);
      const hit = bookTokens.some((bt) =>
        targetTokens.some((tt) => tt === bt || (bt.length >= 3 && tt.includes(bt)) || (tt.length >= 3 && bt.includes(tt))),
      );
      if (hit) {
        matched.push({ code: book.code, title: book.title, patternId: g.id, pattern: g.pattern });
        break;
      }
    }
  }
  return matched;
}
