import { session } from "@/features/account/session";
import { accepts } from "@/features/cards/request";
import { list } from "@/features/private-library/repository";
import { videoOrigin } from "@/features/private-library/transcript";
import { generateVideo, VideoError, videoRequest } from "@/features/private-library/youtube";
import { reserveVideo, supportsFreeVideo } from "@/features/private-library/video-limit";

export const maxDuration = 180;
const send = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(req: Request) {
  if (!accepts(req)) return send(null, 403);
  const user = await session();
  if (!user) return send(null, 401);
  if (Number(req.headers.get("content-length")) > 512) return send(null, 413);
  const input = videoRequest.safeParse(await req.json().catch(() => null));
  if (!input.success) return send(null, 400);
  const { id } = input.data;
  const signal = AbortSignal.any([req.signal, AbortSignal.timeout(165000)]);
  try {
    const sources = await list(user);
    const saved = sources.find((s) => s.kind === "text" && s.origin === videoOrigin(id) && s.state === "done");
    if (saved) return send({ existing: saved.id });
    if (sources.length >= 100) return send({ error: "Kho đã đầy. Xóa bớt nguồn trước khi nhập." }, 409);
    if (!supportsFreeVideo(req.headers.get("x-vercel-ip-country"), !!process.env.VERCEL))
      return send({ error: "Khu vực này chưa hỗ trợ tạo lời miễn phí. Bạn có thể dán bản chép lời." }, 451);
    signal.throwIfAborted();
    const release = reserveVideo(user.id);
    if (!release) return send({ error: "Đang có yêu cầu hoặc đã hết lượt tạm thời. Thử lại sau ít phút." }, 429);
    try {
      const data = await generateVideo(
        id,
        {
          youtube: process.env.HANAMI_YOUTUBE_KEY?.trim(),
          gemini: process.env.HANAMI_GEMINI_KEY?.trim(),
        },
        signal,
      );
      return send(data);
    } finally {
      release();
    }
  } catch (error) {
    if (error instanceof VideoError) return send({ error: error.message }, error.status);
    return send({ error: "Chưa tạo được phụ đề. Thử video ngắn hơn hoặc dán bản chép lời." }, 503);
  }
}
