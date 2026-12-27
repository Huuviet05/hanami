// Isolated world. A library item must explicitly opt in for each new window.
let link;
function leave() {
  link?.disconnect();
  link = undefined;
}
function report(channel, payload) {
  window.postMessage({ source: "hanami-clock", channel, ...payload }, location.origin);
}
window.addEventListener("message", (event) => {
  if (event.source !== window || event.origin !== location.origin || event.data?.source !== "hanami-lesson") return;
  const { type, channel, ms } = event.data;
  if (typeof channel !== "string" || !/^([\w-]{11}):([a-f0-9-]{36})$/.test(channel)) return;
  if (type === "leave" && link?.name === channel) return leave();
  if (!/^\/thu-vien\/[a-f0-9-]{36}\/?$/.test(location.pathname)) return leave();
  if (type === "seek" && link?.name === channel) return link.postMessage({ type, ms });
  if (type !== "join") return;
  if (link?.name !== channel) {
    leave();
    const port = chrome.runtime.connect({ name: channel });
    link = port;
    port.onMessage.addListener((data) => {
      if (link === port) report(channel, data);
    });
    port.onDisconnect.addListener(() => {
      if (link === port) {
        link = undefined;
        report(channel, { type: "closed" });
      }
    });
  }
  report(channel, { type: "installed" });
});
window.addEventListener("pagehide", leave);
