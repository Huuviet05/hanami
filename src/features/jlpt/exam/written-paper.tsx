import { memo } from "react";
import { ArrowUp, Flag } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Japanese, Options, Passage, useInstruction } from "../session/question";
import { subjects } from "../workbook/plan";
import type { Item, Sheet } from "./model";
import type { useExam } from "./use-exam";
import s from "./paper.module.css";

type Save = ReturnType<typeof useExam>["save"];

export function jumpTo(id: string) {
  const target = document.getElementById(id);
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: "start", behavior: "instant" });
}

const Group = memo(function Group({ item }: { item: Item }) {
  const tr = useI18n();
  const instruction = useInstruction(item.kind);
  return <header className={s.group}>
    <h2><span lang="ja">問題 {item.group}</span><span lang="ja">{item.kind}</span></h2>
    <p>{tr(subjects[item.subject])}{instruction && <> · {instruction}</>}</p>
  </header>;
});

const Text = memo(function Text({ item }: { item: Item }) {
  return <div className={s.passage} lang="ja" id={"text-" + item.index} tabIndex={-1}>
    <Passage item={item} full/>
  </div>;
});

const WrittenQuestion = memo(function WrittenQuestion({ item, offset, text, mark, flagged, locked, save }: {
  item: Item; offset: number; text?: number; mark: number; flagged: boolean; locked: boolean; save: Save;
}) {
  const tr = useI18n();
  const pos = item.index;
  const number = tr("Câu hỏi {0}", offset + 1);
  const longest = Math.max(...item.options.map(o => o.replace(/《[^》]*》|｜/gu, "").length));
  return (
    <article className={s.question} tabIndex={-1} id={"question-" + pos}
      data-question={pos} aria-label={number}>
      <div className={s.line}>
        <h3>{number}</h3>
        {text !== undefined && <button type="button" onClick={() => jumpTo("text-" + text)}>
          <ArrowUp size={16} aria-hidden/>{tr("Đọc lại đoạn văn")}
        </button>}
        <button type="button" aria-pressed={flagged} disabled={locked} onClick={() =>
          save(({ flags }) => ({ pos, flags: flags.includes(pos) ? flags.filter(n => n !== pos) : [...flags, pos] }))}>
          <Flag size={16} aria-hidden fill={flagged ? "currentColor" : "none"}/>
          {flagged ? tr("Bỏ đánh dấu") : tr("Xem lại")}
        </button>
      </div>
      {item.prompt && <p className={s.prompt} lang="ja">
        <Japanese value={item.prompt} reading={item.subject !== "V"}/>
      </p>}
      <div className={s.answers} data-size={longest <= 6 ? "short" : longest <= 15 ? "medium" : "long"}>
        <Options item={item} mark={mark} locked={locked} choose={value => save(({ marks }) => ({
          pos, marks: marks.map((m, i) => i !== offset ? m : m === value ? 0 : value),
        }))}/>
      </div>
    </article>
  );
});

export const WrittenPaper = memo(function WrittenPaper({ items, sheet, locked, save }: {
  items: Item[]; sheet: Sheet; locked: boolean; save: Save;
}) {
  let text: number | undefined;
  return <div className={s.paper}>
    {items.map((item, i) => {
      const prev = items[i-1];
      const group = !prev || prev.subject !== item.subject || prev.group !== item.group;
      const newText = item.passage && (group || item.passage !== prev.passage ||
        JSON.stringify(item.tables) !== JSON.stringify(prev.tables));
      if (!item.passage) text = undefined;
      else if (newText) text = item.index;
      return <div key={item.index}>
        {group && <Group item={item}/>}
        {newText && <Text item={item}/>}
        <WrittenQuestion item={item} text={text} offset={i} mark={sheet.marks[i]}
          flagged={sheet.flags.includes(item.index)} locked={locked} save={save}/>
      </div>;
    })}
  </div>;
});
