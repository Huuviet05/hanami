import { test } from "node:test";
import assert from "node:assert/strict";
import { transport } from "../src/features/private-library/youtube-transport.ts";

function harness(start = 0) {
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
