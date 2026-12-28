import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { capacity } from "./model";
import type { Config, Question, Reply, Request, Review, Word } from "./model";
import type { Pool } from "./pool";

type Ticket = {
  config: Config; nonce: string; run?:string; expires: number; revision: string;
  index: number; hints: number; missed?: number[]; focus?: number[];
};
type Context = { secret: string; owner: string };
const mac = (ctx: Context, value: string) => createHmac("sha256", ctx.secret)
  .update("hanami-deck-quiz-v1:" + ctx.owner + ":" + value).digest("base64url");

function seal(ctx: Context, state: Ticket) {
  const body = Buffer.from(JSON.stringify(state)).toString("base64url");
  return body + "." + mac(ctx, "ticket:" + body);
}

export function readTicket(ctx: Context, ticket: string, now: number): Ticket | null {
  const [body, signature, ...rest] = ticket.split(".");
  if (rest.length || !body || !signature) return null;
  const expected = Buffer.from(mac(ctx, "ticket:" + body));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  const value: Ticket = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  return value.expires > now ? value : null;
}

function shuffle<T>(items: T[], seed: string) {
  const copy = items.slice();
  let bytes = Buffer.alloc(0);
  for (let i = copy.length - 1; i > 0; i--) {
    if (!bytes.length) bytes = createHash("sha256").update(seed + ":" + i).digest();
    const j = bytes.readUInt32BE() % (i + 1);
    bytes = bytes.subarray(4);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function grade(kind: Config["kind"], selected: number[], correct: number[], hints: number, readings: string[]): Review | null {
  const pairs = kind === "pairs";
  if (pairs ? selected.length !== 4 : selected.length > (kind === "multi" ? 4 : 1) || selected.includes(-1)) return null;
  const used = selected.filter(i => i >= 0);
  if (new Set(used).size !== used.length) return null;
  const right = pairs ? correct.every((target, i) => selected[i] === target)
    : used.length === correct.length && correct.every(i => used.includes(i));
  return { selected, correct, right, blank: !used.length, hints, readings };
}

export function question(ctx: Context, state: Pick<Ticket, "config" | "nonce" | "index">, pool: Pool) {
  const { config, index, nonce } = state;
  const seed = mac(ctx, "shuffle:" + nonce);
  const turn = seed + ":" + index;
  let targets: Word[], choices: Word[];
  if (config.kind === "pairs") {
    targets = shuffle(pool.words, seed).slice(index * 4, index * 4 + 4);
    choices = shuffle(targets, turn);
    if (choices.every((word, i) => word === targets[i])) choices.push(choices.shift()!);
  } else {
    const order = shuffle(pool.groups.flat(), seed);
    const primary = order[index];
    const group = order.filter(w => w.pos === primary.pos);
    // Use a cycle so a multi-select question cannot recur with its two prompts reversed.
    const second = group[(group.indexOf(primary) + 1) % group.length];
    const others = group.filter(w => w !== primary && w !== second);
    const options = [primary, second, ...shuffle(others, turn + ":others").slice(0, 2)];
    targets = options.slice(0, config.kind === "multi" ? 2 : 1);
    choices = shuffle(options, turn + ":answers");
  }
  const ja = config.direction === "ja";
  const item: Question = {
    prompts: targets.map(t => ja ? t.ja : t.vi),
    options: choices.map(t => ja ? t.vi : t.ja),
  };
  return { item, correct: targets.map(t => choices.indexOf(t)), readings: targets.map(t => t.kana) };
}

// The ticket contains only progress and source metadata. Rebuild the same
// question server-side on each step, without shipping a solution or note IDs.
export function play(ctx: Context, input: Request, pool: Pool, now = Date.now()): Reply {
  const revision = mac(ctx, "words:" + JSON.stringify(pool.words));
  const state: Ticket | null = input.action === "start"
    ? { config: input.config, nonce: randomUUID(), run:randomUUID(), expires: now + 60 * 60_000, revision, index: 0, hints: 0 }
    : readTicket(ctx, input.ticket, now);
  if (!state || state.revision !== revision) return { error: "Bộ thẻ đã đổi hoặc lượt luyện đã hết hạn. Hãy tạo bài mới." };
  const { config, index } = state;
  const max = capacity({pairs:pool.words.length,choices:pool.groups.flat().length},config.kind);
  if (!Number.isSafeInteger(config.count) || config.count < 1 || config.count > max) return { error: "Bộ này chưa đủ từ phù hợp. Hãy giảm số câu hoặc chọn bộ khác." };
  function getQuestion(step: Ticket) {
    const at = step.focus?.[step.index] ?? step.index;
    return question(ctx, { ...step, index: at }, pool);
  }
  function show(step: Ticket) {
    const { item, correct } = getQuestion(step);
    const chars = Array.from(item.options[correct[0]]);
    const clues = step.hints === 0 ? [] : [String(chars.length)];
    if (step.hints === 2) {
      // For one character, rule out a distractor instead of revealing the answer.
      const distractor = item.options.find((_, i) =>
        config.kind === "pairs" ? i !== correct[0] : !correct.includes(i));
      clues.push(chars.length > 1 ? chars[0] : distractor!);
    }
    return { ticket: seal(ctx, step.expires - now < 30 * 60_000 ? { ...step, expires: now + 60 * 60_000 } : step), number: step.index + 1, total: step.config.count, question: item, clues };
  }
  if (input.action === "hint") {
    if (!config.guided || state.hints >= 2) return { error: "Không còn gợi ý cho câu này." };
    return show({ ...state, hints: state.hints + 1 });
  }
  if (input.action === "start") return show(state);
  const { correct, readings } = getQuestion(state);
  const review = grade(config.kind, input.selected, correct, state.hints, readings);
  if (!review) return { error: "Lựa chọn không hợp lệ. Hãy thử lại." };
  const missed = state.missed ?? [];
  if (!review.right) missed.push(state.focus?.[index] ?? index);
  if (index + 1 < config.count) return { review, next: show({ ...state, index: index+1, hints:0, missed }) };
  if (!missed.length) return { review };
  return { review, retry:show({ ...state, run:randomUUID(), index:0, hints:0, focus:missed, missed:[], config:{...config,count:missed.length} }) };
}
