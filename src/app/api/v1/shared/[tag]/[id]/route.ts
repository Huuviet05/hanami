import { z } from "zod";
import type { NextRequest } from "next/server";
import { client, settings } from "@/lib/supabase/client";
import { tokenSchema } from "@/features/private-library/catalog";
import { shared, tagFor, verifierFor } from "@/features/private-library/sharing-server";
import { bucket } from "@/features/private-library/repository";
import { pathFor } from "@/features/private-library/model";
import { mediaResponse } from "@/features/private-library/media-response";

const missing = () => new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
export async function GET(req: NextRequest, { params }: { params: Promise<{ tag: string; id: string }> }) {
  const { tag, id } = await params;
  const config = settings();
  const token = tokenSchema.safeParse(req.cookies.get("hanami-view")?.value).data;
  if (!token || !config || tagFor(token) !== tag || !z.uuid().safeParse(id).success) return missing();
  const data = await shared(token, id, true).catch(() => null);
  if (
    !data ||
    !("source" in data) ||
    data.source.kind === "text" ||
    String(data.source.version) !== req.nextUrl.searchParams.get("v")
  )
    return missing();
  const db = client(config, undefined, {
    "x-hanami-share": verifierFor(token),
    "x-hanami-item": id,
    "x-hanami-version": String(data.source.version),
  });
  return mediaResponse(req, data.source, async (index) => {
    const { data: blob, error } = await db.storage.from(bucket).download(pathFor(id, index));
    if (error || !blob) throw Error("Liên kết không còn hiệu lực.");
    return Buffer.from(await blob.arrayBuffer());
  });
}
