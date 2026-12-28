import { UserFacingError } from "../../i18n/service-errors";
import { splitTurns } from "./video-sentences";
import { checkTrack, type Cue } from "./captions";

export const partCount = (duration: number) => (duration <= 300000 ? 1 : Math.ceil(duration / 210000));
export const maxParts = partCount(1800000);

export function windowFor(duration: number, index: number) {
  const total = partCount(duration);
  if (!Number.isInteger(index) || index < 0 || index >= total) throw new UserFacingError("Phần video không hợp lệ.");
  const boundary = (i: number) => Math.round((duration * i) / total / 1000) * 1000;
  const from = boundary(index),
    until = Math.min(duration, boundary(index + 1));
  return {
    index,
    total,
    from,
    until,
    start: Math.max(0, from - 4000),
    end: Math.min(duration, until + 4000),
  };
}
export type Clip = ReturnType<typeof windowFor>;

// Adjacent clips see the same 8 seconds. Join matching speech once, or choose
// the closest cut to the middle if segmentation differs.
const plain = (line: Cue) => line.ja.normalize("NFKC").replace(/[\s\p{P}\p{S}]/gu, "");
const middle = (line: Cue) => (line.start + line.end) / 2;

// Allow a single kanji/kana spelling change inside a long match, e.g.
// 今 vs いま. Require the text on both sides, never just a shared ending.
function extendsTurn(tail: string, prefix: string) {
  if (prefix.startsWith(tail)) return prefix.length > tail.length;
  if (tail.length < 14) return false;
  let i = 0;
  while (i < tail.length && tail[i] === prefix[i]) i++;
  if (i < 3) return false;
  const a = tail.slice(i),
    b = prefix.slice(i);
  for (let size = 1; size <= 4; size++) {
    const kanji = /^\p{Script=Han}$/u;
    const kana = /^\p{Script=Hiragana}+$/u;
    const [x, y] = kanji.test(a[0]) ? [1, size] : [size, 1];
    if (
      !(x === 1 && kanji.test(a[0]) && kana.test(b.slice(0, y))) &&
      !(y === 1 && kanji.test(b[0]) && kana.test(a.slice(0, x)))
    )
      continue;
    const rest = a.slice(x);
    if (rest.length >= 8 && b.slice(y).startsWith(rest) && b.length > rest.length + y) return true;
  }
  return false;
}

function append(left: Cue[], right: Cue[], boundary: number) {
  if (!left.length || !right.length) return left.concat(right);
  const lastLeft = left.at(-1)!;
  if (lastLeft.end <= right[0].start) return left.concat(right);
  // A sentence cut off at the end of a clip may be several complete
  // replies in the next clip. Match the whole prefix before single cues.
  const tail = plain(lastLeft);
  if (tail.length >= 8) {
    for (let j = 0; j < right.length && right[j].start <= boundary + 4000; j++) {
      if (Math.abs(right[j].start - lastLeft.start) > 3000) continue;
      let prefix = "";
      for (let k = j; k < right.length && right[k].start < lastLeft.end; k++) {
        prefix += plain(right[k]);
        if (extendsTurn(tail, prefix)) {
          const before = left.slice(0, -1);
          const previous = before.at(-1)?.end ?? 0;
          while (j > 0 && right[j - 1].start >= previous) j--;
          return before.concat(right.slice(j));
        }
        if (prefix.length > tail.length + 4 || k - j >= 6) break;
      }
    }
  }
  let anchor: { i: number; j: number; score: number } | undefined;
  for (let i = left.length - 1; i >= 0 && left[i].end >= boundary - 4000; i--) {
    const a = left[i],
      text = plain(a);
    if (!text) continue;
    for (let j = 0; j < right.length && right[j].start <= boundary + 4000; j++) {
      const b = right[j];
      const delta = Math.abs(middle(a) - middle(b));
      if (delta > 2000 || Math.min(a.end, b.end) <= Math.max(a.start, b.start)) continue;
      const other = plain(b);
      if (
        text !== other &&
        (Math.min(text.length, other.length) < 5 || (!text.includes(other) && !other.includes(text)))
      )
        continue;
      const score = delta + Math.abs(middle(a) - boundary) + (text.length < 3 ? 2500 : 0);
      if (!anchor || anchor.score > score) anchor = { i, j, score };
    }
  }
  if (anchor) {
    const { i, j } = anchor;
    const useLeft = plain(left[i]).length >= plain(right[j]).length;
    const selected = useLeft ? left[i] : right[j];
    // A long line on one side may cover several shorter replies on the other.
    let cutLeft = i,
      cutRight = j + 1;
    if (useLeft) {
      while (
        cutRight < right.length &&
        right[cutRight].start <= selected.end &&
        plain(right[cutRight]).length >= 3 &&
        plain(selected).includes(plain(right[cutRight]))
      )
        cutRight++;
    } else {
      while (
        cutLeft > 0 &&
        left[cutLeft - 1].end >= selected.start &&
        plain(left[cutLeft - 1]).length >= 3 &&
        plain(selected).includes(plain(left[cutLeft - 1]))
      )
        cutLeft--;
    }
    return [...left.slice(0, cutLeft), selected, ...right.slice(cutRight)];
  }
  const pivot = Math.min(boundary, lastLeft.end);
  // Prefer the start of an utterance. A midpoint cut can discard both
  // halves of a sentence when only one window transcribed it.
  const before = left.filter((c) => c.start < pivot);
  const after = right.filter((c) => c.start >= pivot);
  if (!before.length) return right;
  if (!after.length) return left;
  const preceding = right[right.length - after.length - 1];
  if (preceding && preceding.start >= before.at(-1)!.end) after.unshift(preceding);
  const last = before.at(-1),
    first = after[0];
  if (last && first && last.end > first.start && plain(last) === plain(first)) after.shift();
  return before.concat(after);
}

export function joinParts(parts: Cue[][], duration: number) {
  if (parts.length !== partCount(duration)) throw new UserFacingError("Thiếu một phần video.");
  const rows = parts
    .map((part) => part.flatMap(splitTurns))
    .reduce((all, part, i) => append(all, part, windowFor(duration, i).from), [] as Cue[])
    .map((c, i) => ({ ...c, id: "a" + i }));
  if (!rows.length) throw new UserFacingError("Không nhận ra lời thoại tiếng Nhật.");
  for (let i = 1; i < rows.length; i++) {
    const previous = rows[i - 1],
      next = rows[i];
    if (previous.start >= next.start || previous.end - next.start > 4000)
      throw new UserFacingError("Mốc nối giữa các đoạn chưa khớp. Thử dán bản chép lời.");
    previous.end = Math.min(previous.end, next.start);
  }
  checkTrack(rows, duration);
  return rows;
}
