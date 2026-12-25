import { session } from "@/features/account/session";
import { lessonSchema } from "@/features/content/schema";

export async function GET(_: Request, { params }: { params: Promise<{ asset: string }> }) {
  const user = await session();
  const { asset } = await params;
  if (!user || !lessonSchema.shape.dialogue.element.shape.audio_asset_id.safeParse(asset).success)
    return new Response(null, { status: 404 });
  const { data, error } = await user.db.storage.from("lesson-audio").download(asset);
  if (error) return new Response(null, { status: 404 });
  return new Response(data, {
    headers: {
      "Content-Type": asset.endsWith(".mp3") ? "audio/mpeg" : "audio/wav",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
