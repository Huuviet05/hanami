import { z } from "zod";
import { NextResponse } from "next/server";
import { grammarCatalog, searchGrammar } from "@/features/grammar/data";
import { GRAMMAR_ID_REGEX, parseGrammarLevel } from "@/features/grammar/model";

function search(request: Request, selected?: string[]) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").slice(0, 120);
  const level = parseGrammarLevel(searchParams.get("level"));
  const unitRaw = searchParams.get("unit");
  const unitNum = unitRaw && /^\d{1,2}$/.test(unitRaw) ? Number(unitRaw) : null;
  const pageRaw = searchParams.get("page");
  const page = pageRaw && /^\d{1,3}$/.test(pageRaw) ? Number(pageRaw) : 1;
  const limitRaw = searchParams.get("limit");
  const limit = limitRaw && /^\d{1,2}$/.test(limitRaw) ? Number(limitRaw) : 20;

  const idsParam = searchParams.get("ids");
  let ids: string[] | null = selected ?? null;
  if (!selected && idsParam !== null) {
    if (!idsParam.trim()) {
      return NextResponse.json(
        { items: [], total: 0, page: 1, limit, total_pages: 1 },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }
    ids = idsParam
      .split(",")
      .map((s) => s.trim())
      .filter((s) => GRAMMAR_ID_REGEX.test(s) && grammarCatalog.byId.has(s))
      .slice(0, grammarCatalog.totalCount);
  }

  const result = searchGrammar({
    q,
    level,
    unit: unitNum,
    ids,
    page,
    limit,
  });

  return NextResponse.json(result, {
    headers: {
      "Cache-Control": ids ? "private, no-store" : "public, max-age=300",
    },
  });
}

export function GET(request: Request) {
  return search(request);
}

const selection = z.array(z.string().regex(GRAMMAR_ID_REGEX)).max(grammarCatalog.totalCount);

export async function POST(request: Request) {
  if (Number(request.headers.get("content-length")) > 32_768) return new Response(null, { status: 413 });
  const parsed = selection.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  return search(request, parsed.data);
}
