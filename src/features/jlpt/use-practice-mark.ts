"use client";

import { useState, useSyncExternalStore } from "react";

const changed = "hanami:jlpt:practice-mark";
function subscribe(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(changed, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(changed, notify);
  };
}

// This is a personal bookmark only. No document, answer key or answers enter storage.
export function usePracticeMark(owner: string, ref: string) {
  const key = [changed, owner, ref].join(":");
  const [failed, setFailed] = useState(false);
  const marked = useSyncExternalStore(subscribe, () => {
    try { return localStorage.getItem(key) === "1"; } catch { return false; }
  }, () => false);

  function toggle() {
    try {
      if (marked) localStorage.removeItem(key);
      else localStorage.setItem(key, "1");
      setFailed(false);
      window.dispatchEvent(new Event(changed));
    } catch { setFailed(true); }
  }
  return { marked, toggle, failed };
}
