import { UserFacingError } from "../../i18n/service-errors";
import { fingerprint, send, upload, type Preview } from "./client";
import { linkedVideo } from "./transcript";
import type { Task } from "./local-ai";

type Request = {
  title: string;
  origin: string;
  rights: "personal" | "own" | "licensed";
  expires_at: string | null;
  resume?: string;
};
export async function storeSource(preview: Preview, details: Request, { signal, status }: Task) {
  status("Đang kiểm tra trùng…");
  const { duration, kind, media, cues } = preview;
  const video = linkedVideo({ ...details, kind });
  const hash = await fingerprint(video ? new File([details.origin], "video.txt") : media, cues);
  signal.throwIfAborted();
  const start = await send(
    {
      action: "begin",
      ...details,
      bytes: media?.size ?? 0,
      kind,
      confirmed: true,
      duration,
      cues,
      fingerprint: hash,
    },
    signal,
  );
  if (!start.id) throw new UserFacingError("Chưa nhận được mã nhập.");
  if (start.state !== "done") {
    if (media) {
      status("Đang tải 0%");
      await upload(start.id, media, signal, (n) => status("Đang tải " + n + "%"));
    }
    status("Đang xác minh nguồn…");
    await send({ action: "finish", id: start.id, duration }, signal);
  }
  signal.throwIfAborted();
  return "/thu-vien/" + start.id + (start.state === "done" ? "?trung=1" : "");
}
