// Run only in a watch tab opened with Hanami's one-use fragment.
(() => {
  const url = new URL(location.href);
  const id = url.searchParams.get("v"),
    key = /^#hanami-([a-f0-9-]{36})$/.exec(url.hash)?.[1];
  if (!key || !id || !/^[\w-]{11}$/.test(id) || url.pathname !== "/watch") return;
  const port = chrome.runtime.connect({ name: id + ":" + key });
  let ended = false,
    timer,
    pendingSeek;
  function disconnect() {
    if (ended) return;
    ended = true;
    clearInterval(timer);
    port.disconnect();
  }
  function current() {
    const page = new URL(location.href);
    if (page.pathname !== "/watch" || page.searchParams.get("v") !== id) {
      disconnect();
      return;
    }
    const player = document.getElementById("movie_player");
    if (!player) return;
    if (player.classList.contains("ad-showing") || player.classList.contains("ad-interrupting")) return "ad";
    const media = player.querySelector("video");
    if (!media || !Number.isFinite(media.duration) || media.duration <= 0 || media.duration > 1801) return;
    return media;
  }
  function seek(media) {
    if (pendingSeek === undefined || !media || media === "ad" || media.readyState < 1) return false;
    const ms = pendingSeek;
    pendingSeek = undefined;
    if (ms > media.duration * 1000) return false;
    media.currentTime = ms / 1000;
    return true;
  }
  function send() {
    if (ended) return;
    const media = current();
    if (ended) return;
    if (media === "ad") return port.postMessage({ type: "clock", state: "ad", ms: 0 });
    const waiting =
      !media || seek(media) || media.seeking || (!media.ended && media.readyState < (media.paused ? 2 : 3));
    port.postMessage({
      type: "clock",
      ms: waiting ? 0 : Math.round(media.currentTime * 1000),
      state: waiting ? "waiting" : media.paused || media.ended ? "paused" : "playing",
    });
  }
  port.onDisconnect.addListener(disconnect);
  port.onMessage.addListener((data) => {
    if (ended || data.type !== "seek" || !Number.isInteger(data.ms)) return;
    if (data.ms < 0 || data.ms > 1800000) return;
    pendingSeek = data.ms;
    seek(current());
  });
  window.addEventListener("pagehide", disconnect, { once: true });
  timer = setInterval(send, 200);
})();
