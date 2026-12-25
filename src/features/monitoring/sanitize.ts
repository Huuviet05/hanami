// Pure PII/secret scrubbing helpers for OPS-08 operational monitoring.
// Zero relative imports so Node 24 --test can import directly.
const BLOCKED_KEYS = new Set([
  "email",
  "password",
  "token",
  "access_token",
  "refresh_token",
  "id_token",
  "cookie",
  "cookies",
  "secret",
  "key",
  "api_key",
  "auth",
  "authorization",
  "session",
  "answer",
  "answers",
  "note",
  "notes",
  "audio",
  "recording",
  "body",
  "payload",
  "request",
  "response",
  "stack",
  "url",
  "href",
  "firebase_uid",
  "uid",
  "oobcode",
  "x-hanami-session",
]);

export function scrubText(input: string): string {
  return input
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted-email]")
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*/g, "[redacted-jwt]")
    .replace(/\b[a-f0-9]{32,128}\b/gi, "[redacted-hex]")
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .slice(0, 120);
}

export function sanitizeMeta(
  raw: Record<string, unknown> | null | undefined,
): Record<string, string | number | boolean | null> {
  if (!raw || typeof raw !== "object") return {};
  const clean: Record<string, string | number | boolean | null> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (BLOCKED_KEYS.has(k.toLowerCase())) continue;
    if (v === null || typeof v === "boolean") {
      clean[k] = v;
    } else if (typeof v === "number" && Number.isFinite(v)) {
      clean[k] = v;
    } else if (typeof v === "string") {
      const scrubbed = scrubText(v);
      if (scrubbed.length > 0 && !scrubbed.includes("[redacted-")) {
        clean[k] = scrubbed;
      }
    }
  }
  return clean;
}
