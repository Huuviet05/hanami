export function gradeKey(e: KeyboardEvent) {
  if (
    e.defaultPrevented ||
    e.repeat ||
    e.isComposing ||
    e.keyCode === 229 ||
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    e.shiftKey
  )
    return;
  if (
    e.target instanceof HTMLElement &&
    (e.target.isContentEditable ||
      e.target.closest("input,textarea,select,[role=textbox],[role=combobox],[role=dialog]"))
  )
    return;
  if (/^[1-4]$/.test(e.key)) return Number(e.key) as 1 | 2 | 3 | 4;
}
