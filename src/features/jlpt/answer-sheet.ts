export const maxItems = 200;

export function parseKey(input: string, size: number): number[] | null {
  const key = input.replace(/[１-４]/g, (x) => String(x.charCodeAt(0) - 0xff10)).replace(/\s/g, "");
  if (!Number.isInteger(size) || size < 1 || size > maxItems || key.length !== size || !/^[1-4]+$/.test(key)) return null;
  return Array.from(key, Number);
}

export function selfCheck(marks: readonly number[], key: readonly number[]) {
  if (marks.length !== key.length || marks.length < 1 || marks.length > maxItems ||
      marks.some((v) => !Number.isInteger(v) || v < 0 || v > 4) ||
      key.some((v) => !Number.isInteger(v) || v < 1 || v > 4)) {
    throw new RangeError("Invalid sheet");
  }
  const blank = marks.filter((m) => m === 0).length;
  const correct = marks.filter((m, i) => m === key[i]).length;
  return { correct, blank, wrong: marks.length - correct - blank };
}
