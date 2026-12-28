import type { translator } from "@/i18n/messages";

type Translate = ReturnType<typeof translator>;

// File parsers and the speech worker report Vietnamese diagnostics. Only
// format their known message shapes here, never titles, captions or file names.
export function libraryFeedback(tr: Translate, message: string) {
  if (tr.locale === "vi" || !message) return message;
  const issue = /^(Dòng|Câu) (\d+) (.+)$/.exec(message);
  if (issue) {
    const [, kind, index, detail] = issue;
    const template = "{0} " + detail;
    const location = kind === "Dòng" ? tr("Dòng {0}", index) : tr("Câu {0}", index);
    return tr(template) === template ? tr(message) : tr(template, location);
  }
  const upload = /^Đang tải (\d+)%$/.exec(message);
  if (upload) return tr("Đang tải {0}%", upload[1]);
  const part = /^Đang tạo phụ đề · Phần (\d+\/\d+) · Giữ trang mở$/.exec(message);
  if (part) return tr("Đang tạo phụ đề · Phần {0} · Giữ trang mở", part[1]);
  const local = /^Đang dịch tại máy · (\d+\/\d+)$/.exec(message);
  if (local) return tr("Đang dịch tại máy · {0}", local[1]);
  const speech = /^Đang nghe tiếng Nhật · (\d+)%$/.exec(message);
  if (speech) return tr("Đang nghe tiếng Nhật · {0}%", speech[1]);
  const step = /^Đang dịch bước ([12]) · (\d+\/\d+)$/.exec(message);
  if (step) return tr("Đang dịch bước {0} · {1}", step[1], step[2]);
  const model = /^Đang (?:chuẩn bị|nạp) bộ (nhận diện tiếng Nhật|dịch Nhật – Anh|dịch Anh – Việt)(?:…| · (\d+) MB)$/.exec(message);
  if (model) return model[2]
    ? tr("Đang nạp bộ {0} · {1} MB", tr(model[1]), model[2])
    : tr("Đang chuẩn bị bộ {0}…", tr(model[1]));
  return tr(message);
}
