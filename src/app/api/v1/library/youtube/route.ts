import { videoMessages, type VideoIssue } from "@/features/private-library/video-errors";
import { settings } from "@/lib/supabase/client";
import { issuePart, readPart, type Continuation } from "@/features/private-library/video-token";
import { session } from "@/features/account/session";
import { accepts } from "@/features/cards/request";
import { list } from "@/features/private-library/repository";
import { videoOrigin } from "@/features/private-library/transcript";
import { generateVideo, VideoError, videoRequest } from "@/features/private-library/youtube";
import { reserveVideo, supportsFreeVideo } from "@/features/private-library/video-limit";

export const maxDuration = 180;
const send = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

const failure = (code: VideoIssue, status: number) => send({ code, error: videoMessages[code] }, status);

export async function POST(req: Request) {
  if (!accepts(req)) return send(null, 403);
  const user = await session();
  if (!user) return send(null, 401);
  if (Number(req.headers.get("content-length")) > 5000) return send(null, 413);
  const input = videoRequest.safeParse(await req.json().catch(() => null));
  if (!input.success) return send(null, 400);
  const { id, cursor } = input.data;
  const config = settings();
  if (!config) return send(null, 503);
  const next = cursor ? readPart(cursor, user.id, id, config.secret) : undefined;
  if (next === null) return failure("EXPIRED", 410);
  const signal = AbortSignal.any([req.signal, AbortSignal.timeout(165000)]);
  try {
    const sources = await list(user);
    const saved = sources.find((s) => s.kind === "text" && s.origin === videoOrigin(id) && s.state === "done");
    if (saved) return send({ existing: saved.id });
    if (sources.length >= 100) return failure("LIBRARY_FULL", 409);
    if (!supportsFreeVideo(req.headers.get("x-vercel-ip-country"), !!process.env.VERCEL))
      return failure("REGION", 451);
    signal.throwIfAborted();
    const release = reserveVideo(user.id, Date.now(), !!next);
    if (!release) return failure("LIMIT", 429);
    try {
      const data = await generateVideo(
        id,
        {
          youtube: process.env.HANAMI_YOUTUBE_KEY?.trim(),
          gemini: process.env.HANAMI_GEMINI_KEY?.trim(),
        },
        signal,
        next,
      );
      const context: Continuation["context"] = data.cues.slice(-3).map((c) => [c.ja.slice(0, 100), c.vi.slice(0, 140)]);
      return send({
        ...data,
        next:
          data.index + 1 < data.total
            ? issuePart(
                {
                  title: data.title,
                  duration: data.duration,
                  index: data.index + 1,
                  context,
                },
                user.id,
                id,
                config.secret,
              )
            : null,
      });
    } finally {
      release();
    }
  } catch (error) {
    if (error instanceof VideoError) return failure(error.code, error.status);
    return failure("GENERATE_FAILED", 503);
  }
}
