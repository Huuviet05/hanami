"use client";

import { useEffect, useMemo, useState } from "react";
import { BookMarked, Check, Circle, Clock3, ExternalLink, Star, Volume2, Square } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Dialog } from "@/components/ui/dialog";
import { stripVietnameseDiacritics } from "@/features/content/shared/text";
import { rubyParts, type Reading } from "@/features/private-library/transcript";
import { useJapaneseSpeech } from "@/features/lesson/speech";
import {
  GRAMMAR_NOTATIONS,
  GRAMMAR_NOTATION_NOTE,
  GRAMMAR_SOURCES,
  type GrammarEntry,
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

const SLOT_REGEX =
  /(V未然形|V可能|V意向|V受身|Vます–|Vます|Vて|Vた|Vない|Vば|V辞|V普通|V常体|Aい|Aな|場所|数量|期間|時点|疑問詞|自動詞|他動詞|時刻|時|人|N|V|S|A|B|[+/／〜～])/g;

/** Hiển thị công thức ngữ pháp nổi bật, tách nhẹ ký hiệu ngữ pháp khỏi phần chữ Nhật */
export function GrammarFormula({
  text,
  query,
  className = "text-lg font-bold sm:text-xl",
}: {
  text: string;
  query?: string;
  className?: string;
}) {
  if (query?.trim()) {
    return (
      <span lang="ja" className={"grm-formula " + className}>
        <HighlightText text={text} query={query} />
      </span>
    );
  }
  const parts = text.split(SLOT_REGEX);
  return (
    <span lang="ja" className={"grm-formula " + className}>
      {parts.map((part, i) => {
        if (!part) return null;
        if (/^[+/／]$/.test(part)) {
          return (
            <span key={i} className="grm-formula-sep">
              {part}
            </span>
          );
        }
        if (
          /^(V未然形|V可能|V意向|V受身|Vます–|Vます|Vて|Vた|Vない|Vば|V辞|V普通|V常体|Aい|Aな|場所|数量|期間|時点|疑問詞|自動詞|他動詞|時刻|時|人|N|V|S)$/.test(
            part,
          )
        ) {
          return (
            <span key={i} className="grm-formula-slot">
              {part}
            </span>
          );
        }
        return <span key={i}>{part}</span>;
      })}
    </span>
  );
}

/** Tạo furigana <ruby><rt> bằng Web Worker Kuromoji có sẵn của Hanami chỉ cho 1–16 câu đang hiển thị */
export function useGrammarReadings(entries: readonly GrammarEntry[], enabled: boolean) {
  const key = useMemo(() => entries.map((e) => e.id).join(","), [entries]);
  const [state, setState] = useState<{ key: string; map: Map<string, Reading[]>; failed?: boolean }>();

  useEffect(() => {
    if (!enabled || !entries.length) return;
    if (state?.key === key) return;
    let active = true;
    let worker: Worker;
    try {
      worker = new Worker("/hanami-reading.js");
    } catch {
      // Browsers with workers disabled should still show the original example.
      const frame = requestAnimationFrame(() => setState({ key, map: new Map(), failed: true }));
      return () => cancelAnimationFrame(frame);
    }
    const fail = () => {
      if (active) setState({ key, map: new Map(), failed: true });
      worker.terminate();
    };
    const timer = window.setTimeout(fail, 30000);
    worker.onerror = (error) => {
      error.preventDefault();
      fail();
    };
    worker.onmessageerror = fail;
    worker.onmessage = ({ data }) => {
      if (!active) return;
      if (!Array.isArray(data?.tokens)) return fail();
      const map = new Map<string, Reading[]>();
      entries.forEach((entry, idx) => {
        const tokens = data.tokens[idx];
        if (Array.isArray(tokens)) {
          map.set(entry.id, rubyParts(entry.example_ja, tokens));
        }
      });
      setState({ key, map });
      worker.terminate();
    };
    worker.postMessage(entries.map((e) => e.example_ja));
    return () => {
      active = false;
      window.clearTimeout(timer);
      worker.terminate();
    };
  }, [enabled, entries, key, state?.key]);

  const matched = state?.key === key;
  return {
    readings: enabled && matched ? state.map : undefined,
    pending: enabled && entries.length > 0 && !matched,
    failed: enabled && matched && !!state.failed,
    retry: () => setState(undefined),
  };
}

export function ExampleSentence({
  text,
  parts,
  query,
  className = "text-base leading-8 sm:text-[1.05rem]",
}: {
  text: string;
  parts?: Reading[];
  query?: string;
  className?: string;
}) {
  if (query?.trim() || !parts?.length) {
    return (
      <p lang="ja" className={className}>
        <HighlightText text={text} query={query} />
      </p>
    );
  }
  return (
    <p lang="ja" className={className}>
      {parts.map(([base, reading], i) =>
        reading ? (
          <ruby key={i}>
            {base}
            <rt>{reading}</rt>
          </ruby>
        ) : (
          <span key={i}>{base}</span>
        ),
      )}
    </p>
  );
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
