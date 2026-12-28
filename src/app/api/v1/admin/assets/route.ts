import { serviceErrorKey } from "@/i18n/service-errors";
import { z } from "zod";
import { session } from "@/features/account/session";
import { editorial } from "@/features/account/model";
import { cmsAssetSchema } from "@/features/content/cms-types";

const headers = { "Cache-Control": "private, no-store" };
const audioName = z.string().regex(/^[A-Za-z0-9_-]{1,96}\.(mp3|wav)$/);
const imageName = z.string().regex(/^[A-Za-z0-9_-]{1,96}\.(png|webp|jpg|jpeg)$/);

const mimeByExt: Record<string, string> = {
  mp3: "audio/mpeg",
  wav: "audio/wav",
  png: "image/png",
  webp: "image/webp",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
};

function validMagic(ext: string, head: Uint8Array): boolean {
  if (head.length < 12) return false;
  const ascii = new TextDecoder().decode(head);
  if (ext === "wav") return ascii.startsWith("RIFF") && ascii.slice(8, 12) === "WAVE";
  if (ext === "mp3") return ascii.startsWith("ID3") || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0);
  if (ext === "png") {
    return (
      head[0] === 0x89 &&
      head[1] === 0x50 &&
      head[2] === 0x4e &&
      head[3] === 0x47 &&
      head[4] === 0x0d &&
      head[5] === 0x0a &&
      head[6] === 0x1a &&
      head[7] === 0x0a
    );
  }
  if (ext === "jpg" || ext === "jpeg") return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  if (ext === "webp") return ascii.startsWith("RIFF") && ascii.slice(8, 12) === "WEBP";
  return false;
}

export async function GET() {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers });
  const { data, error } = await user.db.rpc("list_cms_assets");
  const parsed = z.array(cmsAssetSchema).safeParse(data);
  if (error || !parsed.success) {
    return Response.json(
      { code: "ASSET_LIST_FAILED", message_vi: "Chưa tải được danh sách tài nguyên." },
      { status: 503, headers },
    );
  }
  return Response.json({ items: parsed.data }, { headers });
}

export async function POST(request: Request) {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const bucketRaw = form?.get("bucket");
  if (!(file instanceof File) || (bucketRaw !== "lesson-audio" && bucketRaw !== "lesson-media")) {
    return Response.json(
      { code: "INVALID_UPLOAD", message_vi: "Chọn đúng kho tài nguyên (âm thanh hoặc hình ảnh) và tệp tải lên." },
      { status: 400, headers },
    );
  }

  const isAudio = bucketRaw === "lesson-audio";
  const maxBytes = isAudio ? 8 * 1024 * 1024 : 4 * 1024 * 1024;
  const nameValid = isAudio ? audioName.safeParse(file.name).success : imageName.safeParse(file.name).success;
  if (!nameValid || file.size < 12 || file.size > maxBytes) {
    return Response.json(
      {
        code: "INVALID_FILE",
        message_vi: isAudio
          ? "Chọn MP3/WAV tối đa 8 MB, tên chỉ gồm chữ Latin, số, gạch ngang hoặc gạch dưới."
          : "Chọn PNG/JPEG/WebP tối đa 4 MB, tên chỉ gồm chữ Latin, số, gạch ngang hoặc gạch dưới.",
      },
      { status: 400, headers },
    );
  }

  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (!validMagic(ext, head)) {
    return Response.json(
      { code: "FORMAT_MISMATCH", message_vi: `Nội dung tệp không khớp định dạng .${ext}.` },
      { status: 400, headers },
    );
  }

  // Prevent accidental duplicate overwrite before calling Storage.
  const existing = await user.db.rpc("list_cms_assets");
  const existingParsed = z.array(cmsAssetSchema).safeParse(existing.data);
  if (
    existingParsed.success &&
    existingParsed.data.some((a) => a.bucket === bucketRaw && a.name === file.name)
  ) {
    return Response.json(
      {
        code: "DUPLICATE_ASSET",
        message_vi: `Tệp ${file.name} đã tồn tại trong ${bucketRaw}. Đổi tên tệp mới để không ghi đè bản đang dùng.`,
      },
      { status: 409, headers },
    );
  }

  const contentType = mimeByExt[ext] ?? "application/octet-stream";
  const { error } = await user.db.storage.from(bucketRaw).upload(file.name, await file.arrayBuffer(), {
    contentType,
    upsert: false,
  });
  if (error) {
    const duplicate = /already exists|duplicate|409/i.test(error.message ?? "");
    return Response.json(
      {
        code: duplicate ? "DUPLICATE_ASSET" : "UPLOAD_FAILED",
        message_vi: duplicate
          ? `Tệp ${file.name} đã tồn tại. Đổi tên tệp mới để tránh ghi đè.`
          : serviceErrorKey(error, "Chưa tải tệp lên được. Kiểm tra kết nối và thử lại."),
      },
      { status: duplicate ? 409 : 503, headers },
    );
  }

  return Response.json(
    {
      bucket: bucketRaw,
      name: file.name,
      mimetype: contentType,
      size: file.size,
      created_at: new Date().toISOString(),
    },
    { status: 201, headers },
  );
}
