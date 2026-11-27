function injectScript() {
  const script = document.createElement("script");
  script.src = chrome.runtime.getURL("injected.js");
  script.onload = () => {
    console.log("Injected script loaded:", script.src);
    script.remove();
  };
  (document.head || document.documentElement).appendChild(script);
}
injectScript();

chrome.runtime.onMessage.addListener((message) => {
  window.postMessage(message, "*");
});

window.addEventListener("message", (event) => {
  if (event.source !== window) return;
  if (event.data.type === "TERAPEAK_METRICS_READY") {
    chrome.runtime.sendMessage({
      type: "TERAPEAK_METRICS",
      payload: event.data.payload
    });
  }
});

window.addEventListener("message", (event) => {
  if (event.source !== window || event.data.type !== "GET_OVERLAY_STATE") return;

  chrome.storage.sync.get("overlayVisible", (data) => {
    const isVisible = data.overlayVisible || false;
    window.postMessage({ type: "OVERLAY_STATE", visible: isVisible }, "*");
  });
});