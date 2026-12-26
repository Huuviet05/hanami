import { z } from "zod";
import { session } from "@/features/account/session";

const selector = z.strictObject({
  code: z.string().max(80), revision: z.coerce.number().int().positive(),
  line: z.string().max(80), note: z.uuid(),
});
export async function GET(request: Request, { params }: { params: Promise<{ note: string }> }) {
  const input = selector.safeParse({ ...Object.fromEntries(new URL(request.url).searchParams), ...await params });
  const user = await session();
  const missing = () => new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  if (!user || !input.success) return missing();
  const { data: asset } = await user.db.rpc("subtitle_clip", { payload: { action: "play", ...input.data } });
  if (typeof asset !== "string" || !/^[\w-]{1,96}\.(wav|mp3)$/.test(asset)) return missing();
  const { data } = await user.db.storage.from("lesson-audio").download(asset);
  if (!data) return missing();
  return new Response(data, { headers: {
    "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
    "Content-Type": asset.endsWith(".mp3") ? "audio/mpeg" : "audio/wav",
  } });
}
