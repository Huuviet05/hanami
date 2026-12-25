"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAccount } from "@/features/account/session";
import seed from "../../../seed/LES-N5-001.json";
import { parsePackage, lessonSchema } from "./schema";
import { parseJson } from "./parse-json";

const path = "/quan-tri/hoc-lieu";

export async function importDraft(_: string, form: FormData) {
  const { db } = await requireAccount("staff");
  let input: unknown = seed;
  if (form.get("seed") !== "1") {
    const file = form.get("package");
    if (!(file instanceof File) || !file.size || file.size > 512 * 1024)
      return "Chọn tệp JSON từ 1 byte đến 512 KB.";
    const parsed = parseJson(await file.text());
    if ("error" in parsed) return parsed.error;
    input = parsed.data;
  }
  const result = parsePackage(input);
  if ("error" in result) return result.error;
  const { error, data } = await db.rpc("import_lessons", { package: result.lessons });
  if (error) {
    const match = error.message.match(/DUPLICATE_LESSON (\d+) ([\w-]+)/);
    return match
      ? "Bài " +
          match[1] +
          " · id " +
          match[2] +
          " đã có phiên bản này. Tăng revision trong tệp để gửi bản sửa."
      : "Không thể nhập gói. Chưa lưu bài nào.";
  }
  revalidatePath(path);
  redirect(path + "?nhap=" + data);
}

export async function uploadAudio(_: string, form: FormData) {
  const { db } = await requireAccount("staff");
  const file = form.get("audio");
  if (
    !(file instanceof File) ||
    !lessonSchema.shape.dialogue.element.shape.audio_asset_id.safeParse(file.name).success ||
    file.size < 12 ||
    file.size > 8 * 1024 * 1024
  )
    return "Chọn tệp MP3 hoặc WAV tối đa 8 MB, tên chỉ gồm chữ Latin, số, gạch ngang hoặc gạch dưới.";
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const text = new TextDecoder().decode(head);
  const wav = file.name.endsWith(".wav");
  if (
    wav
      ? !(text.startsWith("RIFF") && text.endsWith("WAVE"))
      : !(text.startsWith("ID3") || (head[0] === 255 && (head[1] & 224) === 224))
  )
    return "Định dạng bản thu không khớp phần mở rộng.";
  const { error } = await db.storage
    .from("lesson-audio")
    .upload(file.name, await file.arrayBuffer(), {
      contentType: wav ? "audio/wav" : "audio/mpeg",
      upsert: false,
    });
  if (error) return "Chưa tải lên được. Kiểm tra kết nối và chọn tên tệp chưa dùng.";
  revalidatePath(path);
  redirect(path + "?am-thanh=1");
}

export async function publish(id: string, _: string, form: FormData) {
  const { db } = await requireAccount("admin");
  if (!z.uuid().safeParse(id).success || form.get("checked") !== "on")
    return "Cần xác nhận đã duyệt bản này.";
  const { error } = await db.rpc("publish_lesson", { draft_id: id });
  if (error)
    return error.message.includes("STALE")
      ? "Đã có phiên bản bằng hoặc mới hơn."
      : "Chưa xuất bản. Kiểm tra lại học liệu, âm thanh và quyền sử dụng.";
  revalidatePath("/");
  revalidatePath(path);
  redirect(path + "?da-duyet=1");
}
