import { visit } from "jsonc-parser";

// JSON.parse alone would silently discard the first occurrence of a repeated answer key.
export function parseJson(source: string): { error: string } | { data: unknown } {
  const stack: Set<string>[] = [];
  let problem = "";
  visit(
    source,
    {
      onObjectBegin() {
        stack.push(new Set());
      },
      onObjectEnd() {
        stack.pop();
      },
      onObjectProperty(key, _, _len, line, column, path) {
        const current = stack.at(-1);
        if (current?.has(key))
          problem ||=
            "Dòng " +
            (line + 1) +
            ", cột " +
            (column + 1) +
            " · trùng trường " +
            [...path(), key].join(".").slice(0, 180);
        current?.add(key);
      },
      onError(code, offset, len, line, column) {
        problem ||= "JSON không hợp lệ ở dòng " + (line + 1) + ", cột " + (column + 1) + ".";
      },
    },
    { allowTrailingComma: false, disallowComments: true },
  );
  if (problem) return { error: problem };
  try {
    return { data: JSON.parse(source) };
  } catch {
    return { error: "Tệp JSON không hợp lệ." };
  }
}
