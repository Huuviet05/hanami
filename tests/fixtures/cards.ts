import { randomUUID } from "node:crypto";
import type { Note, ReviewEvent, History, Library, PresetCommand } from "../../src/features/cards/model";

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
  const presets: Library["presets"] = [];
  const log: History = [];
  const practiceNotes: Note[] = [];
  let version = 0;
  const oldDue = () => result && Date.parse(String(result.due_at)) <= Date.now();
  const writes: Record<string, unknown>[] = [];
  let lastUndo: { result: unknown } | null = null;
  const revision = () => String(presets.length).padStart(64, "0");
  let result: Record<string, unknown> | undefined;
  const directions = new Set<string>();
  const events: string[] = [];
  function rpc(path: string, p: Input) {
    switch (path) {
      case "/rest/v1/rpc/deck_library":
        return { ...settings, presets, collection: revision(), revision: revision(), as_of: "2026-12-25T12:00:00Z",
          decks: [{ ...deck, preset_id: presets.at(-1)?.id }], notes: practiceNotes.length ? practiceNotes : directions.size ? [note] : [] };
      case "/rest/v1/rpc/manage_notes": {
        const cmd = p as unknown as Record<string, unknown>;
        writes.push(cmd);
        return { added: Array.isArray(cmd.rows) ? cmd.rows.length : 1, changed: Array.isArray(cmd.ids) ? cmd.ids.length : 0, skipped: 0 };
      }
      case "/rest/v1/rpc/save_review_preset": {
        const command = p as unknown as PresetCommand;
        if (command.revision !== revision()) return { conflict: "revision" };
        if (command.action === "create") presets.push({ ...command, id: randomUUID(), version: 1 });
        return { id: presets.at(-1)?.id };
      }
      case "/rest/v1/rpc/card_history":
        return log;
      case "/rest/v1/rpc/undo_review": {
        if (!result) return lastUndo ?? { conflict: "version" };
        log[0].can_undo = false;
        log[0].undone = true;
        result = undefined;
        lastUndo = { result: { ...p, version: ++version, state: "new", due_at: card.due_at } };
        return lastUndo;
      }
      case "/rest/v1/rpc/save_note": {
        const duplicate = !("id" in p) && p.directions.some((d) => directions.has(d));
        if (!duplicate) p.directions.forEach((d) => directions.add(d));
        return { id: note.id, duplicate, added: duplicate ? 0 : 1 };
      }
      case "/rest/v1/rpc/review_queue": {
        const cards = result && !oldDue() ? [] : [{ ...card, version, state: result?.state ?? "new", front: note.surface, deck: deck.name }];
        return {
          ...settings,
          cards,
          total: cards.length,
          server_now: new Date().toISOString(),
          new: result ? 0 : cards.length,
          learning: result ? cards.length : 0,
          waiting: result ? 0 : cards.length,
          used: result ? 1 : 0,
          next: result?.due_at ?? null,
        };
      }
      case "/rest/v1/rpc/review_step": {
        if (!p.event_id) return { answer: note, at: new Date().toISOString(), due_at: card.due_at, schedule: null };
        if (result) return { result };
        const preset = presets.at(-1);
        if (!p.change) return { at: new Date().toISOString(), due_at: card.due_at, schedule: null,
          preset: preset && { ...preset, deck_id: deck.id } };
        events.push(p.event_id);
        result = {
          card_id: card.id,
          version: ++version,
          event_id: p.event_id,
          state: p.change.state,
          due_at: p.change.after.due,
        };
        log.unshift({ event_id: p.event_id, version, rating: p.rating, at: "2026-12-25T12:00:00Z",
          before_due: card.due_at, due: p.change.after.due, retention: preset?.retention ?? 90,
          preset_version: preset?.version ?? 0, can_undo: true, undone: false });
        return { result };
      }
    }
  }
  function seedPractice() {
    for (let i = 0; i < 10; i++) practiceNotes.push({
      ...note, id: randomUUID(), surface: note.surface + (i + 1),
      cards: [{ ...card, id: randomUUID() }],
    });
  }
  return { events, directions, rpc, seedPractice, writes };
}
