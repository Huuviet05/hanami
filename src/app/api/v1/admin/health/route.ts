import { session } from "@/features/account/session";
import { editorial } from "@/features/account/model";

export async function GET(request: Request) {
  const user = await session();
  if (!user) return new Response(null, { status: 401 });
  if (!editorial(user.role)) return new Response(null, { status: 403 });
  const raw = new URL(request.url).searchParams.get("hours");
  const hours = raw && /^\d+$/.test(raw) ? Math.min(168, Math.max(1, Number(raw))) : 24;
  const [health, backup] = await Promise.all([
    user.db.rpc("ops_health_summary", { hours }),
    user.db.rpc("backup_health"),
  ]);
  if (health.error || backup.error) {
    return Response.json(
      { code: "HEALTH_UNAVAILABLE", message_vi: "Chưa tải được dữ liệu giám sát." },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }
  return Response.json(
    { health: health.data, backup: backup.data },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
