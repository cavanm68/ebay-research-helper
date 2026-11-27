import { getTerapeakSold, extractTerapeakData } from "./terapeak.js";

let cachedMetrics = null;

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "TERAPEAK_METRICS") {
    chrome.storage.local.set({ cachedMetrics: message.payload });
    sendResponse({ success: true });
    return true; 
  }

  if (message.type === "GET_METRICS") {
    chrome.storage.local.get("cachedMetrics", (result) => {
      sendResponse({ metrics: result.cachedMetrics || {} });
    });
    return true; 
  }
});



chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "getTerapeakData") {
        handleTerapeakRequest(request.data)
            .then(result => sendResponse({ success: true, data: result }))
            .catch(error => sendResponse({ success: false, error: error.message }));
        
        return true; 
    }
});
 
async function handleTerapeakRequest({ keywords, categoryId }) {
    try {

        const [soldRaw, activeRaw] = await Promise.all([
            getTerapeakSold(keywords, categoryId, "sold", SOLD_MODULES),
            getTerapeakSold(keywords, categoryId, "active", ACTIVE_MODULES)
        ]);
 
        if (soldRaw.error || activeRaw.error) {
            throw new Error(soldRaw.error || activeRaw.error);
        }
 
        const data = extractTerapeakData(soldRaw, activeRaw);
        
        return data;
    } catch (error) {
        console.error("Terapeak request failed:", error);
        throw error;
    }
}


chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'FETCH_TERAPEAK') {
    (async () => {
      try {
        const { keywords, categoryId } = request;

        const ACTIVE_MODULES = ["aggregates", "resultsHeader", "searchV2Filter", "categoryCrumb"];
        const SOLD_MODULES = [...ACTIVE_MODULES, "searchResults", "metricsTrends"];

        const soldRaw = await getTerapeakSold(keywords, categoryId, "SOLD", SOLD_MODULES);
        const activeRaw = await getTerapeakSold(keywords, categoryId, "ACTIVE", ACTIVE_MODULES);
        
        const data = extractTerapeakData(soldRaw, activeRaw);
        
        sendResponse({ data });
      } catch (error) {
        sendResponse({ error: error.message });
      }
    })();
    
    return true; 
  }
});