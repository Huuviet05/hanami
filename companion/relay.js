// Only the two top frames that share a single lesson opening can exchange
// messages. Never enumerate tabs, access cookies, or persist a pairing.
const pairs = new Map();
chrome.runtime.onConnect.addListener((port) => {
  const sender = port.sender;
  if (!sender?.url || sender.frameId !== 0) return port.disconnect();
  const url = new URL(sender.url);
  const match = /^([\w-]{11}):([a-f0-9-]{36})$/.exec(port.name);
  if (!match) return port.disconnect();
  const lesson = url.origin === "https://hanami-nihongo.vercel.app";
  const video =
    url.origin === "https://www.youtube.com" &&
    url.pathname === "/watch" &&
    url.searchParams.get("v") === match[1] &&
    url.hash === "#hanami-" + match[2];
  if (!lesson && !video) return port.disconnect();
  const side = lesson ? "lesson" : "video",
    other = lesson ? "video" : "lesson";
  const pair = pairs.get(port.name) ?? {};
  if (pair[side]) return port.disconnect();
  pair[side] = port;
  pairs.set(port.name, pair);
  if (video && !pair.lesson)
    setTimeout(() => {
      if (!pair.lesson) {
        port.disconnect();
        if (pairs.get(port.name) === pair) pairs.delete(port.name);
      }
    }, 4000);
  port.onMessage.addListener((data) => {
    if (pair[side] !== port || !pair[other]) return;
    if (lesson && data?.type === "seek" && Number.isInteger(data.ms) && data.ms >= 0 && data.ms <= 1800000)
      pair.video.postMessage({ type: "seek", ms: data.ms });
    if (
      video &&
      data?.type === "clock" &&
      Number.isInteger(data.ms) &&
      data.ms >= 0 &&
      data.ms <= 1800000 &&
      ["playing", "paused", "waiting", "ad"].includes(data.state)
    )
      pair.lesson.postMessage({ type: "clock", ms: data.ms, state: data.state });
  });
  port.onDisconnect.addListener(() => {
    if (pair[side] !== port) return;
    delete pair[side];
    if (lesson) pair.video?.disconnect();
    else pair.lesson?.postMessage({ type: "closed" });
    if (pairs.get(port.name) === pair) pairs.delete(port.name);
  });
});
