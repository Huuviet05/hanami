import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { maxDuration } from "./captions";
import { maxParts } from "./video-parts";

const continuation = z.object({
  title: z.string().min(1).max(140),
  duration: z.int().positive().max(maxDuration),
  index: z
    .int()
    .min(1)
    .max(maxParts - 1),
  context: z.array(z.tuple([z.string().max(100), z.string().max(140)])).max(3),
});
export type Continuation = z.infer<typeof continuation>;

function sign(value: string, account: string, id: string, secret: string) {
  return createHmac("sha256", secret).update(["hanami-youtube-v1", account, id, value].join(":")).digest();
}

// Only carry metadata and a few public lines already returned to this account.
// The client cannot change the prompt, clip boundaries or model via this cursor.
export function issuePart(info: Continuation, account: string, id: string, secret: string) {
  const data = Buffer.from(JSON.stringify({ ...continuation.parse(info), expires: Date.now() + 15 * 60_000 })).toString(
    "base64url",
  );
  return data + "." + sign(data, account, id, secret).toString("base64url");
}

export function readPart(token: string, account: string, id: string, secret: string) {
  const [data, mac] = token.split(".");
  if (!data || !mac || !/^[\w-]+\.[\w-]{43}$/.test(token)) return null;
  const digest = sign(data, account, id, secret).toString("base64url");
  if (!timingSafeEqual(Buffer.from(mac), Buffer.from(digest))) return null;
  const body = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
  if (body.expires <= Date.now()) return null;
  return continuation.parse(body);
}
