"use client";

import { BookMarked, Check, Circle, Clock3, ExternalLink, Star, Volume2, Square } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Dialog } from "@/components/ui/dialog";
import { stripVietnameseDiacritics } from "@/features/content/shared/text";
import { useJapaneseSpeech } from "@/features/lesson/speech";
import {
  GRAMMAR_NOTATIONS,
  GRAMMAR_NOTATION_NOTE,
  GRAMMAR_SOURCES,
  type GrammarEntry,
  type GrammarPart,
  type GrammarLevel,
  type GrammarStatus,
} from "./model";

export function LevelBadge({ level }: { level: GrammarLevel }) {
  return (
    <span className="grm-level-pill" data-level={level}>
      {level}
    </span>
  );
}

export function StatusPill({
  state,
}: {
  state: GrammarStatus | "not_started" | "in_progress" | "completed";
}) {
  const tr = useI18n();
  if (state === "mastered" || state === "completed") {
    return (
      <span className="grm-status-pill" data-state={state}>
        <Check size={13} aria-hidden="true" />
        {state === "completed" ? tr("Đã hoàn thành") : tr("Đã thuộc")}
      </span>
    );
  }
  if (state === "learning" || state === "in_progress") {
    return (
      <span className="grm-status-pill" data-state={state}>
        <Clock3 size={13} aria-hidden="true" />
        {tr("Đang học")}
      </span>
    );
  }
  return (
    <span className="grm-status-pill" data-state={state}>
      <Circle size={11} aria-hidden="true" />
      {tr("Chưa học")}
    </span>
  );
}

/** Highlight từ khóa hỗ trợ cả tiếng Việt có dấu / không dấu và tiếng Nhật */
export function HighlightText({ text, query }: { text: string; query?: string }) {
  const q = (query ?? "").trim();
  if (!q) return <>{text}</>;

  // Direct case-insensitive match first (works for Japanese, IDs, accented VI)
  const lowerText = text.toLowerCase();
  const lowerQ = q.toLowerCase();
  const directIdx = lowerText.indexOf(lowerQ);
  if (directIdx >= 0) {
    return (
      <>
        {text.slice(0, directIdx)}
        <mark className="grm-mark">{text.slice(directIdx, directIdx + q.length)}</mark>
        {text.slice(directIdx + q.length)}
      </>
    );
  }

  // Accent-folded match for Vietnamese ("dieu kien" -> "điều kiện"), preserving spaces char-by-char
  const foldedQ = stripVietnameseDiacritics(q);
  if (!foldedQ) return <>{text}</>;
  const chars = Array.from(text);
  let foldedFull = "";
  const mapIndex: number[] = [];
  for (let i = 0; i < chars.length; i++) {
    const piece = chars[i]!
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase();
    for (let j = 0; j < piece.length; j++) {
      foldedFull += piece[j];
      mapIndex.push(i);
    }
  }
  const hit = foldedFull.indexOf(foldedQ);
  if (hit < 0) return <>{text}</>;
  const startChar = mapIndex[hit] ?? 0;
  const endChar = (mapIndex[hit + foldedQ.length - 1] ?? startChar) + 1;
  return (
    <>
      {chars.slice(0, startChar).join("")}
      <mark className="grm-mark">{chars.slice(startChar, endChar).join("")}</mark>
      {chars.slice(endChar).join("")}
    </>
  );
}

const SLOT = /^(?:V未然形|V可能形|V命令形|V意向形|V受身|Vます–|Vます|Vて|Vた|Vない|Vば|V辞|V普通|V常体|Aい|Aな|場所|数量|期間|時点|疑問詞|自動詞|他動詞|時刻|時|人|N|V|S|A|B)$/;
const SLOT_SPLIT = new RegExp("(" + SLOT.source.slice(1, -1) + "|[+/／〜～])", "g");

export function RubyPart({ part, show = true }: { part: GrammarPart; show?: boolean }) {
  const [text, reading] = part;
  return show && reading ? <ruby>{text}<rt>{reading}</rt></ruby> : <>{text}</>;
}

function lineNodes(parts: GrammarPart[], show: boolean, query?: string) {
  const str = parts.map(([base]) => base).join("");
  const q = query?.trim();
  const start = q ? str.indexOf(q) : -1;
  const end = start + (q?.length ?? 0);
  let position = 0;
  return parts.map((part, i) => {
    const [base, kana, target] = part;
    const offset = position;
    position += base.length;
    const hit = start !== -1 && offset < end && position > start;
    const content = <RubyPart part={part} show={show} />;
    if (hit && kana) return <mark key={i} className="grm-mark">{content}</mark>;
    return (
      <span key={i} className={target ? "grm-target" : undefined}>
        {hit ? <>{base.slice(0, Math.max(0, start - offset))}<mark className="grm-mark">{base.slice(Math.max(0, start - offset), end - offset)}</mark>{base.slice(end - offset)}</> : content}
      </span>
    );
  });
}

export function GrammarFormula({
  entry,
  show = true,
  query,
  className = "text-lg font-bold sm:text-xl",
}: {
  entry: Pick<GrammarEntry, "structure" | "formula">;
  show?: boolean;
  query?: string;
  className?: string;
}) {
  const { structure, formula } = entry;
  if (query && structure.includes(query.trim())) {
    return <span lang="ja" className={"grm-formula " + className}>{lineNodes(formula, show, query)}</span>;
  }
  // Preserve existing slot styles, including slots made of multiple kanji.
  const spans = formula.map(([base, kana], i) => {
    const start = formula.slice(0, i).reduce((sum, [value]) => sum + value.length, 0);
    return { start, end: start + base.length, kana };
  });
  // A symbol such as 時 can also occur inside 時々. Never split a ruby base
  // or repeat the compound reading over each fragment.
  const text: string[] = [];
  let offset = 0;
  for (const token of structure.split(SLOT_SPLIT)) {
    if (!token) continue;
    if (spans.some(s => s.kana && s.start < offset && s.end > offset)) {
      text[text.length - 1] += token;
    } else {
      text.push(token);
    }
    offset += token.length;
  }
  return (
    <span lang="ja" className={"grm-formula " + className}>
      {text.map((part, i) => {
        if (!part) return null;
        const begin = text.slice(0, i).join("").length;
        const cursor = begin + part.length;
        const cls = SLOT.test(part) ? "grm-formula-slot" : /^[+/／]$/.test(part) ? "grm-formula-sep" : undefined;
        return (
          <span key={i} className={cls}>
            {show ? spans.filter(s => s.start < cursor && s.end > begin).map(({ start, end, kana }) =>
              <RubyPart key={start} part={[structure.slice(Math.max(start, begin), Math.min(end, cursor)), kana]} />
            ) : part}
          </span>
        );
      })}
    </span>
  );
}

export function ExampleSentence({
  parts,
  show = true,
  query,
  className = "text-base leading-8 sm:text-[1.05rem]",
}: {
  parts: GrammarPart[];
  show?: boolean;
  query?: string;
  className?: string;
}) {
  return <p lang="ja" className={"grm-sentence " + className}>{lineNodes(parts, show, query)}</p>;
}

export function PatternComparison({ entry, show }: { entry: GrammarEntry; show: boolean }) {
  const tr = useI18n();
  return entry.contrasts?.map(other => (
    <details key={other.id} className="grm-compare">
      <summary>
        <span>{tr("Phân biệt với")}</span>
        <GrammarFormula entry={other} show={show} className="font-semibold" />
      </summary>
      <div className="grm-compare-pair">
        {[entry, other].map((row, i) => (
          <div key={row.id} className="grid min-w-0 content-start gap-2">
            <GrammarFormula entry={row} show={show} className="font-bold" />
            <p className="text-sm leading-6">{i === 0 ? other.note : other.difference}</p>
            <div className="flex items-center justify-between gap-2">
              <ExampleSentence parts={row.sentence} show={show} />
              <SpeakJapaneseButton text={spokenExample(row.sentence)} label={row.structure} />
            </div>
            <p className="text-sm text-muted">{row.example_vi}</p>
          </div>
        ))}
      </div>
    </details>
  ));
}

export function FavoriteButton({
  active,
  busy,
  compact = false,
  onClick,
}: {
  active: boolean;
  busy?: boolean;
  compact?: boolean;
  onClick: () => void;
}) {
  const tr = useI18n();
  const label = active ? tr("Bỏ lưu yêu thích") : tr("Lưu yêu thích");
  return (
    <button
      type="button"
      className="grm-icon-toggle"
      data-active={active ? "favorite" : undefined}
      aria-pressed={active}
      aria-label={label}
      title={label}
      disabled={busy}
      onClick={onClick}
    >
      <Star size={17} fill={active ? "currentColor" : "none"} aria-hidden="true" />
      {!compact && <span>{active ? tr("Đã lưu") : tr("Lưu")}</span>}
    </button>
  );
}

export function MasteredButton({
  mastered,
  busy,
  compact = false,
  onClick,
}: {
  mastered: boolean;
  busy?: boolean;
  compact?: boolean;
  onClick: () => void;
}) {
  const tr = useI18n();
  const label = mastered ? tr("Đã thuộc (bấm để đổi sang Đang học)") : tr("Đánh dấu đã thuộc");
  return (
    <button
      type="button"
      className="grm-icon-toggle"
      data-active={mastered ? "mastered" : undefined}
      aria-pressed={mastered}
      aria-label={label}
      title={label}
      disabled={busy}
      onClick={onClick}
    >
      <svg
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" opacity={mastered ? 1 : 0.45} />
        {mastered && <path d="M8.5 12.4l2.4 2.4 4.8-5.2" pathLength="1" className="grm-check-draw" />}
      </svg>
      {!compact && <span>{mastered ? tr("Đã thuộc") : tr("Đã thuộc?")}</span>}
    </button>
  );
}

// Use the reviewed reading for ambiguous words. Leave the rest of the sentence
// in its original script so the speech engine can distinguish particles and phrasing.
const voiceHints = new Set("間 七 九 描 十分 開 黙 空 声 得 一 米 人 入 何 堪 一目 日本 形 十".split(" "));
export function spokenExample(parts: GrammarPart[]) {
  return parts.map(([base, reading]) => reading && voiceHints.has(base) ? reading : base).join("");
}

export function SpeakJapaneseButton({ text, label }: { text: string; label?: string }) {
  const tr = useI18n();
  const speech = useJapaneseSpeech(text);
  const playing = speech.playing === text;
  const aria = (playing ? tr("Dừng") : tr("Nghe")) + " " + (label ?? tr("ví dụ tiếng Nhật"));
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        className="grm-icon-toggle"
        aria-label={aria}
        title={aria}
        onClick={() => speech.play(text)}
      >
        {playing ? <Square size={15} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
      </button>
      {speech.error && (
        <span role="status" className="text-xs text-accent">
          {tr(speech.error)}
        </span>
      )}
    </span>
  );
}

export function NotationContent() {
  const tr = useI18n();
  return (
    <div className="grid gap-4">
      <div className="overflow-x-auto">
        <table className="grm-notation-table">
          <thead>
            <tr>
              <th>{tr("Ký hiệu")}</th>
              <th>{tr("Cách đọc và áp dụng")}</th>
            </tr>
          </thead>
          <tbody>
            {GRAMMAR_NOTATIONS.map((row) => (
              <tr key={row.symbol}>
                <td className="whitespace-nowrap font-semibold" lang="ja">
                  <span className="grm-formula-slot">{row.symbol}</span>
                </td>
                <td className="text-sm leading-6 text-muted">{row.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="rounded-xl bg-soft p-3.5 text-sm leading-6 text-muted">{GRAMMAR_NOTATION_NOTE}</p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-3 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
          <BookMarked size={14} aria-hidden="true" />
          {tr("Nguồn đối chiếu danh mục:")}
        </span>
        {GRAMMAR_SOURCES.map((src) => (
          <a
            key={src.url}
            href={src.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-1 text-accent hover:underline"
          >
            {src.name}
            <ExternalLink size={12} aria-hidden="true" />
          </a>
        ))}
      </div>
    </div>
  );
}

export function NotationDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const tr = useI18n();
  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="wide"
      title={tr("Bảng ký hiệu ngữ pháp")}
      description={tr("Quy ước viết tắt dùng thống nhất trong 632 mẫu ngữ pháp JLPT N5–N1.")}
    >
      <NotationContent />
    </Dialog>
  );
}
