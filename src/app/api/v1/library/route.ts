import { createHash } from "node:crypto";
import { session } from "@/features/account/session";
import { accepts } from "@/features/cards/request";
import { command, uploadInfo } from "@/features/private-library/model";
import { checkTrack, partBytes } from "@/features/private-library/captions";
import { inspectMedia } from "@/features/private-library/inspect";
import { library, part, removeSource, type Member } from "@/features/private-library/repository";

export const maxDuration = 120;
const send = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

async function finish(user: Member, id: string, declared: number) {
  const info = uploadInfo.safeParse(await library(user, { action: "upload", id }));
  if (!info.success) return send({ error: "unavailable" }, 404);
  const { kind, bytes, fingerprint } = info.data;
  let duration = declared;
  if (kind !== "text") {
    const data = Buffer.alloc(bytes);
    let cursor = 0;
    async function read() {
      while (cursor * partBytes < bytes) {
        const i = cursor++;
        const chunk = await part(user, id, i);
        if (chunk.length !== Math.min(partBytes, bytes - i * partBytes)) throw Error();
        data.set(chunk, i * partBytes);
      }
    }
    await Promise.all([read(), read(), read()]);
    if (createHash("sha256").update(data).digest("hex") !== fingerprint) throw Error();
    duration = await inspectMedia(data, kind);
  }
  const result = await library(user, { action: "finish", id, duration });
  return result ? send(result) : send({ error: "unavailable" }, 404);
}

export async function POST(req: Request) {
  if (!accepts(req)) return send(null, 403);
  const user = await session();
  if (!user) return send(null, 401);
  if (Number(req.headers.get("content-length")) > 3000000) return send(null, 413);
  const parsed = command.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return send({ error: "invalid" }, 400);
  const cmd = parsed.data;
  try {
    if (cmd.action === "begin") {
      checkTrack(cmd.cues, cmd.duration);
      if ((cmd.kind === "text") !== (cmd.bytes === 0)) return send({ error: "invalid" }, 400);
    }
    if (cmd.action === "edit") checkTrack(cmd.cues, 1800000);
    if (cmd.action === "delete" || cmd.action === "cancel") {
      await removeSource(user, cmd.id, cmd.action);
      return send({ ok: true });
    }
    if (cmd.action === "finish") return await finish(user, cmd.id, cmd.duration);
    const result = await library(user, cmd);
    if (!result) return send({ error: "unavailable" }, 404);
    return send(result, typeof result === "object" && "error" in result ? 409 : 200);
  } catch {
    if (cmd.action === "finish") {
      await library(user, {
        action: "fail",
        id: cmd.id,
        failure: "Kiểm tra loại tệp, thời lượng, mốc cuối và tải lại tệp gốc.",
      }).catch(() => {});
    }
    return send({ error: "invalid" }, 422);
  }
}
