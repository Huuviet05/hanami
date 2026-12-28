"use client";
import { useState } from "react";
import { Check, Circle, Square } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { pairAt, type Config, type Question } from "./model";

export function Answers({ question, config, selected, select, disabled }: {
  question: Question; config: Pick<Config,"direction"|"kind">; selected: number[]; select: (next: number[]) => void; disabled: boolean;
}) {
  const tr = useI18n();
  const [pending, setPending] = useState<{ side: number; index: number }>();
  const target = config.direction === "ja" ? "vi" : "ja";
  const multi = config.kind === "multi";
  if (config.kind !== "pairs") return <>
    <div className="dq-prompt" lang={config.direction}>{question.prompts.map((text, i) =>
      <span key={i}>{text}</span>)}</div>
    <fieldset disabled={disabled} className="dq-options">
      <legend className="sr-only">{tr(multi ? "Chọn nhiều" : "Chọn một")}</legend>
      {question.options.map((text, i) => {
        const chosen = selected.includes(i);
        const Icon = chosen ? Check : multi ? Square : Circle;
        return <label key={i} data-chosen={chosen}>
          <input className="sr-only" type={multi ? "checkbox" : "radio"} checked={chosen} name="answer"
            onChange={() => select(multi ? chosen ? selected.filter(v => v !== i) : [...selected, i] : [i])} />
          <Icon size={20} /><span lang={target}>{text}</span>
        </label>;
      })}
    </fieldset>
  </>;

  function tap(side: number, index: number, pair: number) {
    if (pair >= 0) {
      select(selected.map((v, i) => i === pair ? -1 : v));
      setPending(undefined);
    } else if (!pending || pending.side === side) {
      setPending(pending?.index === index ? undefined : { side, index });
    } else {
      select(pairAt(selected, side === 0 ? index : pending.index, side === 1 ? index : pending.index));
      setPending(undefined);
    }
  }
  return <>
    <div className="dq-pairs">
      {[question.prompts, question.options].map((words, side) => <div key={side}>
        {words.map((word, i) => {
          const pair = side === 0 ? selected[i] >= 0 ? i : -1 : selected.indexOf(i);
          const waiting = pending?.side === side && pending.index === i;
          return <button type="button" disabled={disabled} key={i} aria-pressed={waiting || pair >= 0}
            className={waiting ? "is-pending" : ""} data-pair={pair} onClick={() => tap(side, i, pair)}>
            <span lang={side === 0 ? config.direction : target}>{word}</span>
            {pair >= 0 && <span className="dq-pair-id">
              <span className="sr-only">{tr("Tháo cặp")}</span> {pair + 1}
            </span>}
          </button>;
        })}
      </div>)}
    </div>
    <p role="status" className="dq-small text-center">
      {pending ? tr("Chọn ô tương ứng ở cột bên kia.") :
        tr("Đã ghép {0}/4 · Chạm lại một ô để tháo cặp.", selected.filter(v => v >= 0).length)}
    </p>
  </>;
}
