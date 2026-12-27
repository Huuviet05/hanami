import { branchIds } from "./tree";
import type { Library } from "./model";

export function deckFronts(data: Library, deckId: string) {
  if (!data.decks.some((d) => d.id === deckId && !d.archived)) return [];
  const included = branchIds(data.decks.filter(d => !d.archived), deckId);
  return data.notes.filter((n) => included.has(n.deck)).flatMap((n) => n.cards.flatMap((c) =>
    c.id && !c.suspended && !c.trashed && (n.kind !== "audio" || n.audio) ? [{
      id: c.id, direction: c.direction, kind: n.kind, audio: n.audio,
      front: n.kind === "cloze" ? n.cues?.[c.direction === "ja" ? 0 : 1] ?? "［…］" :
        n.kind === "audio" ? "Nghe câu" : n.kind === "image" ? "Xem ảnh" :
          c.direction === "ja" ? n.surface : n.gloss,
      due: c.due_at, state: c.state, version: c.version, forgotten: !!c.forgotten,
    }] : [],
  ));
}
export type Front = ReturnType<typeof deckFronts>[number];

export function practiceSet(data: Library, deckId: string, forgotten: boolean, tag?: string) {
  const pool = tag ? { ...data, notes: data.notes.filter((n) => n.tags?.includes(tag)) } : data;
  return deckFronts(pool, deckId).filter((c) => !forgotten || c.forgotten).slice(0, 10);
}

// Anchor on the profile's civil date. Increment calendar labels in UTC, even across DST changes.
export function forecast(cards: Front[], asOf: string, timezone: string, span: 7 | 30) {
  const key = new Intl.DateTimeFormat("sv-SE", {
    timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit",
  });
  const now = Date.parse(asOf);
  const today = Date.parse(key.format(now) + "T00:00:00Z");
  const days = Array.from({ length: span }, (_, i) => ({
    date: new Date(today + i * 86400000).toISOString().slice(0, 10), cards: [] as Front[],
  }));
  const overdue: Front[] = [];
  const index = new Map(days.map((day) => [day.date, day.cards]));
  for (const card of cards) {
    if (card.state === "new") continue;
    const at = Date.parse(card.due);
    if (at <= now) overdue.push(card);
    else index.get(key.format(at))?.push(card);
  }
  return { days, overdue };
}
