import "server-only";
import { client, settings } from "@/lib/supabase/client";
import type { Json } from "@/lib/supabase/database";
import { sanitizeMeta } from "./sanitize";

export type OpsCategory =
  | "auth"
  | "session"
  | "audio"
  | "content"
  | "review"
  | "progress"
  | "quiz"
  | "deletion"
  | "backup"
  | "sync";

export async function recordOpsEvent(
  category: OpsCategory,
  operation: string,
  opts: {
    ok: boolean;
    severity?: "info" | "warn" | "error" | "critical";
    httpStatus?: number;
    errorCode?: string;
    meta?: Record<string, unknown>;
  },
): Promise<string | null> {
  const config = settings();
  if (!config) return null;
  try {
    const safeMeta = sanitizeMeta(opts.meta) as Json;
    const { data } = await client(config).rpc("log_ops_event", {
      payload: {
        issuer: config.issuer,
        category,
        operation: operation.slice(0, 80),
        ok: opts.ok,
        severity: opts.severity ?? (opts.ok ? "info" : "error"),
        ...(opts.httpStatus !== undefined ? { http_status: opts.httpStatus } : {}),
        ...(opts.errorCode ? { error_code: opts.errorCode.slice(0, 80) } : {}),
        safe_meta: safeMeta,
      },
    });
    if (data && typeof data === "object" && "incident_code" in data && typeof data.incident_code === "string") {
      return data.incident_code;
    }
    return null;
  } catch {
    return null;
  }
}
