"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAccount } from "@/features/account/session";
import seed from "../../../seed/LES-N5-001.json";
import { parsePackage, lessonSchema } from "./schema";
import { getAdminI18n } from "@/i18n/admin";
import { diagnostic } from "./diagnostics";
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
    if ("error" in parsed) return diagnostic(await getAdminI18n(), parsed.error);
    input = parsed.data;
  }
  const result = parsePackage(input);
  if ("error" in result) return diagnostic(await getAdminI18n(), result.error);
  const { error, data } = await db.rpc("import_lessons", { package: result.lessons });
  if (error) {
    const match = error.message.match(/DUPLICATE_LESSON (\d+) ([\w-]+)/);
    return match
      ? (await getAdminI18n())("Bài {0} · id {1} đã có phiên bản này. Tăng revision trong tệp để gửi bản sửa.", match[1], match[2])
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

const imageNameSchema = z.string().regex(/^[A-Za-z0-9_-]{1,96}\.(png|webp|jpg|jpeg)$/);
const imageMimeByExt: Record<string, string> = {
  png: "image/png",
  webp: "image/webp",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
};

export async function uploadMedia(_: string, form: FormData) {
  const { db } = await requireAccount("staff");
  const file = form.get("media");
  if (
    !(file instanceof File) ||
    !imageNameSchema.safeParse(file.name).success ||
    file.size < 12 ||
    file.size > 4 * 1024 * 1024
  )
    return "Chọn tệp PNG, JPEG hoặc WebP tối đa 4 MB, tên chỉ gồm chữ Latin, số, gạch ngang hoặc gạch dưới.";
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const isPng =
    head[0] === 0x89 &&
    head[1] === 0x50 &&
    head[2] === 0x4e &&
    head[3] === 0x47 &&
    head[4] === 0x0d &&
    head[5] === 0x0a &&
    head[6] === 0x1a &&
    head[7] === 0x0a;
  const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  const riff = new TextDecoder().decode(head);
  const isWebp = riff.startsWith("RIFF") && riff.slice(8, 12) === "WEBP";
  const matched =
    ext === "png" ? isPng : ext === "webp" ? isWebp : ext === "jpg" || ext === "jpeg" ? isJpeg : false;
  if (!matched) return "Định dạng ảnh không khớp phần mở rộng.";
  const { error } = await db.storage
    .from("lesson-media")
    .upload(file.name, await file.arrayBuffer(), {
      contentType: imageMimeByExt[ext] ?? "application/octet-stream",
      upsert: false,
    });
  if (error) return "Chưa tải ảnh lên được. Kiểm tra kết nối và chọn tên tệp chưa dùng.";
  revalidatePath(path);
  redirect(path + "?hinh-anh=1");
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

export async function createCorrection(id: string, _: string, form: FormData) {
  const { db } = await requireAccount("staff");
  const reason = String(form.get("reason") ?? "").trim();
  if (!z.uuid().safeParse(id).success || reason.length < 3 || reason.length > 1000)
    return "Nhập lý do chỉnh sửa từ 3 đến 1000 ký tự.";
  const { data, error } = await db.rpc("create_correction_draft", {
    revision_id: id,
    reason,
  });
  const parsed = z.object({ id: z.uuid() }).safeParse(data);
  if (error || !parsed.success) return "Chưa tạo được bản chỉnh sửa. Kiểm tra lại dữ liệu.";
  revalidatePath(path);
  redirect(path + "/" + parsed.data.id + "?ban-sua=1");
}

export async function withdrawRevision(id: string, _: string, form: FormData) {
  const { db } = await requireAccount("admin");
  const mode = form.get("mode") === "purge" ? "purge" : "hide";
  const reason = String(form.get("reason") ?? "").trim();
  if (!z.uuid().safeParse(id).success || reason.length < 3 || reason.length > 1000)
    return "Nhập lý do thu hồi từ 3 đến 1000 ký tự.";
  if (form.get("confirm_withdraw") !== "on")
    return "Cần tích xác nhận thao tác thu hồi phiên bản này.";
  const { error } = await db.rpc("withdraw_lesson_revision", {
    payload: { revision_id: id, mode, reason },
  });
  if (error) return "Chưa thu hồi được phiên bản. Thử tải lại trang.";
  revalidatePath("/");
  revalidatePath(path);
  revalidatePath(path + "/" + id);
  redirect(path + "/" + id + "?da-thu-hoi=" + mode);
}

export async function withdrawQuestion(revisionId: string, qrevId: string, _: string, form: FormData) {
  const { db } = await requireAccount("admin");
  const mode = form.get("mode") === "purge" ? "purge" : "hide";
  const reason = String(form.get("reason") ?? "").trim();
  if (!z.uuid().safeParse(qrevId).success || reason.length < 3 || reason.length > 1000)
    return "Nhập lý do hủy/thu hồi câu hỏi từ 3 đến 1000 ký tự.";
  const { error } = await db.rpc("withdraw_question_revision", {
    payload: { question_revision_id: qrevId, mode, reason },
  });
  if (error) return "Chưa thu hồi được câu hỏi. Thử tải lại trang.";
  revalidatePath(path + "/" + revisionId);
  redirect(path + "/" + revisionId + "?huy-cau=1");
}
