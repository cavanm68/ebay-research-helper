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

async function exampleUsage() {
    try {
        const data = await fetchTerapeakData("La Crosse Technology weather station", 0);
        
        console.log("Financial Summary:", data.sold.financial_summary);
        console.log("Chart Insights:", data.sold.chart_insights);
        console.log("Top Sold Results:", data.sold.sold_results.slice(0, 5));
        console.log("Active Listings:", data.active.financial_summary);
        
        // Send to your backend or process locally
        await sendToSellThru(data);
        
    } catch (error) {
        console.error("Failed to fetch Terapeak data:", error);
    }
}

async function sendToSellThru(terapeakData) {
    // Get user's auth token (however you store it - chrome.storage, etc.)
    const { authToken } = await chrome.storage.local.get(['authToken']);
    
    if (!authToken) {
        throw new Error("User not authenticated");
    }
 
    const response = await fetch('https://sellthru.net/api/terapeak-data', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${authToken}`
        },
        body: JSON.stringify({
            data: terapeakData,
            timestamp: Date.now(),
            // Include any other metadata you need
        })
    });
 
    if (!response.ok) {
        throw new Error(`Failed to send to SellThru: ${response.status}`);
    }
 
    return await response.json();
}