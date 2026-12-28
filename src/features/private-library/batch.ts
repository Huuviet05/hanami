import { UserFacingError } from "../../i18n/service-errors";
import { prepare } from "./client";
import { storeSource } from "./import-job";
import { asMp3, transcribe, translateMissing, type Task } from "./local-ai";
import { placeUpload } from "./manage";
import { checkTrack } from "./captions";

export type Group = { name: string; media?: File; subtitles?: File; error?: string };
export function groupFiles(files: File[]) {
  const map = new Map<string, Group>();
  for (const file of files) {
    const name = file.name.replace(/\.[^.]+$/, "");
    const key = name.normalize("NFC").toLowerCase();
    const row = map.get(key) ?? { name };
    const field = /\.(srt|vtt)$/i.test(file.name)
      ? "subtitles"
      : /\.(mp3|mp4|wav|m4a|mov)$/i.test(file.name)
        ? "media"
        : null;
    if (!field || !name) row.error = "Tên hoặc định dạng chưa hỗ trợ.";
    else if (row[field]) row.error = "Trùng tên. Chỉ ghép một tệp nghe và một phụ đề.";
    else row[field] = file;
    map.set(key, row);
  }
  return Array.from(map.values());
}
export async function importGroup(
  row: Group,
  rights: "personal" | "own",
  folder: string | null,
  auto: boolean,
  task: Task,
) {
  if (row.error) throw new UserFacingError(row.error);
  let media = row.media;
  if (media && /\.(wav|m4a|mov)$/i.test(media.name)) media = await asMp3(media, task.signal);
  const data = await prepare(media, row.subtitles);
  task.signal.throwIfAborted();
  if (auto) {
    if (media && !data.cues.length) data.cues = await transcribe(media, data.duration, task);
    if (data.cues.some((c) => !c.vi)) data.cues = await translateMissing(data.cues, task);
  }
  if (checkTrack(data.cues, data.duration).length) throw new UserFacingError("Có câu chồng mốc. Hãy nhập riêng để kiểm tra.");
  const path = await storeSource(
    data,
    {
      title: row.name.slice(0, 140),
      origin: (row.media ?? row.subtitles)!.name.slice(0, 240),
      rights,
      expires_at: null,
    },
    task,
  );
  await placeUpload(path, folder);
  return path.includes("?trung=1") ? "Đã có trong thư viện, giữ nguyên vị trí." : "Đã nhập";
}
