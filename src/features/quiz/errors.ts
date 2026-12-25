export function apiError(
  code: string,
  message_vi: string,
  status: number,
  extra: Record<string, unknown> = {},
) {
  return Response.json(
    { code, message_vi, trace_id: crypto.randomUUID(), ...extra },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
}
