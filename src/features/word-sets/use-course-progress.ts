"use client";

import { useEffect, useRef, useState } from "react";
import { readProgress, type Progress, type Review } from "./course-review";

export function useCourseProgress(storage: string, guest: boolean) {
  const key = storage + ":fsrs";
  const [progress, setProgress] = useState<Progress>({});
  const [last, setLast] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const temporary = useRef(false);

  useEffect(() => {
    function read() {
      if (!guest) { setNow(Date.now()); return; }
      if (temporary.current) return;
      try {
        setProgress(readProgress(localStorage.getItem(key)));
        setLast(localStorage.getItem(storage));
      } catch {
        setError("Không đọc được lịch ôn. Bạn vẫn có thể học trong phiên này.");
      }
      setNow(Date.now());
      setReady(true);
    }
    function onChange(e: StorageEvent) {
      if (!e.key || e.key === key || e.key === storage) read();
    }
    const start = window.setTimeout(read, 0);
    const clock = window.setInterval(() => setNow(Date.now()), 10000);
    window.addEventListener("storage", onChange);
    window.addEventListener("focus", read);
    return () => {
      clearTimeout(start);
      clearInterval(clock);
      window.removeEventListener("storage", onChange);
      window.removeEventListener("focus", read);
    };
  }, [storage, key, guest]);

  function remember(value: string | null) {
    try {
      if (value) localStorage.setItem(storage, value);
      else localStorage.removeItem(storage);
    }
    catch { setError("Không lưu được vị trí học trên trình duyệt này."); }
    setLast(value);
  }

  // Kiểm tra lại trước khi ghi để một tab cũ không chấm đè thẻ vừa học.
  function save(id: string, expected: Review | undefined, value: Review | undefined) {
    let latest = progress;
    let writable = false;
    try {
      if (!temporary.current) {
        latest = readProgress(localStorage.getItem(key));
        writable = true;
      }
    } catch { /* Giữ tiến độ trong bộ nhớ nếu trình duyệt chặn lưu trữ. */ }
    if (latest[id]?.schedule.last_review !== expected?.schedule.last_review) {
      setProgress(latest);
      setError("Lịch ôn đã đổi ở tab khác. Hãy mở lại bài để xem lịch mới.");
      return null;
    }
    const updated = { ...latest };
    if (value) updated[id] = value;
    else delete updated[id];
    setProgress(updated);
    setNow(Date.now());
    try {
      if (!writable) throw Error();
      localStorage.setItem(key, JSON.stringify(updated));
      setError("");
    } catch {
      temporary.current = true;
      setError("Chưa lưu được lịch ôn. Tiến độ chỉ được giữ trong phiên này.");
    }
    return updated;
  }

  return { progress, last, remember, save, ready, now, error };
}
