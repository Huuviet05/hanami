import { z } from "zod";
import { session } from "@/features/account/session";
import { settings } from "@/lib/supabase/client";
import { byteRange, partBytes } from "@/features/private-library/captions";
import { bucket, getSource, library, part } from "@/features/private-library/repository";
import { pathFor, uploadInfo } from "@/features/private-library/model";

type Context = { params: Promise<{ id: string }> };
const missing = () => new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });

export async function PUT(req: Request, { params }: Context) {
  if (
    req.headers.get("origin") !== settings()?.origin ||
    req.headers.get("content-type") !== "application/octet-stream"
  )
    return new Response(null, { status: 403 });
  const { id } = await params;
  const user = await session();
  if (!user || !z.uuid().safeParse(id).success) return missing();
  const index = Number(new URL(req.url).searchParams.get("part"));
  const info = uploadInfo.safeParse(await library(user, { action: "upload", id }));
  if (!info.success) return missing();
  const size = Math.min(info.data.bytes - index * partBytes, partBytes);
  if (!Number.isInteger(index) || index < 0 || size <= 0 || Number(req.headers.get("content-length")) !== size)
    return new Response(null, { status: 400 });
  const bytes = Buffer.from(await req.arrayBuffer());
  if (bytes.length !== size) return new Response(null, { status: 400 });
  const { error } = await user.db.storage.from(bucket).upload(pathFor(id, index), bytes, {
    contentType: "application/octet-stream",
    cacheControl: "0",
    upsert: false,
  });
  if (error) {
    // Lost response or resumed job: an identical immutable part can be reused.
    const existing = await part(user, id, index).catch(() => null);
    if (!existing?.equals(bytes)) return new Response(null, { status: 409 });
  }
  return new Response(null, { status: 204 });
}

export async function GET(req: Request, { params }: Context) {
  const { id } = await params;
  const user = await session();
  if (!user) return missing();
  const item = await getSource(user, id);
  const revision = new URL(req.url).searchParams.get("v");
  if (!item || item.kind === "text" || revision !== String(item.version)) return missing();
  const size = item.bytes;
  const header = req.headers.get("range");
  const range = byteRange(header, size);
  if (!range) return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + size } });
  let position = range.start;
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (position > range.end) return controller.close();
      const index = Math.floor(position / partBytes);
      const data = await part(user, id, index);
      if (data.length !== Math.min(size - index * partBytes, partBytes)) throw Error("Thiếu dữ liệu phát.");
      const bytes = data.subarray(position % partBytes, range.end - index * partBytes + 1);
      position += bytes.length;
      controller.enqueue(bytes);
    },
  });
  return new Response(stream, {
    status: header ? 206 : 200,
    headers: {
      "Content-Type": item.kind === "mp4" ? "video/mp4" : "audio/mpeg",
      "Cache-Control": "private, no-store",
      "Accept-Ranges": "bytes",
      "X-Content-Type-Options": "nosniff",
      "Content-Length": String(range.end - range.start + 1),
      ...(header ? { "Content-Range": "bytes " + range.start + "-" + range.end + "/" + size } : {}),
    },
  });
}
