"use client";

import { useState } from "react";
import Link from "next/link";
import { stamp } from "../listening/timeline";
import type { Note } from "./model";

export function ClipLink({ note, clip }: { note: string; clip: NonNullable<Note["clips"]>[number] }) {
  const [failed, setFailed] = useState(false);
  const query = new URLSearchParams({ code: clip.code, line: clip.line, revision: String(clip.revision) });
  if (!clip.available || failed) return <p className="mt-3 text-sm text-muted">Đoạn nghe không còn khả dụng.</p>;
  return <div className="mt-2 flex flex-wrap items-center gap-x-4">
    <Link prefetch={false} href={"/luyen-nghe/" + clip.code + "?cau=" + encodeURIComponent(clip.line) + "&ban=" + clip.revision}
      className="inline-flex min-h-11 items-center text-sm font-semibold text-accent">
      Về câu thoại · {stamp(clip.at_ms / 1000)}
    </Link>
    <audio className="min-w-0 max-w-full" aria-label="Nghe lại câu đã lưu" preload="none" controls
      src={"/api/v1/subtitle/" + note + "?" + query} onError={() => setFailed(true)} />
  </div>;
}
