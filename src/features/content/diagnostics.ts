import { localizedError } from "../../i18n/service-errors";
import type { translator } from "@/i18n/messages";

type Translate = ReturnType<typeof translator>;

// The import API and older history records store Vietnamese text. Match only
// known templates. Never run a search/replace over file names, cells or IDs.
const templates = [
  "Dòng {0} · Vị trí trong bộ không hợp lệ, thiếu trường hoặc bị lặp. Kiểm tra tên bộ, Unit, nhóm, Bài và số thứ tự.",
  "Tệp vượt giới hạn {0} MB. Hãy giảm dung lượng hoặc chia nhỏ dữ liệu trước khi tải lên.",
  "Bài {0} phiên bản này đã tồn tại. Tăng số revision hoặc mở bản hiện có để chỉnh sửa.",
  "Dòng {0} · Chỉ điền cột vị trí phẳng hoặc cột placements JSON, không điền cả hai.",
  "Dòng {0} · Câu trợ từ {1} thiếu câu hoàn chỉnh, nghĩa hoặc vai trò trợ từ đúng.",
  "Bài {0} · id {1} đã có phiên bản này. Tăng revision trong tệp để gửi bản sửa.",
  "Tệp {0} đã tồn tại trong {1}. Đổi tên tệp mới để không ghi đè bản đang dùng.",
  "Cùng mặt chữ nhưng khác cách đọc (không tự gộp, ví dụ 開く あく/ひらく hoặc 生) {0}.",
  "Dòng {0} · Câu trợ từ {1} thiếu giải thích lý do phương án {2} chưa phù hợp.",
  "Bài học {0} đã tồn tại ở phiên bản này. Tăng revision nếu muốn tạo bản mới.",
  "Có {0} lượt sao lưu dừng giữa chừng (thiếu thời điểm kết thúc hoặc mã lỗi).",
  "Có {0} tác vụ sao lưu đang chạy quá 90 phút, cần kiểm tra treo tiến trình.",
  "Bài {0}: đã đặt lại chờ xác nhận quyền sử dụng (pending_editor_review).",
  "Bài {0} · {1} không hợp lệ. Câu một lựa chọn chỉ được có một khóa đúng.",
  "Dòng {0} · Đáp án đúng \"{1}\" không khớp với phương án nào có nội dung.",
  "Mã {0} xuất hiện nhiều lần. Chỉ giữ một dòng cho mỗi mã muốn cập nhật.",
  "Có {0} lượt báo thành công nhưng thiếu checksum hoặc dung lượng tệp.",
  "Bài {0} · {1} cần các phương án khác nhau và đúng một khóa hợp lệ.",
  "Cùng chữ viết và cách đọc nhưng khác nghĩa — cần duyệt lại {0}.",
  "Mẫu {0} thiếu công thức, ngữ cảnh, lưu ý hoặc ví dụ song ngữ.",
  "Mục {0} đã xuất bản hoặc lưu trữ. Hãy bỏ qua hoặc tạo mã mới.",
  "Bổ sung cấu trúc, ngữ cảnh, lưu ý và ví dụ song ngữ cho {0}.",
  "Hệ thống bỏ qua trạng thái \"{0}\" và ép về bản nháp (draft).",
  "Hệ thống bỏ qua rights_status \"{0}\" và đặt chờ duyệt quyền.",
  "Liên kết từ {0} trong {1} chưa khớp câu thoại hoặc kho từ.",
  "Còn thiếu {0} bản thu hợp lệ trong kho lesson-audio ({1}).",
  "Dòng {0} · Câu hỏi {1} có phương án trả lời bị trùng nhau.",
  "Kiểm tra phương án, khóa đúng hoặc lời giải tại câu {0}.",
  "Đồng âm nhưng khác nghĩa (không tự gộp, ví dụ 橋/箸) {0}.",
  "Học liệu đã bị chỉnh sửa sau lần nhập (bản {0} → {1}).",
  "Sheet \"{0}\", dòng {1}, cột \"{2}\": vượt quá {3} ký tự.",
  "Bài {0} · {1} thiếu lý do loại trừ cho phương án {2}.",
  "Tệp {0} đã tồn tại. Đổi tên tệp mới để tránh ghi đè.",
  "Tệp âm thanh {0} chưa tồn tại trên Supabase Storage.",
  "Tệp hình ảnh {0} chưa tồn tại trên Supabase Storage.",
  "Dòng {0}: dấu ngoặc kép (\") mở chưa được đóng lại.",
  "Tệp Excel có {0} sheet (vượt giới hạn {1} sheet).",
  "Thiếu tệp ảnh trong kho lesson-media ở câu: {0}.",
  "Cách đọc của {0} phải viết hoàn toàn bằng kana.",
  "Kiểm tra vai thoại hoặc câu tiếng Nhật ở {0}.",
  "Tệp JSON có quá nhiều trường (vượt {0} cột).",
  "Bài {0} · quiz.pass_min_correct vượt số câu.",
  "Mã {0} đã tồn tại trong cùng loại học liệu.",
  "Nhập theo dạng: {0}: lý do chưa phù hợp | …",
  "Nội dung tệp không khớp định dạng .{0}.",
  "Tệp vượt quá giới hạn {0} dòng dữ liệu.",
  "Còn {0} điều kiện chặn từ máy chủ: {1}",
  "Sheet \"{0}\" vượt quá {1} cột cho phép.",
  "Sheet \"{0}\" vượt quá {1} dòng dữ liệu.",
  "JSON không hợp lệ ở dòng {0}, cột {1}.",
  "Bài {0} · {1} không khớp ngữ pháp {2}",
  "Đã có bản dịch cho cả {0} câu thoại.",
  "Sheet {0}, dòng 1, cột {1} bị trùng.",
  "Dòng {0}, cột {1} · trùng trường {2}",
  "Dòng {0}: vượt quá {1} cột cho phép.",
  "Sheet {0}, dòng {1}, cột {2} — {3}.",
  "Diễn tập phục hồi gần nhất vào {0}.",
  "Dòng {0}: một ô vượt quá {1} ký tự.",
  "trong bài học đã xuất bản {0}({1})",
  "{0} câu hỏi hợp lệ (đạt từ {1}).",
  "Chọn một khóa hợp lệ trong: {0}.",
  "Bài {0} · {1} không khớp từ {2}",
  "{0} mẫu ngữ pháp đủ điều kiện.",
  "Tệp JSON vượt quá {0} bản ghi.",
  "Trùng hoàn toàn nội dung {0}.",
  "Trùng một phần nội dung {0}.",
  "Bài {0} · {1} không tồn tại.",
  "Bài {0} · {1} không hợp lệ.",
  "Bài {0} · {1} trùng mã {2}",
  "Thiếu bản dịch ở câu {0}.",
  "Thiếu âm thanh ở câu {0}.",
  "Thiếu hình ảnh ở câu {0}.",
  "trong Kho học liệu ({0})",
  "{0} · {1} · Chủ đề {2}",
  "Bài {0} · id trùng {1}",
  "{0} câu thoại đầy đủ.",
  "Trùng mã ổn định {0}.",
  "Thiếu âm thanh ở {0}.",
  "{0} từ vựng hợp lệ.",
  "trong tệp ({0})",
  "dòng {0}",
  "Dòng {0} · {1}: {2}",
].map(key => ({ key, parts: key.split(/\{\d+\}/) }));

// Use literal delimiters, including both ends, for bounded work on long rows.
function valuesFor(text: string, parts: string[]) {
  const end = parts.length - 1;
  if (!text.startsWith(parts[0]) || !text.endsWith(parts[end])) return;
  const values: string[] = [];
  let start = parts[0].length;
  for (let i = 1; i <= end; i++) {
    const stop = i === end ? text.length - parts[i].length : text.indexOf(parts[i], start);
    if (stop < start) return;
    values.push(text.slice(start, stop));
    start = stop + parts[i].length;
  }
  return values;
}

function fieldError(tr: Translate, reason: string) {
  const localized = tr(reason);
  if (localized !== reason) return localized;
  const length = /^Too (big|small): expected string to have (?:<=|>=)(\d+) characters?$/.exec(reason);
  if (length) return length[1] === "big"
    ? tr("Giá trị phải có tối đa {0} ký tự.", length[2])
    : tr("Giá trị phải có ít nhất {0} ký tự.", length[2]);
  return tr("Giá trị chưa hợp lệ. Kiểm tra định dạng và giới hạn của trường.");
}

export function diagnostic(tr: Translate, text: string, depth = 0): string {
  if (tr.locale === "vi" || !text) return text;
  const direct = tr(text);
  if (direct !== text || depth >= 3) return direct;
  for (const { key, parts } of templates) {
    const values = valuesFor(text, parts);
    if (!values) continue;
    // Only these arguments are themselves system messages. All others
    // (including column names that happen to match UI labels) are data.
    if (key === "Dòng {0} · {1}: {2}") {
      values[2] = fieldError(tr, values[2]);
    } else if (key === "Sheet {0}, dòng {1}, cột {2} — {3}.") {
      values[3] = tr(values[3]);
    } else if (key === "Còn {0} điều kiện chặn từ máy chủ: {1}") {
      values[1] = diagnosticError(tr, values[1], depth + 1);
    } else if (key === "trong tệp ({0})" || /^(Trùng|Cùng|Đồng âm) /.test(key)) {
      values[0] = diagnostic(tr, values[0], depth + 1);
    } else if (key === "Tệp vượt quá giới hạn {0} dòng dữ liệu.") {
      values[0] = values[0].replaceAll(".", ",");
    }
    return tr(key, ...values);
  }
  return text;
}

// Select the strict fallback only at error boundaries. Other diagnostic
// fields may contain a file name, label or example supplied by the author.
export function diagnosticError(tr: Translate, value: unknown, depth = 0): string {
  if (!value) return "";
  if (typeof value !== "string") return localizedError(tr, value);
  const text = diagnostic(tr, value, depth);
  return text === value ? localizedError(tr, value) : text;
}
