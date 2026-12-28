import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { translator } from "../src/i18n/messages.ts";
import { localizedError, serviceErrorKey, UserFacingError } from "../src/i18n/service-errors.ts";
import { diagnosticError } from "../src/features/content/diagnostics.ts";
import { videoMessages } from "../src/features/private-library/video-errors.ts";
import { collectVideo, videoDraft } from "../src/features/private-library/video-job.ts";
import { send } from "../src/features/private-library/client.ts";
import { manage } from "../src/features/private-library/manage.ts";

const messages = name => JSON.parse(readFileSync(new URL("../src/i18n/" + name + ".json", import.meta.url), "utf8"));
const en = translator("en", messages("en"));
const ja = translator("ja", messages("ja"));
const raw = "private-test-id · lỗi từ dịch vụ · https://example.invalid/private";
const blocked = "Bạn không có quyền thực hiện thao tác này.";
const timeout = "Dịch vụ phản hồi quá lâu. Hãy thử lại.";
const temporary = "Dịch vụ tạm thời không khả dụng. Hãy thử lại sau.";
const offline = "Kết nối bị gián đoạn. Thử lại khi có mạng.";
const retry = "Chưa thể hoàn tất thao tác. Hãy thử lại sau.";

test("Browser, Firebase, PostgREST and Storage errors retain only safe translatable keys", () => {
  for (const [issue, expected] of [
    [new TypeError("Failed to fetch " + raw), offline],
    [new DOMException(raw, "TimeoutError"), timeout],
    [new DOMException(raw, "NotAllowedError"), "Trình duyệt đã chặn thao tác. Kiểm tra quyền của trang rồi thử lại."],
    [new DOMException(raw, "QuotaExceededError"), "Trình duyệt đã hết dung lượng lưu trữ. Hãy giải phóng dung lượng rồi thử lại."],
    [new DOMException(raw, "NotReadableError"), "Không đọc được tệp. Hãy chọn lại tệp trên thiết bị."],
    [new DOMException(raw, "AbortError"), "Đã dừng. Có thể thử lại."],
    [{ code: "auth/network-request-failed", message: raw }, offline],
    [{ code: "auth/too-many-requests", message: raw }, "Có quá nhiều yêu cầu. Chờ ít phút rồi thử lại."],
    [{ code: "PGRST301", details: raw }, "Hãy đăng nhập lại rồi thử tiếp."],
    [{ code: "PGRST003", message: raw }, timeout],
    [{ code: "42501", message: raw }, blocked],
    [{ statusCode: "413", message: raw }, "Dữ liệu quá lớn. Hãy giảm dung lượng rồi thử lại."],
    [{ status: 503, data: raw }, temporary],
    [new Error(raw), retry], [{ message: { code: raw }, status: {} }, retry], [null, retry],
  ]) {
    const key = serviceErrorKey(issue);
    assert.equal(key, expected);
    for (const tr of [en, ja]) {
      assert.notEqual(tr(key), key);
      assert.doesNotMatch(tr(key), /private-test-id/);
    }
  }
  assert.equal(serviceErrorKey(new UserFacingError("Chọn ít nhất một tệp.")), "Chọn ít nhất một tệp.");
});

test("Unknown API messages and embedded workflow failures do not reach the English or Japanese UI", () => {
  for (const tr of [en, ja]) {
    const admin = translator(tr.locale, messages("admin-" + tr.locale), tr);
    assert.equal(localizedError(tr, raw), tr(retry));
    assert.equal(localizedError(tr, { message: raw, status: 504 }), tr(timeout));
    assert.equal(localizedError(tr, "permission denied for table " + raw), tr(blocked));
    assert.equal(diagnosticError(admin, "Còn 3 điều kiện chặn từ máy chủ: " + raw),
      admin("Còn {0} điều kiện chặn từ máy chủ: {1}", 3, tr(retry)));
    assert.equal(diagnosticError(admin, "Tệp 水.csv đã tồn tại. Đổi tên tệp mới để tránh ghi đè."),
      admin("Tệp {0} đã tồn tại. Đổi tên tệp mới để tránh ghi đè.", "水.csv"));
    assert.equal(tr(raw), raw);
    for (const key of Object.values(videoMessages)) assert.notEqual(tr(key), key);
  }
});

test("YouTube accepts only known Hanami codes or exact legacy messages, including when offline", async t => {
  const replies = [
    Response.json({ code: "VIDEO_READ", error: raw }, { status: 502 }),
    Response.json({ error: videoMessages.BAD_TIMING }, { status: 422 }),
    Response.json({ code: "__proto__", error: raw }, { status: 504 }),
    new Response("<html>" + raw, { status: 502 }),
  ];
  t.mock.method(globalThis, "fetch", async () => {
    if (replies.length) return replies.shift();
    throw new TypeError("Failed to fetch " + raw);
  });
  const draft = videoDraft("longvideo01");
  const task = { status: () => {}, signal: new AbortController().signal };
  for (const message of [videoMessages.VIDEO_READ, videoMessages.BAD_TIMING, timeout, temporary, offline]) {
    await assert.rejects(collectVideo(draft, task), { message });
    assert.deepEqual(draft.parts, []);
  }
});

test("Library and folder operations keep conflict hints and reject arbitrary service payloads", async t => {
  const replies = [
    Response.json({ error: "conflict" }, { status: 409 }),
    Response.json({ error: raw }, { status: 503 }),
    Response.json({ error: "constructor" }, { status: 403 }),
  ];
  t.mock.method(globalThis, "fetch", async () => replies.shift());
  await assert.rejects(send({ action: "edit" }), { message: "Bản trên máy chủ đã thay đổi. Bản sửa của bạn vẫn ở đây." });
  await assert.rejects(send({ action: "begin" }), { message: temporary });
  await assert.rejects(manage({ action: "move" }), { message: blocked });
});
