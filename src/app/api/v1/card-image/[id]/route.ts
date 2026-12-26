import { z } from "zod";
import { session } from "@/features/account/session";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await session();
  if (!user || !z.uuid().safeParse(id).success) return new Response(null, { status: 404 });
  const { data } = await user.db.rpc("card_resources", { payload: { card_id: id } });
  if (typeof data !== "string" || !data.startsWith("data:image/webp;base64,UklGR"))
    return new Response(null, { status: 404 });
  return new Response(Buffer.from(data.split(",")[1], "base64"), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}
