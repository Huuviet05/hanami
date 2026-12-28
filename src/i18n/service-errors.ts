import type { translator } from "./messages";

// Only for messages authored by Hanami. Never wrap a provider's message in this class.
export class UserFacingError extends Error {}

const retry = "Chưa thể hoàn tất thao tác. Hãy thử lại sau.";
const offline = "Kết nối bị gián đoạn. Thử lại khi có mạng.";
const timeout = "Dịch vụ phản hồi quá lâu. Hãy thử lại.";
const busy = "Dịch vụ tạm thời không khả dụng. Hãy thử lại sau.";
const limited = "Có quá nhiều yêu cầu. Chờ ít phút rồi thử lại.";
const signIn = "Hãy đăng nhập lại rồi thử tiếp.";
const forbidden = "Bạn không có quyền thực hiện thao tác này.";
const large = "Dữ liệu quá lớn. Hãy giảm dung lượng rồi thử lại.";

// Keep a Vietnamese dictionary key in state. Neither error details nor URLs,
// tokens and database identifiers from SDKs may be interpolated into the UI.
export function serviceErrorKey(error: unknown, fallback = retry, status?: number): string {
  if (error instanceof UserFacingError) return error.message;
  const info = error && typeof error === "object" ? error as Record<string, unknown> : {};
  const code = typeof info.code === "string" ? info.code : "";
  const raw = typeof error === "string" ? error : typeof info.message === "string" ? info.message : "";
  const prefix = raw.slice(0, 200);
  const statusValue = status ?? info.status ?? info.statusCode;
  const http = typeof statusValue === "number" || typeof statusValue === "string" ? Number(statusValue) : 0;
  if (info.name === "AbortError") return "Đã dừng. Có thể thử lại.";
  if (info.name === "QuotaExceededError") return "Trình duyệt đã hết dung lượng lưu trữ. Hãy giải phóng dung lượng rồi thử lại.";
  if (info.name === "NotReadableError" || info.name === "NotFoundError")
    return "Không đọc được tệp. Hãy chọn lại tệp trên thiết bị.";
  if (info.name === "NotAllowedError" || info.name === "SecurityError")
    return "Trình duyệt đã chặn thao tác. Kiểm tra quyền của trang rồi thử lại.";
  if (http === 429 || /^(auth\/too-many-requests|RESOURCE_EXHAUSTED|TOO_MANY_ATTEMPTS_TRY_LATER|QUOTA_EXCEEDED)$/.test(code) ||
      /^(?:RESOURCE_EXHAUSTED|TOO_MANY_ATTEMPTS_TRY_LATER|QUOTA_EXCEEDED|Too many requests)\b/i.test(prefix)) return limited;
  if (http === 401 || /^(PGRST30[123]|auth\/(user-token-expired|invalid-user-token)|JWT_EXPIRED)$/.test(code) ||
      /^(?:JWT expired|Invalid JWT|TOKEN_EXPIRED)\b/i.test(prefix)) return signIn;
  if (http === 403 || code === "42501" || code === "PERMISSION_DENIED" ||
      /^(?:permission denied|new row violates row-level security policy)\b/i.test(prefix)) return forbidden;
  if (http === 413 || code === "EntityTooLarge") return large;
  if (http === 408 || http === 504 || info.name === "TimeoutError" || /^(PGRST003|57014|ETIMEDOUT|DEADLINE_EXCEEDED)$/.test(code) ||
      /^(?:TimeoutError|request timed out|canceling statement due to statement timeout)\b/i.test(prefix)) return timeout;
  if (/^(auth\/network-request-failed|ECONNRESET|ENOTFOUND|ERR_NETWORK)$/.test(code) ||
      /^(?:TypeError: )?(?:Failed to fetch|fetch failed|Load failed|NetworkError|Network request failed)\b/i.test(prefix)) return offline;
  if ((http >= 500 && http < 600) || /^(PGRST00[012]|UNAVAILABLE|SERVICE_UNAVAILABLE)$/.test(code)) return busy;
  return fallback;
}

// For Hanami API message_vi fields only. Unknown errors get a localized
// fallback, unlike lesson text, names and other user-authored data.
export function localizedError(tr: ReturnType<typeof translator>, message: unknown, fallback = retry): string {
  if (typeof message !== "string" || !message) return tr(serviceErrorKey(message, fallback));
  const translated = tr(message);
  if (translated !== message) return translated;
  return tr(serviceErrorKey(message, tr.locale === "vi" ? message : fallback));
}
