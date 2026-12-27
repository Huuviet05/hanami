function blocked(e: KeyboardEvent, allowShift = false) {
  return (
    e.defaultPrevented ||
    e.repeat ||
    e.isComposing ||
    e.keyCode === 229 ||
    e.altKey ||
    e.metaKey ||
    (!allowShift && e.shiftKey) ||
    (e.target instanceof Element &&
      !!e.target.closest("input,textarea,select,[contenteditable],[role=textbox],[role=combobox],[role=dialog],[role=menu]"))
  );
}

export function isUndoKey(e: KeyboardEvent) {
  return e.ctrlKey && e.key.toLowerCase() === "z" && !blocked(e);
}

export function gradeKey(e: KeyboardEvent) {
  if (e.ctrlKey || blocked(e)) return;
  if (/^[1-4]$/.test(e.key)) return Number(e.key) as 1 | 2 | 3 | 4;
}

export function speechKey(e: KeyboardEvent) {
  return !e.ctrlKey && e.key.toLowerCase() === "r" && !blocked(e,true);
}
