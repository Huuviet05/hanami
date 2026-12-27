import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { clockValue, clockAt, companionTime } from "../src/features/private-library/parallel-time.ts";

test("Căn mốc YouTube nhận mili giây, không cuộn giờ hoặc vượt thời lượng", () => {
  const duration = 1584000;
  for (const raw of ["13:55.25", "00:13:55,250"]) assert.equal(clockValue(raw, duration), 835250);
  assert.equal(clockValue(" 0:01.2 ", duration), 1200);
  assert.equal(clockValue("26:24", duration), duration);
  for (const raw of ["", "-1:10", "01:60", "0:4", "26:24.001", "01:00:00", "0:05.0001", "1:24x"])
    assert.equal(clockValue(raw, duration), null);
});
test("Đồng hồ chạy theo thời gian thực kể cả khi tab bị giảm tần suất và khi đổi tốc độ", () => {
  const a = { at: 9000, since: 500, rate: 1.25 };
  assert.equal(clockAt(a, 100, 120000), 9000);
  const at = clockAt(a, 24500, 120000);
  assert.equal(at, 39000);
  const b = { at, since: 24500, rate: 0.75 };
  assert.equal(clockAt(b, 26500, 120000), 40500);
  assert.equal(clockAt(b, 220000, 120000), 120000);
});
test("Tín hiệu YouTube chỉ khớp lần mở hiện tại và không đưa mốc ra ngoài video", () => {
  const m = { source: "hanami-clock", channel: "pair", type: "clock", state: "playing", ms: 1250 };
  const parse = (partial) => companionTime({ ...m, ...partial }, "pair", 10000);
  assert.deepEqual(parse({}), { type: "clock", state: "playing", ms: 1250 });
  assert.equal(parse({ ms: 10300 }).ms, 10000);
  for (const invalid of [
    { source: "other" },
    { channel: "old" },
    { ms: Infinity },
    { ms: -1 },
    { ms: 11001 },
    { ms: 3.1 },
    { state: "other" },
    { type: "seek" },
  ])
    assert.equal(parse(invalid), null);
  assert.equal(companionTime({ ...m, channel: "" }, "", 10000), null);
  assert.deepEqual(parse({ type: "closed" }), { type: "closed" });
});
test("Tiện ích chỉ ghép hai tab đúng phiên, lọc dữ liệu và ngắt kết nối khi đóng bài", () => {
  const key = "26bbba51-99db-4791-aa9f-094df460f122";
  const watch = "https://www.youtube.com/watch?v=longvideo03#hanami-" + key;
  const lesson = "https://hanami-nihongo.vercel.app/thu-vien/" + key;
  const event = () => ({
    addListener(fn) {
      this.emit = fn;
    },
  });
  const onConnect = event();
  runInNewContext(readFileSync(new URL("../companion/relay.js", import.meta.url), "utf8"), {
    URL,
    chrome: { runtime: { onConnect } },
  });
  function port(url, frameId = 0) {
    const p = {
      sender: { url, frameId },
      name: "longvideo03:" + key,
      onMessage: event(),
      onDisconnect: event(),
      received: [],
      closed: false,
      disconnect() {
        this.closed = true;
      },
      postMessage(m) {
        this.received.push(JSON.stringify(m));
      },
    };
    onConnect.emit(p);
    return p;
  }
  for (const url of [
    watch.split("#")[0],
    watch.replace("03", "04"),
    watch.replace("www.youtube.com", "example.org"),
    lesson.replace("vercel.app", "vercel.app.example.com"),
  ])
    assert.equal(port(url).closed, true);
  assert.equal(port(lesson, 2).closed, true);
  const l = port(lesson),
    v = port(watch);
  assert.equal(port(watch).closed, true);
  l.onMessage.emit({ type: "seek", ms: -1 });
  l.onMessage.emit({ type: "seek", ms: 1800001 });
  l.onMessage.emit({ type: "seek", ms: 64500, unknown: 123 });
  assert.deepEqual(
    v.received.map((x) => JSON.parse(x)),
    [{ type: "seek", ms: 64500 }],
  );
  v.onMessage.emit({ type: "clock", ms: 64501, state: "paused", extra: "ignore" });
  assert.deepEqual(
    l.received.map((x) => JSON.parse(x)),
    [{ type: "clock", ms: 64501, state: "paused" }],
  );
  l.onDisconnect.emit();
  assert.ok(v.closed);
  const next = port(lesson),
    other = port(watch);
  other.onDisconnect.emit();
  assert.deepEqual(JSON.parse(next.received[0]), { type: "closed" });
});

test("Video · chờ quảng cáo xong mới tua câu cuối cùng, dừng khi đổi video", () => {
  const location = { href: "https://www.youtube.com/watch?v=longvideo03#hanami-26bbba51-99db-4791-aa9f-094df460f122" };
  let ad = true,
    send;
  const media = { duration: 1584, readyState: 4, currentTime: 3 };
  const player = { classList: { contains: () => ad }, querySelector: () => media };
  const event = () => ({
    addListener(fn) {
      this.emit = fn;
    },
  });
  const port = {
    onDisconnect: event(),
    onMessage: event(),
    postMessage(m) {
      this.last = m;
    },
    disconnect() {
      this.closed = true;
    },
  };
  runInNewContext(readFileSync(new URL("../companion/video.js", import.meta.url), "utf8"), {
    URL,
    location,
    document: { getElementById: () => player },
    window: { addEventListener() {} },
    chrome: { runtime: { connect: () => port } },
    setInterval(fn) {
      send = fn;
      return 1;
    },
    clearInterval() {},
  });
  send();
  assert.equal(port.last.state, "ad");
  assert.equal(port.last.ms, 0);
  port.onMessage.emit({ type: "seek", ms: 36500 });
  port.onMessage.emit({ type: "seek", ms: 835250 });
  assert.equal(media.currentTime, 3);
  ad = false;
  send();
  assert.equal(media.currentTime, 835.25);
  assert.equal(port.last.state, "waiting");
  send();
  assert.equal(port.last.state, "playing");
  assert.equal(port.last.ms, 835250);
  media.readyState = 2;
  send();
  assert.equal(port.last.state, "waiting");
  media.paused = true;
  send();
  assert.equal(port.last.state, "paused");
  location.href = location.href.replace("03", "04");
  send();
  assert.equal(port.closed, true);
});
