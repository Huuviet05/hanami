import { randomUUID } from "node:crypto";
import type { Note, ReviewEvent } from "../../src/features/cards/model";

const deck = { id: randomUUID(), name: "Từ đã lưu", archived: false, is_default: true };
const card = {
  id: randomUUID(),
  version: 0,
  state: "new",
  direction: "ja",
  due_at: "2026-12-20T00:00:00Z",
} as const;
const note: Note = {
  surface: "水",
  reading: "みず",
  gloss: "nước",
  examples: [{ ja: "水を飲みます。", vi: "Tôi uống nước." }],
  cards: [card],
  id: randomUUID(),
  deck: deck.id,
  source: "TEST",
  question_sources: [],
};
const settings = { timezone: "Asia/Ho_Chi_Minh", limit: 10 };
type Input = ReviewEvent & { change?: { after: { due: string }; state: string }; directions: string[] };

export function cardFixture() {
  let result: Record<string, unknown> | undefined;
  const directions = new Set<string>();
  const events: string[] = [];
  function rpc(path: string, p: Input) {
    switch (path) {
      case "/rest/v1/rpc/deck_library":
        return { ...settings, decks: [deck], notes: directions.size ? [note] : [] };
      case "/rest/v1/rpc/save_note": {
        const duplicate = !("id" in p) && p.directions.some((d) => directions.has(d));
        if (!duplicate) p.directions.forEach((d) => directions.add(d));
        return { id: note.id, duplicate, added: duplicate ? 0 : 1 };
      }
      case "/rest/v1/rpc/review_queue": {
        const cards = result ? [] : [{ ...card, front: note.surface, deck: deck.name }];
        return {
          ...settings,
          cards,
          total: cards.length,
          new: cards.length,
          waiting: cards.length,
          used: result ? 1 : 0,
          next: result?.due_at ?? null,
        };
      }
      case "/rest/v1/rpc/review_step": {
        if (!p.event_id) return { answer: note };
        if (result) return { result };
        if (!p.change) return { at: "2026-12-25T12:00:00Z", due_at: card.due_at, schedule: null };
        events.push(p.event_id);
        result = {
          card_id: card.id,
          version: 1,
          event_id: p.event_id,
          state: p.change.state,
          due_at: p.change.after.due,
        };
        return { result };
      }
    }
  }
  return { events, directions, rpc };
}
