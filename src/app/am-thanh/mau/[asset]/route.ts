import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { getLesson } from "@/features/lesson/repository";
import { previewEnabled } from "@/features/shell/preview-enabled";

// Only the two lines already shown by the public preview. Other drafts stay server-side.
export async function GET(_: Request, { params }: { params: Promise<{ asset: string }> }) {
  const { asset } = await params;
  if (!previewEnabled() || !/^[a-z0-9-]+\.wav$/.test(asset)
    || !getLesson().dialogue.some(line => line.audio_asset_id === asset)) {
    return new Response(null, { status: 404 });
  }
  try {
    const bytes = await readFile(join(process.cwd(), "seed", "media", "lesson-audio", asset));
    return new Response(bytes, {
      headers: {
        "Content-Type": "audio/wav",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
