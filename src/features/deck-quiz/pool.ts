import type { Library } from "../cards/model";
import { branchIds, deckPath } from "../cards/tree";
import type { Term, Unit } from "../word-sets/course";
import type { Source, Word } from "./model";
import parts from "./parts.json" with { type: "json" };

const classes = new Map(Object.entries(parts).flatMap(([key, ids]) => ids.map(id => [id, key] as const)));
const tags: Record<string, string> = {
  "danh từ": "noun", noun: "noun", 名詞: "noun",
  "động từ": "verb", verb: "verb", 動詞: "verb",
  "tính từ": "adj", adjective: "adj", adj: "adj", 形容詞: "adj",
  "phó từ": "adv", "trạng từ": "adv", adverb: "adv", adv: "adv", 副詞: "adv",
};
const fold = (s: string) => s.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
const keys = (s: string) => fold(s).replace(/\([^)]*\)/g, "").split(/[,;\/、・，\n]|\s+hoặc\s+/)
  .map(value => value.trim().replace(/[.!?。]+$/, "")).filter(Boolean);

// Keep one representative of shared spellings, readings or meanings, including
// aliases such as "bạn, bạn bè". Never pair ambiguous alternatives in one run.
export function preparePool(input: Word[]) {
  const seen = new Set<string>();
  const words: Word[] = [];
  const byPart = new Map<string, Word[]>();
  for (const item of input) {
    const word = { ...item, ja: item.ja.trim(), vi: item.vi.trim(), kana: item.kana.trim() };
    const spellings = keys(word.ja), glosses = keys(word.vi);
    if (!spellings.length || !glosses.length || !/[ぁ-ヿ一-龯々]/u.test(word.ja) ||
        word.ja.length > 42 || word.vi.length > 120 || /[〜～…]|\{\{/.test(word.ja)) continue;
    const identities = [...spellings, ...keys(word.kana)].map(s => "ja:" + s)
      .concat(glosses.map(s => "vi:" + s));
    const overlaps = identities.some(id => seen.has(id));
    for (const id of identities) seen.add(id);
    if (overlaps) continue;
    words.push(word);
    if (word.pos) {
      if (!byPart.has(word.pos)) byPart.set(word.pos, []);
      byPart.get(word.pos)!.push(word);
    }
  }
  const groups = [...byPart.values()].filter(group => group.length >= 4);
  return { words, groups };
}
export type Pool = ReturnType<typeof preparePool>;

export function describe(pool: Pool, id: string, name: string, group: string): Source {
  return { id, name, group, choices: pool.groups.reduce((n, items) => n + items.length, 0), pairs: pool.words.length };
}

type Course = { contents: Unit[]; wordsFor: (u: Unit) => Term[] };
export function coursePools(course: Course) {
  const lookup = new Map<string, Set<string>>();
  const units = new Map<string, { pool: Pool; source: Source }>();
  for (const unit of course.contents) {
    const input = course.wordsFor(unit).map(t => {
      const pos = classes.get(t.id);
      if (pos) for (const form of [t.word, t.dictionary_form]) {
        if (!form) continue;
        const key = fold(form);
        if (!lookup.has(key)) lookup.set(key, new Set());
        lookup.get(key)!.add(pos);
      }
      return { ja: t.word, vi: t.meaning_vi, kana: t.kana, pos };
    });
    const pool = preparePool(input);
    const id = unit.level + "-" + unit.unit;
    units.set(id, { pool, source: describe(pool, id, String(unit.unit).padStart(2, "0") + " · " + unit.title_vi, unit.level) });
  }
  return { units, lookup };
}

export function personalPool(lib: Library, id: string, lookup: Map<string, Set<string>>) {
  const active = lib.decks.filter(d => !d.archived);
  const root = active.find(d => d.id === id);
  if (!root) return;
  const scope = root.is_inbox ? new Set([id]) : branchIds(active, id);
  const input: Word[] = [];
  for (const note of lib.notes) {
    if (!scope.has(note.deck) || note.source_removed || (note.kind && note.kind !== "basic") ||
        !note.cards.some(card => !card.trashed && !card.suspended)) continue;
    const explicit = (note.tags ?? []).map(fold).filter(t => Object.hasOwn(tags, t)).map(t => tags[t]);
    const inferred = lookup.get(fold(note.surface));
    const pos = explicit.length ? new Set(explicit) : inferred;
    input.push({ ja: note.surface, vi: note.gloss, kana: note.reading, pos: pos?.size === 1 ? [...pos][0] : undefined });
  }
  const pool = preparePool(input.sort((a, b) => a.ja.localeCompare(b.ja, "ja") || a.vi.localeCompare(b.vi, "vi")));
  return { pool, source: describe(pool, id, deckPath(active, id), "personal") };
}
