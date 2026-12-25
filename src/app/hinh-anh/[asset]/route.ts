import { session } from "@/features/account/session";
import { z } from "zod";

const imageName = z.string().regex(/^[A-Za-z0-9_-]{1,96}\.(png|webp|jpg|jpeg)$/);
const mimeMap: Record<string, string> = {
  png: "image/png",
  webp: "image/webp",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
};

export async function GET(_: Request, { params }: { params: Promise<{ asset: string }> }) {
  const user = await session();
  const { asset } = await params;
  if (!user || !imageName.safeParse(asset).success) return new Response(null, { status: 404 });
  const { data, error } = await user.db.storage.from("lesson-media").download(asset);
  if (error) return new Response(null, { status: 404 });
  const ext = asset.split(".").pop()?.toLowerCase() ?? "png";
  return new Response(data, {
    headers: {
      "Content-Type": mimeMap[ext] ?? "application/octet-stream",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
