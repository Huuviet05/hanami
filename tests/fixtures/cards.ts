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
  const tree: Library["decks"] = [];
  let hidden = false;
  let extra:Note[]=[];
  let removed=false;
  function seedTree(multiple=false){
    const parent = randomUUID();
    tree.push({...deck,parent_id:null,is_inbox:true,name:"Chưa phân bộ"},
      {id:parent,name:"Hội thoại",archived:false,is_default:false,parent_id:null},
      {id:randomUUID(),name:"Chào hỏi",archived:false,is_default:false,parent_id:parent});
    hidden=true;
    if(multiple)extra=["雨","川","木"].map((surface,i)=>({...note,surface,id:randomUUID(),deck:i===2?tree[1].id:deck.id,cards:[{...card,id:randomUUID(),trashed:true}]}));
  }
  const presets: Library["presets"] = [];
  const log: History = [];
  const practiceNotes: Note[] = [];
  let sharedMode = false;
  let sharedGraded = false;
  let sharedNote: Note | null = null;
  let sharedCardId = "";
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
      case "/rest/v1/rpc/deck_overview":
        return {collection:revision(),remaining:2,as_of:new Date().toISOString(),
          decks:tree.map((d,i)=>({...d,fresh:i===2?4:0,due:i===2?1:0,learning:0,upcoming:null}))};
      case "/rest/v1/rpc/change_deck": {
        const cmd = p as unknown as {action:string;name:string;parent?:string};
        if(cmd.action!=="create")return;
        const id=randomUUID();
        tree.push({id,name:cmd.name,archived:false,is_default:false,parent_id:cmd.parent??null});
        return {id};
      }
      case "/rest/v1/rpc/deck_library":
        if(tree.length)return {...settings,decks:tree,collection:revision(),notes:[...(removed?[]:[{...note,cards:[{...card,trashed:hidden}]}]),...extra]};
        if (sharedMode) {
          return { ...settings, presets, collection: revision(), revision: revision(), as_of: "2026-12-25T12:00:00Z",
            decks: [{ ...deck, preset_id: presets.at(-1)?.id }], notes: sharedNote ? [sharedNote] : [] };
        }
        return { ...settings, presets, collection: revision(), revision: revision(), as_of: "2026-12-25T12:00:00Z",
          decks: [{ ...deck, preset_id: presets.at(-1)?.id }], notes: practiceNotes.length ? practiceNotes : directions.size ? [note] : [] };
      case "/rest/v1/rpc/subtitle_clip":
        writes.push(p as unknown as Record<string, unknown>);
        return { id: note.id, added: true };
      case "/rest/v1/rpc/purge_trashed_cards":{
        const cmd=p as unknown as {scope:string;count:number;deck?:string;card?:string};
        writes.push({action:"purge",scope:cmd.scope,count:cmd.count});
        if(cmd.card===card.id||cmd.scope==="account"||cmd.deck===deck.id)removed=true;
        extra=extra.filter(n=>cmd.scope==="single"?cmd.card!==n.cards[0].id:cmd.scope==="deck"&&n.deck!==cmd.deck);
        return {changed:cmd.count};
      }
      case "/rest/v1/rpc/manage_notes": {
        const cmd = p as unknown as Record<string, unknown>;
        writes.push(cmd);
        if(tree.length&&cmd.action==="recover"&&cmd.id===card.id){hidden=false;return {changed:1}}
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
        if (sharedMode) {
          const cards = !sharedNote || sharedGraded
            ? []
            : [{ id: sharedCardId, version, state: "new", direction: sharedNote.cards[0].direction, due_at: card.due_at, front: sharedNote.surface, deck: deck.name }];
          return { ...settings, cards, total: cards.length, server_now: new Date().toISOString(), new: cards.length, learning: 0, waiting: cards.length, used: sharedGraded ? 1 : 0, next: result?.due_at ?? null };
        }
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
        if (sharedMode && sharedNote) {
          if (!p.event_id) return { answer: sharedNote, at: new Date().toISOString(), due_at: card.due_at, schedule: null };
          if (result) return { result };
          if (!p.change) return { at: new Date().toISOString(), due_at: card.due_at, schedule: null };
          sharedGraded = true;
          result = { card_id: sharedCardId, version: ++version, event_id: p.event_id, state: p.change.state, due_at: p.change.after.due };
          return { result };
        }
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
  function seedQuiz() {
    for (const [surface, reading, gloss] of [["水","みず","nước"],["火","ひ","lửa"],["山","やま","núi"],["川","かわ","sông"]]) {
      practiceNotes.push({ ...note, id: randomUUID(), surface, reading, gloss, tags:["noun"], cards:[{ ...card, id:randomUUID() }] });
    }
  }
  function seedPractice() {
    for (let i = 0; i < 10; i++) practiceNotes.push({
      ...note, id: randomUUID(), surface: note.surface + (i + 1),
      cards: [{ ...card, id: randomUUID() }],
    });
  }
  function enableSharedMode() {
    sharedMode = true;
    sharedNote = null;
    sharedGraded = false;
    result = undefined;
    version = 0;
  }
  function addShared(id: string, entry: { surface: string; reading: string; gloss: string; examples: { ja: string; vi: string }[]; directions: string[] }) {
    sharedCardId = randomUUID();
    sharedNote = {
      id,
      deck: deck.id,
      source: "Hanami kiểm thử",
      question_sources: [],
      surface: entry.surface,
      reading: entry.reading,
      gloss: entry.gloss,
      examples: entry.examples,
      cards: entry.directions.map((d, idx) => ({
        id: idx === 0 ? sharedCardId : randomUUID(),
        direction: d === "vi" ? "vi" : "ja",
        state: "new" as const,
        version,
        due_at: card.due_at,
      })),
    };
  }
  return { events, directions, rpc, seedTree, seedQuiz, seedPractice, writes, enableSharedMode, addShared };
}
