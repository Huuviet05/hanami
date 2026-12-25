import "server-only";
import { settings } from "@/lib/supabase/client";
export function accepts(request: Request) {
  return (
    request.headers.get("origin") === settings()?.origin &&
    request.headers.get("content-type")?.split(";")[0] === "application/json"
  );
}
