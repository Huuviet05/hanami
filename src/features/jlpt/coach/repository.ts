import "server-only";
import type { Settings } from "@/lib/supabase/client";
import { drillArchive, storedBook } from "../session/storage";
import { sections, type Subject } from "../workbook/plan";
import { sectionEdition } from "../session/errata";
import { isSession } from "../session/cache";
import { matches } from "../review/solutions";
import { blocks, isKind, names, sectionStart, type Drill } from "./plan";

type Spec = Pick<Drill,"kind"|"period"|"positions">;
export async function material(env:Settings, spec:Spec) {
  const {kind,period,positions} = spec;
  if (!isKind(kind) || !isSession(period) || !positions.length || positions.length>5)
    throw Error("Invalid drill");
  const allowed = blocks(period,kind).filter(b=>b.some(ix=>positions.includes(ix))).flat();
  if (allowed.join()!==positions.join()) throw Error("Invalid block");
  const subject = kind[0] as Subject;
  const edition = sections.map(s=>sectionEdition(period,s)).find(ed=>ed!==1) ?? 1;
  const book = await storedBook(env,period,edition);
  const [section,archive] = await Promise.all([book.section(period,subject),drillArchive(env,period,edition)]);
  const {key} = await section.submit();
  const first = sectionStart(period,subject);
  const items = positions.map(index => {
    const item = {...section.rows[index-first],index,subject};
    const solution = archive[index];
    if (item.kind!==names[kind] || !solution || solution.warning || !matches(solution,item) ||
        solution.key!==key[index-first] || (subject==="L" && !item.sound))
      throw Error("Unverified question");
    return item;
  });
  const solution = positions.map(i=>key[i-first]);
  return { edition, items, solution, choices:items.map(r=>r.choices), archive, book };
}
