let cachedMetrics = null;

  chrome.runtime.onInstalled.addListener(() => {
        fetch("http://localhost:5001/status", {
          method: "GET",
          headers: { "Content-Type": "application/json" }
        })
      .then(res => {
        syncCookiesToFlask();
        chrome.storage.local.set({ SELLTHRU_CUSTOMER: true });
      })
      .catch(err => {
        console.warn("Flask not running");
        chrome.storage.local.set({ SELLTHRU_CUSTOMER: false });
        if (!res.ok) console.info("Flask not running", chrome.runtime.lastError.message);
      });
  });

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


  if (message.type === "GET_STATUS") {
    sendResponse({ checkFlaskStatus }); 
  }

  if (message.type === "GET_COOKIE_STATUS") {
    sendResponse({ checkCookieStatus }); 
  }
});

function checkFlaskStatus() {
  fetch("http://localhost:5001/status")
    .then(res => {
      if (!res.ok) throw new Error("Flask error");
      return res.json();
    })
    .then(data => {
      const isVerified = data?.sellthru === true && data?.instance === "sellthru-server";
      if (!isVerified) throw new Error("Unverified localhost instance. Is port 5001 available?");
      return true;
    })
    .catch(() => false);
}

function checkCookieStatus() {
  fetch("http://localhost:5001/cookie_status")
    .then(res => {
      if (!res.ok) throw new Error("Flask error");
      return res.json();
    })

}



chrome.storage.local.get("SELLTHRU_CUSTOMER", ({ SELLTHRU_CUSTOMER }) => {
  if (SELLTHRU_CUSTOMER === true) {
    chrome.runtime.onMessage.addListener((request) => {
      if (request.action === "syncCookies") {
        chrome.cookies.getAll({ domain: ".ebay.com" }, (cookies) => {
          const cookieHeader = cookies.map(c => `${c.name}=${c.value}`).join("; ");

          fetch("http://localhost:5001/set-cookies", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ cookieHeader })
          });
        });
      }
    });
  }
});



  function syncCookiesToFlask() {
    chrome.cookies.getAll({ domain: ".ebay.com" }, (cookies) => {
      if (!cookies || cookies.length === 0) {
        console.warn("No eBay cookies found.");
        return;
      }

      const cookieHeader = cookies.map(c => `${c.name}=${c.value}`).join("; ");

      fetch("http://localhost:5001/set-cookies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cookieHeader })
      })
      .then(res => res.json())
      .then(data => console.log("Cookies sent to Flask:", data))
      .catch(err => console.error("Failed to send cookies:", err));
    });
  }