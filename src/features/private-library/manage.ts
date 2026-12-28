import { serviceErrorKey, UserFacingError } from "../../i18n/service-errors";
import type { Operation } from "./catalog";

const messages: Record<string, string> = {
  duplicate: "Đã có thư mục cùng tên ở đây.",
  cycle: "Thư mục không thể chứa chính nó hoặc sâu quá 12 cấp.",
  limit: "Tối đa 200 thư mục và 12 cấp.",
  not_empty: "Hãy chuyển hết nội dung trước khi xóa thư mục.",
  stale: "Liên kết đã thay đổi. Tải lại trang rồi thử lại.",
  expired: "Chọn hạn dùng trong tương lai.",
  rights: "Hãy xác nhận quyền phân phối trước khi chia sẻ.",
};
export async function manage(op: Operation): Promise<{ id?: string; token?: string }> {
  const r = await fetch("/api/v1/library/manage", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(op),
    cache: "no-store",
  });
  const data = await r.json().catch(() => null);
  if (!r.ok || !data) {
    const code = data?.error;
    const known = typeof code === "string" && Object.hasOwn(messages, code) ? messages[code] : undefined;
    throw new UserFacingError(known ?? serviceErrorKey(null, "Chưa cập nhật được thư viện. Tải lại và thử lại.", r.status));
  }
  return data;
}
export async function placeUpload(path: string, parent: string | null) {
  if (!parent || path.includes("?trung=1")) return;
  const id = path.split("/").at(-1)!;
  try {
    await manage({ action: "move", kind: "file", id, parent });
  } catch {
    throw new UserFacingError("Đã nhập ở thư mục gốc. Hãy di chuyển tệp từ đó.");
  }
}
