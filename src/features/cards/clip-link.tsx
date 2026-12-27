"use client";

import { useI18n } from "@/i18n/client";
import { useState } from "react";
import Link from "next/link";
import { stamp } from "../listening/timeline";
import type { Note } from "./model";

export function ClipLink({ note, clip }: { note: string; clip: NonNullable<Note["clips"]>[number] }) {
  const tr = useI18n();
  const [failed, setFailed] = useState(false);
  const query = new URLSearchParams({ code: clip.code, line: clip.line, revision: String(clip.revision) });
  if (!clip.available || failed) return <p className="mt-3 text-sm text-muted">{tr("Đoạn nghe không còn khả dụng.")}</p>;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-4">
      <Link
        prefetch={false}
        href={
          (clip.personal ? "/thu-vien/" : "/luyen-nghe/") +
          clip.code +
          "?cau=" +
          encodeURIComponent(clip.line) +
          "&ban=" +
          clip.revision
        }
        className="inline-flex min-h-11 items-center text-sm font-semibold text-accent"
      >
        {tr("Về câu thoại ·")} {stamp(clip.at_ms / 1000)}
      </Link>
      <audio
        className="min-w-0 max-w-full"
        aria-label={tr("Nghe lại câu đã lưu")}
        preload="none"
        controls
        onPlay={(event) => {
          const audio = event.currentTarget;
          if (
            clip.personal &&
            (audio.currentTime * 1000 < clip.at_ms || audio.currentTime * 1000 >= (clip.end_ms ?? Infinity))
          )
            audio.currentTime = clip.at_ms / 1000;
        }}
        onTimeUpdate={(event) => {
          const audio = event.currentTarget;
          if (clip.personal && clip.end_ms && !audio.paused && audio.currentTime * 1000 >= clip.end_ms) audio.pause();
        }}
        src={
          clip.personal
            ? "/api/v1/library/" +
              clip.code +
              "?v=" +
              clip.revision +
              "#t=" +
              clip.at_ms / 1000 +
              "," +
              (clip.end_ms ?? 0) / 1000
            : "/api/v1/subtitle/" + note + "?" + query
        }
        onError={() => setFailed(true)}
      />
    </div>
  );
}
