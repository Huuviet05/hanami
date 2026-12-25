import { session } from "@/features/account/session";
import { editorial } from "@/features/account/model";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers });

  const url = new URL(request.url);
  const rawNames = url.searchParams.get("names");
  const names = rawNames
    ? rawNames.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 200)
    : undefined;

  const { data, error } = await user.db.rpc("match_unlinked_assets", {
    ...(names && names.length > 0 ? { p_names: names } : {}),
  });
  if (error) {
    return Response.json(
      { code: "MATCH_FAILED", message_vi: "Chưa đối chiếu được tài nguyên với Kho học liệu." },
      { status: 503, headers },
    );
  }
  return Response.json(data, { headers });
}
