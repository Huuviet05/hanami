import { session } from "@/features/account/session";
import { editorial } from "@/features/account/model";
import { contentLibraryOverviewSchema } from "@/features/content/shared/types";

const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers });
  const { data, error } = await user.db.rpc("content_library_overview");
  const parsed = contentLibraryOverviewSchema.safeParse(data);
  if (error || !parsed.success) {
    return Response.json(
      { code: "OVERVIEW_FAILED", message_vi: "Chưa tải được thống kê Kho học liệu." },
      { status: 503, headers },
    );
  }
  return Response.json(parsed.data, { headers });
}
