"use client";
import { CircleCheck, CircleMinus, CircleX, Lightbulb } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Button } from "@/components/ui/button";
import type { Config, Question, Review } from "./model";

export type Entry = { question: Question; review: Review };
export function Feedback({ entry: { review, question }, config }: { entry: Entry; config: Config }) {
  const tr = useI18n();
  const { right, blank, hints, selected, correct, readings } = review;
  const pairs = config.kind === "pairs";
  const lang = config.direction === "ja" ? "vi" : "ja";
  const Icon = right ? CircleCheck : blank ? CircleMinus : CircleX;
  const extra = selected.filter(i => !correct.includes(i));
  const matched = correct.filter((id,i) => selected[i] === id).length;
  return <div className="dq-feedback">
    <p className={"flex flex-wrap items-center gap-2 text-lg font-bold " + (right ? "text-success" : "text-accent")}>
      <Icon size={21} />
      {tr(right ? hints ? "Đúng với gợi ý" : "Chính xác" : blank ? "Bỏ trống" : "Chưa đúng")}
      {pairs && <span className="text-sm">{tr("{0}/4 cặp đúng", matched)}</span>}
    </p>
    {correct.map((id, i) => {
      const ok = pairs ? selected[i] === id : selected.includes(id);
      return <div key={i} className="dq-solution">
        <div>
          {ok ? <CircleCheck size={18} className="text-success" aria-label={tr("Đúng")} /> :
            <CircleX size={18} className="text-accent" aria-label={tr("Sai")} />}
          <strong lang={config.direction}>{question.prompts[i]}</strong>
          <span aria-hidden>→</span><strong lang={lang}>{question.options[id]}</strong>
          {readings[i] && readings[i] !== (config.direction === "ja" ? question.prompts[i] : question.options[id])
            && <span lang="ja" className="dq-small">{readings[i]}</span>}
        </div>
        {!ok && <p className="dq-small">{pairs && selected[i] >= 0 ?
          <>{tr("Bạn đã ghép với")} <s lang={lang}>{question.options[selected[i]]}</s></> :
          tr(pairs ? "Chưa ghép" : "Chọn thiếu")}</p>}
      </div>;
    })}
    {!pairs && !!extra.length && <p className="text-accent">{tr("Chọn dư")} · <span lang={lang}>{extra.map(id => question.options[id]).join(" / ")}</span></p>}
    {hints > 0 && <p className="dq-small flex items-center gap-1"><Lightbulb size={16} />{tr("Đã dùng {0} gợi ý", hints)}</p>}
  </div>;
}

export function Results({ entries, original, config, reset, again, retry, busy }: {
  retry?: () => void; original?: Entry[];
  entries: Entry[]; config: Config; reset: () => void; again: () => void; busy: boolean;
}) {
  const tr = useI18n();
  const right = entries.filter(e => e.review.right);
  const solo = right.filter(e => !e.review.hints).length;
  const blank = entries.filter(e => e.review.blank).length;
  return <section className="surface dq-form">
    <div className="dq-score">
      <div><p className="dq-small">{tr("Kết quả lượt luyện")}</p>
        <h2>{tr("Đúng {0}/{1} câu", right.length, entries.length)}</h2></div>
      <strong>{Math.round(100 * right.length / entries.length)}%</strong>
    </div>
    <dl className="dq-totals">
      {[[tr("Tự làm đúng"), solo], [tr("Đúng với gợi ý"), right.length - solo],
        [tr("Sai"), entries.length - right.length - blank], [tr("Bỏ trống"), blank]].map(([label,n]) =>
        <div key={label}><dt>{label}</dt><dd>{n}</dd></div>)}
    </dl>
    <div>
      {entries.map((entry, i) => <details key={i}>
        <summary><span>{tr("Câu {0}", i + 1)}</span> · <span lang={config.direction}>{entry.question.prompts.join(" / ")}</span>
          <small className={entry.review.right ? "text-success" : "text-accent"}>
            {tr(entry.review.right ? entry.review.hints ? "Đúng với gợi ý" : "Đúng" : entry.review.blank ? "Bỏ trống" : "Sai")}
          </small>
        </summary>
        <Feedback entry={entry} config={config} />
      </details>)}
    </div>
    {original && <details>
      <summary>{tr("Kết quả ban đầu")} · {original.filter(e=>e.review.right).length}/{original.length}</summary>
      {original.map((entry,i)=><Feedback key={i} entry={entry} config={config}/>)}
    </details>}
    {retry && <Button disabled={busy} onClick={retry}>{tr("Luyện lại câu sai và bỏ trống")}</Button>}
    <div className="dq-actions">
      <Button variant="outline" disabled={busy} onClick={reset}>{tr("Đổi bộ thẻ")}</Button>
      <Button disabled={busy} onClick={again}>{tr("Tạo lượt mới")}</Button>
    </div>
  </section>;
}
