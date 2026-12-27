import { byteRange, partBytes } from "./captions";
export function mediaResponse(
  req: Request,
  item: { kind: string; bytes: number },
  read: (index: number) => Promise<Buffer>,
) {
  const size = item.bytes;
  const header = req.headers.get("range");
  const range = byteRange(header, size);
  if (!range) return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + size } });
  let position = range.start;
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (position > range.end) return controller.close();
      const index = Math.floor(position / partBytes);
      const data = await read(index);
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
      "Cross-Origin-Resource-Policy": "same-origin",
      "Accept-Ranges": "bytes",
      "X-Content-Type-Options": "nosniff",
      "Content-Length": String(range.end - range.start + 1),
      ...(header ? { "Content-Range": "bytes " + range.start + "-" + range.end + "/" + size } : {}),
    },
  });
}
