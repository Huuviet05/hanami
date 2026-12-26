import { z } from "zod";
import { contentItemSchema, type ContentItem } from "../shared/types";

const pageSchema = z.object({
  total: z.number().int().nonnegative(),
  snapshot: z.string().min(1),
  items: z.array(contentItemSchema),
});

export async function readExportPages(
  read: (page: number, size: number) => Promise<unknown>,
  selected?: string[],
): Promise<ContentItem[]> {
  const size = 100;
  const result: ContentItem[] = [];
  const seen = new Set<string>();
  const wanted = selected && new Set(selected);
  let total: number | undefined;
  let snapshot: string | undefined;
  for (let page = 1; ; page++) {
    const part = pageSchema.parse(await read(page, size));
    total ??= part.total;
    snapshot ??= part.snapshot;
    if (part.total !== total || part.snapshot !== snapshot || (wanted && wanted.size !== total) ||
        part.items.length !== Math.min(size, total - result.length)) throw Error("EXPORT_CHANGED");
    for (const item of part.items) {
      if (seen.has(item.id) || (wanted && !wanted.has(item.id))) throw Error("EXPORT_CHANGED");
      seen.add(item.id);
      result.push(item);
    }
    if (result.length === total) return result;
  }
}
