import { useMemo, useState } from "react";
import { ArrowRight, ChartNoAxesColumn, ChevronDown } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { sections, subjects, type Subject } from "../workbook/plan";
import type { Item, Run } from "../exam/model";
import { breakdown, kinds, type Breakdown } from "./breakdown";
import s from "./analysis.module.css";

export function Analysis({ run, items, open }: { run: Run; items: Item[]; open: (group: Breakdown) => void }) {
  const tr = useI18n();
  const groups = useMemo(() => breakdown(items,run.marks,run.key!),[items,run]);
  const [skill, select] = useState<Subject | "">("");
  const visible = groups.filter(g => !skill || g.subject === skill);
  const first = groups[0];
  return <details className={s.root}>
    <summary>
      <ChartNoAxesColumn size={22} aria-hidden/>
      <span><strong>{tr("Phân tích theo dạng câu")}</strong>
        <small>{first.wrong ? tr("Nên ôn {0} trước · Sai {1}/{2} câu đã làm",tr(kinds[first.kind] ?? first.kind),first.wrong,first.total-first.blank) :
          first.blank ? tr("Còn câu bỏ trống · {0}", tr(kinds[first.kind] ?? first.kind)) : tr("Đúng tất cả các dạng câu")}</small>
      </span>
      <ChevronDown size={19} aria-hidden/>
    </summary>
    <div className={s.filters} role="group" aria-label={tr("Kỹ năng")}>
      {(["",...sections] as const).map(k => <button type="button" key={k} aria-pressed={k === skill}
        onClick={() => select(k)}>{k ? tr(subjects[k]) : tr("Tất cả")}</button>)}
    </div>
    <p className={s.hint}>{tr("Chỉ tính lượt thi này. Xếp theo tỷ lệ sai trong số câu đã trả lời, rồi đến số câu sai và bỏ trống.")}</p>
    <ul>{visible.map(g =>
      <li key={g.subject + g.kind}>
        <button className={s.line} type="button" onClick={() => open(g)}>
          <span><b>{tr(kinds[g.kind] ?? g.kind)}</b> <small>{tr(subjects[g.subject])} · <span lang="ja">{g.kind}</span></small></span>
          <span className={s.outcome}>
            <b>{tr("Đúng {0}/{1} câu",g.right,g.total)}</b>
            <small>{tr("Sai {0} · Bỏ trống {1}",g.wrong,g.blank)}</small>
            <span className={s.bar} aria-hidden>
              <i style={{ width: g.right*100/g.total + "%" }}/>
              <i style={{ width: g.wrong*100/g.total + "%" }}/>
            </span>
          </span>
          <span className={s.action}>{g.errors.length ? tr("Chữa {0} câu",g.errors.length) : tr("Xem lại")} <ArrowRight size={17}/></span>
        </button>
      </li>)}</ul>
  </details>;
}
