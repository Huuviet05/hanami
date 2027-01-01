import "server-only";
import rawEntries from "../../../seed/Bo-ngu-phap-JLPT-N5-N1/jlpt-grammar-n5-n1.json";
import { unitKey, type GrammarEntry, type GrammarLevel, type GrammarUnitSummary } from "./model";
import {
  buildGrammarCatalog,
  findRelatedLessons,
  searchGrammarInCatalog,
  type GrammarSearchParams,
} from "./catalog";

export const grammarCatalog = buildGrammarCatalog(rawEntries);
export { findRelatedLessons, type GrammarSearchParams };

export function getGrammarEntry(id: string): GrammarEntry | null {
  return grammarCatalog.byId.get(id) ?? null;
}

export function getUnitEntries(level: GrammarLevel, unit: number): GrammarEntry[] {
  return grammarCatalog.entriesByUnit.get(unitKey(level, unit)) ?? [];
}

export function getUnitSummary(level: GrammarLevel, unit: number): GrammarUnitSummary | null {
  return grammarCatalog.unitMeta.get(unitKey(level, unit)) ?? null;
}

export function getAdjacentUnits(level: GrammarLevel, unit: number) {
  const idx = grammarCatalog.unitIndexByKey.get(unitKey(level, unit));
  if (idx === undefined) return { prev: null, next: null };
  return {
    prev: idx > 0 ? grammarCatalog.orderedUnits[idx - 1]! : null,
    next: idx + 1 < grammarCatalog.orderedUnits.length ? grammarCatalog.orderedUnits[idx + 1]! : null,
  };
}

export function getAdjacentEntries(id: string) {
  const idx = grammarCatalog.indexById.get(id);
  if (idx === undefined) return { prev: null, next: null };
  return {
    prev: idx > 0 ? grammarCatalog.entries[idx - 1]! : null,
    next: idx + 1 < grammarCatalog.entries.length ? grammarCatalog.entries[idx + 1]! : null,
  };
}

export function searchGrammar(params: GrammarSearchParams) {
  return searchGrammarInCatalog(grammarCatalog, params);
}
