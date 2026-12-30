import { z } from "zod";
import { session } from "@/features/account/session";
import { settings } from "@/lib/supabase/client";
import { isSession, type Session } from "@/features/jlpt/session/cache";
import { sectionEdition } from "@/features/jlpt/session/errata";
import { catalog } from "@/features/jlpt/session/catalog";
import { rpc } from "@/features/jlpt/exam/repository";
import { storedBook } from "@/features/jlpt/session/storage";

const section = { account: z.uuid(), edition: z.literal([3, 4]).optional(), period: z.custom<Session>(isSession), subject: z.enum(["V","G","R","L"]) };
const sheet = { marks: z.array(z.int().min(0).max(4)).min(1).max(35), at: z.int().min(0).max(34) };
const input = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("open"), ...section }),
  z.strictObject({ action: z.literal("progress"), ...section }),
  z.strictObject({ action: z.literal("save"), ...section, ...sheet, revision: z.int().min(0).max(999999999) }),
  z.strictObject({ action: z.literal("submit"), ...section, ...sheet, revision: z.int().nonnegative().optional() }),
  z.strictObject({ action: z.literal("asset"), account: z.uuid(), name: z.string().regex(/^[a-f0-9]{16}\.(mp3|png)$/) }),
]);
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const reply = (status: number, body: unknown = {}) => Response.json(body, { status, headers });

export async function POST(request: Request) {
  const env = settings();
  if (!env) return reply(503);
  if (request.headers.get("origin") !== env.origin) return reply(403);
  if (!request.headers.get("content-type")?.startsWith("application/json") ||
      Number(request.headers.get("content-length")) > 2048) return reply(400);
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply(400);
  const command = parsed.data;
  try {
    const user = await session();
    if (!user) return reply(401);
    if (user.id !== command.account) return reply(403);
    if (command.action === "submit" || command.action === "asset") {
      const gate = await rpc(user, env, { op: "gate" });
      if (gate.error) return reply(403);
      if (isSession(gate.active)) {
        if (command.action === "submit" && gate.active === command.period) return reply(403);
        if (command.action === "asset") {
          const { rows } = await (await storedBook(env)).section(gate.active, "L");
          if (rows.some(row => row.sound === command.name || row.images?.includes(command.name))) return reply(403);
        }
      }
    }
    if (command.action === "asset") {
      // Storage rechecks the app session and release status on each read.
      const asset = await (await storedBook(env)).asset(command.name);
      return new Response(asset, { headers: { ...headers, "Content-Type": asset.type } });
    }
    const { period, subject } = command;
    // Do not grade an older tab against different text or a different star position.
    const edition = sectionEdition(period, subject);
    if (edition !== (command.edition ?? 1)) return reply(409);
    if ("marks" in command && (command.marks.length !== catalog[period][subject] ||
        command.at >= command.marks.length)) return reply(400);
    const payload = command.action === "save"
      ? { period, subject, at: command.at, marks: command.marks, revision: command.revision }
      : { period, subject };
    const { data, error } = await user.db.rpc("n3_progress", { payload: edition === 4 ? { ...payload, edition } : payload });
    if (error || !data || typeof data !== "object" || Array.isArray(data)) return reply(503);
    if (data.error === "denied") return reply(403);
    if (data.error === "conflict") return reply(409);
    if (data.error || typeof data.revision !== "number") return reply(400);
    if (command.action === "save") return reply(200, { revision: data.revision });
    if (command.action === "progress") return reply(200, data);
    // Older tabs may not yet send a revision. In either case, never grade
    // answers different from the latest saved sheet for this account.
    if (command.action === "submit") {
      const saved = data.revision === 0 ? command.marks.map(() => 0) : data.marks;
      if ((command.revision !== undefined && command.revision !== data.revision) ||
          !Array.isArray(saved) || saved.length !== command.marks.length ||
          command.marks.some((mark, i) => mark !== saved[i])) return reply(409);
    }
    const book = await storedBook(env, undefined, edition);
    const section = await book.section(period, subject);
    if (command.action === "open") return reply(200, { rows: section.rows, draft: data });
    if (command.marks.some((mark, i) => mark > section.rows[i].choices)) return reply(400);
    return reply(200, await section.submit());
  } catch { return reply(503); }
}
