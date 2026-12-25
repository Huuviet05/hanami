const rows: [string, string, "basic" | "dakuten", string, string][] = [
  ["a", "Hàng あ", "basic", "あいうえお", "a i u e o"],
  ["ka", "Hàng か", "basic", "かきくけこ", "ka ki ku ke ko"],
  ["sa", "Hàng さ", "basic", "さしすせそ", "sa shi su se so"],
  ["ta", "Hàng た", "basic", "たちつてと", "ta chi tsu te to"],
  ["na", "Hàng な", "basic", "なにぬねの", "na ni nu ne no"],
  ["ha", "Hàng は", "basic", "はひふへほ", "ha hi fu he ho"],
  ["ma", "Hàng ま", "basic", "まみむめも", "ma mi mu me mo"],
  ["ya", "Hàng や", "basic", "や　ゆ　よ", "ya - yu - yo"],
  ["ra", "Hàng ら", "basic", "らりるれろ", "ra ri ru re ro"],
  ["wa", "Hàng わ", "basic", "わ　　　を", "wa - - - wo"],
  ["n", "Chữ ん", "basic", "ん　　　　", "n - - - -"],
  ["ga", "Hàng が", "dakuten", "がぎぐげご", "ga gi gu ge go"],
  ["za", "Hàng ざ", "dakuten", "ざじずぜぞ", "za ji zu ze zo"],
  ["da", "Hàng だ", "dakuten", "だぢづでど", "da ji zu de do"],
  ["ba", "Hàng ば", "dakuten", "ばびぶべぼ", "ba bi bu be bo"],
  ["pa", "Hàng ぱ", "dakuten", "ぱぴぷぺぽ", "pa pi pu pe po"],
];
export const kana = rows.flatMap(([, , , letters, roman]) =>
  Array.from(letters, (h, i) =>
    h === "　" ? null : { h, k: String.fromCharCode(h.charCodeAt(0) + 96), roman: roman.split(" ")[i] },
  ),
);

export type KanaRow = {
  id: string;
  label: string;
  group: "basic" | "dakuten";
  chars: { h: string; k: string; roman: string }[];
};

export const kanaRows: KanaRow[] = rows.map(([id, label, group, letters, roman]) => ({
  id,
  label,
  group,
  chars: Array.from(letters, (h, i) =>
    h === "　" ? null : { h, k: String.fromCharCode(h.charCodeAt(0) + 96), roman: roman.split(" ")[i] },
  ).filter((item): item is { h: string; k: string; roman: string } => item !== null),
}));

export type KanaScript = "hiragana" | "katakana";
export type KanaDirection = "char_to_sound" | "sound_to_char";

export type GeneratedKanaItem = {
  question_id: string;
  prompt: string;
  prompt_ja: string | null;
  choices: Record<string, string>;
  option_order: string[];
  correct_option_id: string;
  explanation_vi: string;
};

export type KanaGenerationResult =
  | { ok: true; items: GeneratedKanaItem[]; available: number; requested: number }
  | {
      ok: false;
      reason: "NO_ROWS" | "TOO_FEW_OPTIONS" | "INSUFFICIENT_QUESTIONS";
      available: number;
      requested: number;
      message_vi: string;
    };

function shuffle<T>(list: T[], rng: () => number): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

const optionLetters = ["A", "B", "C", "D"];

export function generateKanaQuestions({
  script,
  rows: chosenRowIds,
  direction,
  count,
  allowFewer = false,
  rng = Math.random,
}: {
  script: KanaScript;
  rows: string[];
  direction: KanaDirection;
  count: number;
  allowFewer?: boolean;
  rng?: () => number;
}): KanaGenerationResult {
  const rowSet = new Set(chosenRowIds);
  const selectedRows = kanaRows.filter((row) => rowSet.has(row.id));
  if (!selectedRows.length) {
    return {
      ok: false,
      reason: "NO_ROWS",
      available: 0,
      requested: count,
      message_vi: "Chọn ít nhất một hàng chữ để tạo bài luyện.",
    };
  }
  const pool = selectedRows.flatMap((row) => row.chars);
  const charOf = (c: { h: string; k: string }) => (script === "hiragana" ? c.h : c.k);
  const promptOf = (c: { h: string; k: string; roman: string }) =>
    direction === "char_to_sound" ? charOf(c) : c.roman;
  const answerOf = (c: { h: string; k: string; roman: string }) =>
    direction === "char_to_sound" ? c.roman : charOf(c);

  const distinctTargets = [...new Set(pool.map(answerOf))];
  if (distinctTargets.length < 4) {
    return {
      ok: false,
      reason: "TOO_FEW_OPTIONS",
      available: distinctTargets.length,
      requested: count,
      message_vi: `Phạm vi hiện có chỉ có ${distinctTargets.length} phương án khác nhau. Hãy chọn thêm hàng chữ (tối thiểu 4 chữ có âm đọc khác nhau).`,
    };
  }

  const seenPrompts = new Set<string>();
  const seenAnswers = new Set<string>();
  const candidates = shuffle(pool, rng).filter((entry) => {
    const p = promptOf(entry);
    const a = answerOf(entry);
    if (seenPrompts.has(p) || seenAnswers.has(a)) return false;
    seenPrompts.add(p);
    seenAnswers.add(a);
    return true;
  });

  if (candidates.length < count && !allowFewer) {
    return {
      ok: false,
      reason: "INSUFFICIENT_QUESTIONS",
      available: candidates.length,
      requested: count,
      message_vi: `Chỉ có ${candidates.length} câu khác nhau trong phạm vi đã chọn (yêu cầu ${count}). Bạn có thể làm ${candidates.length} câu hoặc chọn thêm hàng.`,
    };
  }

  const chosen = candidates.slice(0, Math.min(count, candidates.length));
  const scriptName = script === "hiragana" ? "Hiragana" : "Katakana";

  const items: GeneratedKanaItem[] = chosen.map((target) => {
    const correctLabel = answerOf(target);
    const distractors = shuffle(
      distinctTargets.filter((value) => value !== correctLabel),
      rng,
    ).slice(0, 3);
    const allLabels = shuffle([correctLabel, ...distractors], rng);
    const choices: Record<string, string> = {};
    let correctId = "A";
    allLabels.forEach((label, idx) => {
      const key = optionLetters[idx]!;
      choices[key] = label;
      if (label === correctLabel) correctId = key;
    });
    const letter = charOf(target);
    return {
      question_id: `kana:${script}:${letter}:${direction}`,
      prompt:
        direction === "char_to_sound"
          ? `Chữ ${scriptName} này đọc là gì?`
          : `Chữ ${scriptName} nào có âm đọc “${target.roman}”?`,
      prompt_ja: direction === "char_to_sound" ? letter : null,
      choices,
      option_order: shuffle(Object.keys(choices), rng),
      correct_option_id: correctId,
      explanation_vi:
        direction === "char_to_sound"
          ? `${letter} trong ${scriptName} đọc là ${target.roman}.`
          : `Âm ${target.roman} trong ${scriptName} được viết là ${letter}.`,
    };
  });

  return { ok: true, items, available: candidates.length, requested: count };
}
