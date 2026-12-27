import { NextResponse } from "next/server";
import { z } from "zod";
import { settings } from "@/lib/supabase/client";
import { shared, tagFor } from "@/features/private-library/sharing-server";
import { tokenSchema } from "@/features/private-library/catalog";

const request = z.strictObject({ token: tokenSchema, id: z.uuid().optional() });
export async function POST(req: Request) {
  const origin = settings()?.origin;
  const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex" };
  if (
    !origin ||
    req.headers.get("origin") !== origin ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return new Response(null, { status: 403, headers });
  if (Number(req.headers.get("content-length")) > 512) return new Response(null, { status: 413, headers });
  const parsed = request.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 404, headers });
  const { token, id } = parsed.data;
  const data = await shared(token, id).catch(() => null);
  if (!data) return new Response(null, { status: 404, headers });
  const tag = tagFor(token);
  const res = NextResponse.json({ ...data, tag }, { headers });
  if ("source" in data && data.source.kind !== "text")
    res.cookies.set("hanami-view", token, {
      httpOnly: true,
      secure: origin.startsWith("https:"),
      sameSite: "strict",
      maxAge: 7200,
      path: "/api/v1/shared/" + tag,
    });
  return res;
}
