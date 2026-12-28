"use client";

import { useI18n } from "@/i18n/client";
import { useRef, useState } from "react";
import { BookmarkPlus, Search } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { editorData } from "@/features/cards/actions";
import type { Deck } from "@/features/cards/model";
import { Japanese } from "@/features/study/workspace";
import { search, segments } from "@/features/study/text";
import type { Line, Word, Pattern } from "@/features/study/model";
import { saveClip } from "./save-clip";

type Selection = { text: string; word?: Word };
type Props = {
  code: string; revision: number; line: Line; words: Word[]; pattern?: Pattern;
  start?: number; pause: () => void;
};
export function Subtitle({ code, revision, line, words, pattern, start, pause }: Props) {
  const tr = useI18n();
  const [selected, setSelected] = useState<Selection>();
  const [query, setQuery] = useState("");
  const [decks, setDecks] = useState<Deck[]>();
  const [deck, setDeck] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const lock = useRef(false);
  const word = selected?.word;
  const results = query.trim() ? search(words, query) : [];

  function open(button: HTMLButtonElement, value: Selection) {
    trigger.current = button;
    pause();
    setStatus("");
    setSelected(value);
    setQuery("");
    if (!decks?.length) void editorData().then(data => {
      const options = data?.decks.filter(d => !d.archived) ?? [];
      setDecks(options);
      setDeck(options[0]?.id ?? "");
    }).catch(() => setDecks([]));
  }
  async function save(sense?: string) {
    if (lock.current || start == null) return;
    lock.current = true;
    setBusy(true);
    setStatus("");
    const message = await saveClip({ code, deck, revision, line: line.id,
      at_ms: Math.round(start * 1000), ...(sense ? { sense } : {}) }).catch(() => null);
    setStatus(message ?? tr("Chưa lưu được. Hãy kiểm tra lại nguồn và bộ thẻ."));
    lock.current = false;
    setBusy(false);
  }
  const disabled = busy || !deck || start == null;
  return <>
    <p className="spoken my-4" lang="ja">
      {segments(line.ja, line.terms).map(({ text, term }, i) => {
        const linked = term && words.find(w => w.sense_id === term.sense_id);
        return linked ? <button key={i} className="subtitle-term" aria-haspopup="dialog"
          onClick={e => open(e.currentTarget, { text, word: linked })}>
          <Japanese surface={text} reading={term?.reading ?? (text === linked.surface ? linked.reading : undefined)} />
        </button> : text;
      })}
    </p>
    <Button variant="ghost" size="small" aria-haspopup="dialog"
      onClick={e => open(e.currentTarget, { text: "" })}><Search />{tr("Tra từ và lưu câu")}</Button>
    <Dialog title={word ? tr("Từ trong câu") : tr("Tra từ và lưu câu")} open={!!selected}
      onClose={() => { if (!busy) { setSelected(undefined); requestAnimationFrame(() => trigger.current?.focus()); } }}>
      <div className="grid gap-4">
        <div>
          <p className="text-lg leading-8" lang="ja">{line.ja}</p>
          <p className="text-sm leading-6 text-muted">{line.vi}</p>
        </div>
        {word && <div className="border-l-2 border-accent pl-4">
          <p className="text-xl font-semibold" lang="ja">{selected.text !== word.surface && selected.text + " → "}{word.surface}</p>
          <p className="mt-1"><span lang="ja" className="text-accent">{word.reading}</span> · {word.gloss_vi}</p>
        </div>}
        {pattern && <div className="text-sm leading-6">
          <p className="font-semibold" lang="ja">{pattern.pattern}</p>
          <p>{pattern.explanation_vi}</p>
        </div>}
        <label className="text-sm font-semibold">{tr("Tra trong bài")}
          <input type="search" placeholder={tr("Từ, cách đọc hoặc nghĩa")} value={query}
            className="mt-1 min-h-11 w-full rounded-lg border bg-panel px-3" onChange={e => setQuery(e.target.value)} />
        </label>
        {query.trim() && <div className="max-h-40 overflow-auto">
          {results.map(w => <p key={w.sense_id} className="py-1 text-sm leading-6">
            <span lang="ja">{w.surface}（{w.reading}）</span> · {w.gloss_vi}
          </p>)}
          {!results.length && <p className="text-sm">{tr("Chưa thấy từ này trong bài.")}</p>}
        </div>}
        {decks?.length ? <label className="text-sm font-semibold">{tr("Bộ thẻ")}
          <select className="mt-1 min-h-11 w-full rounded-lg border bg-panel px-2" disabled={busy}
            value={deck} onChange={e => setDeck(e.target.value)}>
            {decks.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </label> : <p className="text-sm">{decks ? tr("Chưa có bộ khả dụng.") : tr("Đang tải bộ thẻ…")}</p>}
        <div className="flex flex-wrap gap-2">
          {word && <Button disabled={disabled} onClick={() => void save(word.sense_id)}><BookmarkPlus />{tr("Lưu từ")}</Button>}
          <Button disabled={disabled} variant={word ? "outline" : "ink"} onClick={() => void save()}>{tr("Lưu cả câu")}</Button>
        </div>
        {start == null && <p className="text-sm text-muted">{tr("Cần tải được bản thu để lưu đoạn nghe.")}</p>}
        <p role="status" className="text-sm">{busy ? tr("Đang lưu…") : tr(status)}</p>
      </div>
    </Dialog>
  </>;
}
