import { test } from "node:test";
import assert from "node:assert/strict";
import { transport } from "../src/features/private-library/youtube-transport.ts";

function harness(start = 0, reload) {
  let clock = 0;
  const calls = [],
    events = [];
  const control = transport(
    start,
    {
      tick: (landed) => events.push(["tick", control.media.currentTime, landed]),
      status: (s) => events.push(s),
      pause: () => events.push("pause"),
      stalled: (at) => events.push(["stall", at]),
      retry: (at) => events.push(["retry", at]),
      reload,
    },
    () => clock,
  );
  const video = {
    time: 0,
    state: 2,
    rate: 1,
    getCurrentTime() {
      return this.time;
    },
    getPlayerState() {
      return this.state;
    },
    getPlaybackRate() {
      return this.rate;
    },
    setPlaybackRate(n) {
      this.rate = n;
    },
    seekTo(n) {
      calls.push(n);
    },
    playVideo() {
      calls.push("play");
    },
    pauseVideo() {
      calls.push("pause");
    },
  };
  function sample(at, state = 1, ms = 80) {
    clock += ms;
    video.state = state;
    video.time = at;
    control.tick();
  }
  return { control, video, sample, calls, events, media: control.media };
}

test("Player · chọn câu trước khi sẵn sàng, chỉ chạy câu cuối và khôi phục tốc độ", async () => {
  const { control, video, sample, events, calls, media } = harness(1);
  media.currentTime = 35;
  await media.play();
  media.currentTime = 835.25;
  await media.play();
  control.attach(video, 1.25);
  assert.deepEqual(calls, [835.25, "play"]);
  assert.equal(video.rate, 1.25);
  sample(835.25);
  sample(835.25);
  assert.equal(media.currentTime, 1);
  assert.equal(media.seeking, true);
  sample(835.36);
  assert.equal(media.seeking, false);
  assert.deepEqual(events.at(-1), ["tick", 835.36, true]);
});

test("Player · tua ngược bỏ mốc cũ, không lưu lúc tạm dừng do tải và chỉ căn lại một lần", async () => {
  const { control, video, sample, events, calls, media } = harness();
  control.attach(video, 1);
  sample(912);
  media.currentTime = 12.5;
  await media.play();
  control.state(2);
  sample(913, 1, 850);
  sample(914, 1, 1950);
  assert.deepEqual(calls, [12.5, "play", 12.5]);
  assert.equal(media.currentTime, 912);
  assert.ok(!events.includes("pause"));
  sample(12.48);
  sample(12.57);
  assert.equal(media.currentTime, 12.57);
  control.state(2);
  assert.equal(events.filter((e) => e === "pause").length, 1);
});

test("Player · không coi số giây IFrame báo khi đang tải là tiến độ thật", async () => {
  const { control, video, sample, events, media } = harness();
  control.attach(video, 1);
  sample(9.32);
  media.currentTime = 1560.5;
  await media.play();
  sample(1560.5, 3, 2000);
  sample(1560.5, 3, 10500);
  sample(1560.5, 3, 13000);
  assert.deepEqual(events.slice(-2), ["waiting", ["stall", 1560.5]]);
  assert.equal(media.currentTime, 9.32);
  control.stop();
  media.currentTime = 36.5;
  await media.play();
  assert.deepEqual(events.at(-1), ["retry", 36.5]);
});

test("Player · tạm dừng, bị chặn tự phát và chuyển tab không kích hoạt tải lại", async () => {
  const { control, video, sample, events, media } = harness();
  control.attach(video, 1);
  await media.play();
  control.autoplayBlocked();
  sample(0, 2, 22000);
  assert.deepEqual(events, ["blocked"]);
  control.state(1);
  sample(1.2);
  sample(1.2, 3, 8000);
  control.visible();
  sample(1.2, 3, 6000);
  media.pause();
  sample(1.2, 2, 23000);
  assert.equal(control.wantsPlay(), false);
  assert.ok(!events.some((e) => e[0] === "stall"));
});

test("Player · đang xem dài thì đứng hình, chỉ nối lại từ giây cuối đã phát", () => {
  const { control, video, sample, events } = harness();
  control.attach(video, 1);
  sample(1471);
  sample(1471.15);
  sample(1471.15, 1, 13000);
  assert.deepEqual(events.at(-1), ["stall", 1471.15]);
});

test("Player · khi YouTube tạm dừng trong lúc tua bằng thanh video, không lấy mốc chưa phát", () => {
  const { control, video, sample, events, media } = harness();
  control.attach(video, 1);
  sample(59.877);
  video.time = 835.25;
  control.state(2);
  assert.equal(media.currentTime, 59.877);
  assert.deepEqual(events.filter((e) => e[0] === "tick").at(-1), ["tick", 59.877, false]);
});

test("Player · tua xa đứng tải, nạp một lần trong cùng khung và không ghi khi đang đệm", async () => {
  const retry = [];
  const { control, video, sample, events, media } = harness(0, (at) => {
    retry.push(at);
    return true;
  });
  control.attach(video, 1.25);
  sample(12.75);
  media.currentTime = 835.25;
  await media.play();
  sample(835.25, 3, 2200);
  media.currentTime = 1560.5;
  await media.play();
  sample(835.25, 3, 3500);
  assert.deepEqual(retry, []);
  sample(1560.5, 3, 1600);
  sample(1560.5, 3, 5100);
  assert.deepEqual(retry, [1560.5]);
  assert.equal(media.currentTime, 12.75);
  assert.equal(media.seeking, true);
  video.rate = 1;
  control.state(1);
  assert.equal(video.rate, 1.25);
  sample(1560.58);
  sample(1560.8);
  assert.deepEqual(events.at(-1), ["tick", 1560.8, true]);
});
test("Player · nhận mẫu đầu muộn ở 1,5×, không tự tua lùi người học", async () => {
  const { control, video, media, calls, sample, events } = harness();
  control.attach(video, 1.5);
  media.currentTime = 835.25;
  await media.play();
  sample(835.25, 3, 4500);
  control.state(1);
  sample(836.2, 1, 650);
  sample(836.58, 1, 250);
  assert.deepEqual(calls, [835.25, "play"]);
  assert.deepEqual(events.at(-1), ["tick", 836.58, true]);
});
test("Player · sau khi nạp lại, hết hạn nếu vẫn đứng và không lặp yêu cầu", async () => {
  const retries = [];
  const { control, media, video, sample, events } = harness(0, (at) => {
    retries.push(at);
    return true;
  });
  control.attach(video, 1);
  media.currentTime = 835;
  await media.play();
  sample(835, -1, 5200);
  sample(835, 3, 7000);
  sample(835, 3, 5500);
  sample(835, 3, 21000);
  assert.deepEqual(retries, [835]);
  assert.deepEqual(events.at(-1), ["stall", 835]);
  assert.equal(media.currentTime, 0);
});
test("Player · không tua lại lúc khung đã khởi tạo đúng giây và người học chưa chọn mốc mới", () => {
  const { control, video, calls } = harness(835);
  control.attach(video, 1, 835);
  assert.deepEqual(calls, []);
});
test("Player · mô phỏng đồng hồ phát toàn bộ 26 phút 24 giây không tự tua hoặc tự khởi động lại", () => {
  const { control, video, sample, calls, media, events } = harness();
  control.attach(video, 1);
  for (let ms = 80; ms <= 1584000; ms += 80) sample(ms / 1000);
  control.state(0);
  assert.equal(media.currentTime, 1584);
  assert.equal(events.filter((e) => e[0] === "tick").length, 19801);
  assert.equal(events.filter((e) => e[0] === "stall" || e[0] === "retry").length, 0);
  assert.deepEqual(calls, []);
});

test("Player · lỗi 5 giữa lúc phát, nạp mốc thật trong cùng khung và bỏ qua đồng hồ về 0", async () => {
  const at = [];
  const { control, video, sample, events, media } = harness(0, (s) => {
    at.push(s);
    return true;
  });
  control.attach(video, 1);
  sample(43.56);
  assert.ok(control.recover());
  assert.equal(control.recover(), false);
  sample(0, 1);
  sample(0.15, 1);
  assert.equal(media.currentTime, 43.56);
  sample(43.6);
  sample(43.83);
  assert.deepEqual(at, [43.56]);
  assert.deepEqual(events.at(-1), ["tick", 43.83, true]);
  media.pause();
  assert.equal(control.recover(), false);
});
test("Player · đồng hồ không hợp lệ vẫn hết thời gian chờ", async () => {
  const { control, video, sample, media, events } = harness();
  control.attach(video, 1);
  media.currentTime = 75;
  await media.play();
  sample(NaN, 3, 13000);
  assert.deepEqual(events.at(-1), ["stall", 75]);
});
