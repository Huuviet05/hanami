import { z } from "zod";
import { session } from "@/features/account/session";
import { editorial } from "@/features/account/model";
import { ENTITY_TYPES } from "@/features/content/shared/types";
import type { Json } from "@/lib/supabase/database";

const headers = { "Cache-Control": "private, no-store" };

const saveSchema = z.object({
  name: z.string().trim().min(1, "Nhập tên cấu hình ánh xạ.").max(80),
  entity_type: z.enum(ENTITY_TYPES),
  mapping: z.record(z.string(), z.string()),
  defaults: z.record(z.string(), z.string()).default({}),
});

export async function GET(request: Request) {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers });
  const url = new URL(request.url);
  const type = url.searchParams.get("entity_type") ?? "";
  const { data, error } = await user.db.rpc("list_mapping_presets", {
    p_entity_type: (ENTITY_TYPES as readonly string[]).includes(type) ? type : "",
  });
  if (error) return Response.json({ presets: [] }, { headers });
  return Response.json({ presets: Array.isArray(data) ? data : [] }, { headers });
}

export async function POST(request: Request) {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });
  if (!editorial(user.role)) return new Response(null, { status: 403, headers });
  const body = await request.json().catch(() => null);
  const parsed = saveSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { code: "INVALID_PRESET", message_vi: parsed.error.issues[0]?.message || "Cấu hình ánh xạ không hợp lệ." },
      { status: 400, headers },
    );
  }
  const { data, error } = await user.db.rpc("save_mapping_preset", {
    payload: parsed.data as unknown as Json,
  });
  if (error) {
    return Response.json({ code: "PRESET_SAVE_FAILED", message_vi: "Không lưu được cấu hình ánh xạ." }, { status: 400, headers });
  }
  return Response.json({ preset: data }, { status: 201, headers });
}
