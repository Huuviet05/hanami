import { serviceErrorKey, UserFacingError } from "../../i18n/service-errors";
import { videoMessages, type VideoIssue } from "./video-errors";
import { z } from "zod";
import { maxDuration, track, type Cue } from "./captions";
import { joinParts, maxParts, partCount } from "./video-parts";
import type { Task } from "./local-ai";

const result = z.union([
  z.object({ existing: z.uuid() }),
  z.object({
    title: z.string(),
    duration: z.int().positive().max(maxDuration),
    cues: track,
    index: z
      .int()
      .min(0)
      .max(maxParts - 1),
    total: z.int().min(1).max(maxParts),
    next: z.string().min(1).max(4600).nullable(),
  }),
]);

export type VideoDraft = { id: string; parts: Cue[][]; next?: string; duration?: number; title?: string };
export function videoDraft(id: string): VideoDraft {
  return { id, parts: [] };
}

// The tab holds the current import only. The library sees one completed track.
export async function collectVideo(draft: VideoDraft, task: Task) {
  const { id, parts } = draft;
  while (!draft.duration || parts.length < partCount(draft.duration)) {
    task.signal.throwIfAborted();
    task.status(
      !draft.duration
        ? "Đang kiểm tra video, nhận diện lời Nhật và dịch Việt…"
        : "Đang tạo phụ đề · Phần " + (parts.length + 1) + "/" + partCount(draft.duration) + " · Giữ trang mở",
    );
    const response = await fetch("/api/v1/library/youtube", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, consent: true, cursor: draft.next }),
      signal: task.signal,
      cache: "no-store",
    }).catch((error: unknown) => {
      task.signal.throwIfAborted();
      throw new UserFacingError(serviceErrorKey(error, "Kết nối bị gián đoạn. Thử lại khi có mạng."));
    });
    const body = await response.json().catch(() => null);
    task.signal.throwIfAborted();
    if (response.status === 401 || response.status === 403) throw new UserFacingError("Đăng nhập lại để tạo phụ đề.");
    if (response.status === 410) {
      draft.parts.length = 0;
      draft.next = undefined;
      draft.duration = undefined;
      throw new UserFacingError(videoMessages.EXPIRED);
    }
    const data = result.safeParse(body).data;
    if (!response.ok || !data) {
      const code = body?.code;
      // Older deployments sent only a Vietnamese message. Accept exact matches only.
      const known = typeof code === "string" && Object.hasOwn(videoMessages, code)
        ? videoMessages[code as VideoIssue]
        : Object.values(videoMessages).find(key => key === body?.error);
      throw new UserFacingError(known ?? serviceErrorKey(
        body?.error, "Không nhận được phụ đề. Thử lại hoặc dán bản chép lời.", response.status,
      ));
    }
    if ("existing" in data) return data;
    if (
      data.total !== partCount(data.duration) ||
      data.index !== parts.length ||
      !!data.next !== data.index + 1 < data.total ||
      (draft.duration && data.duration !== draft.duration)
    )
      throw new UserFacingError("Các phần video không khớp. Kiểm tra lại liên kết.");
    parts.push(data.cues);
    draft.duration = data.duration;
    draft.title = data.title;
    draft.next = data.next ?? undefined;
  }
  const duration = draft.duration;
  return { duration, title: draft.title!, cues: joinParts(parts, duration) };
}
