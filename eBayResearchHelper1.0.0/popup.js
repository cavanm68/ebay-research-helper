// Group definitions
      const metricsGroups = [
        {
          title: "🔍 Search & Volume",
          keys: [
            "searchKeywords",
            "searchRange",
            "totalItemVolume",
            "totalListingVolume",
            "top90PercentSoldCategories",
            "formattedSubcategoryNames",
            "currentEligibleConditions",
          ],
          openByDefault: false
        },
        {
          title: "📈 Performance Metrics",
          keys: [
            "totalItemSales",
            "sellThrough",
            "soldOverActive",
            "totalSoldItems",
            "estSoldListings",
            "totalSellers"
          ],
          openByDefault: false
        },
        {
          title: "📊 Chart Insights",
          keys: [
            "priceHL",
            "volumeHL",
            "soldPriceVolatility",
            "soldVolumeVolatility",
            "medianPricePosition",
            "soldTrend",
          ],
          openByDefault: false 
        },
        {
          title: "📅 Sales by Day",
          keys: [
            "peakDay",
            "peakRevDay",
            "slowestDay",
            "weekdayCountsLine",
            "weekdayTotalsLine",
          ],
          openByDefault: false
        },
        {
          title: "💵 Pricing",
          keys: [
            "avgSoldPrice",
            "soldPriceRange",
            "avgShipping",
            "bestOfferAcceptedPercent",
            "freeShipping",
          ],
          openByDefault: false
        },
        {
          title: "📰 Catalog Structure",
          keys: [
            "listingRemovalRate_active",
            "promotedListings_active",
            "fixedpriceListings",        
            "auctionStyleListings",      
            "percentTopRated",                   
          ],
          openByDefault: false
        },
        {
          title: "🏷️ Active",
          keys: [
            "avgListingPrice_active",
            "listingPriceRange_active",
            "avgShipping_active", 
            "freeShipping_active",
            "estActiveItems_active",
            "totalActiveListings_active",
            "top90PercentActiveCategories_active"
          ],
          openByDefault: false
        }
      ];

    function formatKey(k) {
      const customNames = {
        searchKeywords: "Search Keywords",
        formattedSubcategoryNames: "Leaf Categories",
        totalItemVolume: "Total Item Volume",
        totalListingVolume: "Total Listing Volume",
        currentEligibleConditions: "Eligible Conditions",
        avgSoldPrice: "Average Sold Price",
        avgShipping: "Average Shipping (Sold)",
        soldPriceRange: "Sold Price Range",
        bestOfferAcceptedPercent: "Sold on Best Offer",
        percentTopRated: "Top Rated Sold",
        top90PercentSoldCategories: "Top 90% Sold Categories",
        sellThrough: "Sell-Through Rate",
        estSoldListings: "Est. Sold Listings",
        totalSoldItems: "Total Sold Items",
        totalItemSales: "Total Item Sales",
        totalSellers: "Total Sellers",
        listingRemovalRate_active: "Listing Visibility",
        promotedListings_active: "Promoted Listings",
        avgListingPrice_active: "Average Listing Price",
        avgShipping_active: "Average Shipping",
        freeShipping_active: "Free Shipping",
        listingPriceRange_active: "Listing Price Range",
        estActiveItems_active: "Total Active Items",
        totalActiveListings_active: "Total Active Listings",
        top90PercentActiveCategories_active: "Top 90% Active Categories",
        auctionStyleListings: "Auction Listings (Sold)",
        fixedpriceListings: "Fixed Price Listings (Sold)",
        searchRange: "Search Range",
        soldOverActive: "Sold / Active",
        soldPriceRange: "Sold Price Range",
        soldPriceVolatility: "Sold Price Volatility",
        soldVolumeVolatility: "Sold Count Volatility",
        soldTrend: "Sold Chart Trend",
        medianPricePosition: "Avg. Price Position",
        priceHL: "Price High/Low",
        volumeHL: "Volume High/Low",
        peakDay: "Peak Volume On",
        slowestDay: "Slowest Day",
        weekdayTotalsLine: "Revenue by Weekday",
        weekdayCountsLine: "Volume by Weekday",
        peakRevDay: "Peak Revenue On",
      };

  return customNames[k] || k
    .replace(/_active$/, "")
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, str => str.toUpperCase());
}



function updateMetrics(data) {
  const container = document.getElementById("metrics");
  container.innerHTML = "";

  // Merge Sold and Active into the main object
  const merged = {
    ...data,
    ...data?.Sold,
    ...Object.fromEntries(
      Object.entries(data?.Active || {}).map(([k, v]) => [`${k}_active`, v])
    )
  };

  // Clean up parsedSubcategoryNames
  if (merged.parsedSubcategoryNames instanceof Set) {
    merged.formattedSubcategoryNames = Array.from(merged.parsedSubcategoryNames)
      .filter(name => name !== "All Categories")
      .join(", ");
  } else if (Array.isArray(merged.parsedSubcategoryNames)) {
    merged.formattedSubcategoryNames = merged.parsedSubcategoryNames
      .filter(name => name !== "All Categories")
      .join(", ");
  }

  // Render metrics groups 
  metricsGroups.forEach(group => {
    const details = document.createElement("details");
    if (group.openByDefault) details.open = true;

    const summary = document.createElement("summary");
    summary.textContent = group.title;
    details.appendChild(summary);

    group.keys.forEach(key => {
      // Skip ASCII bars in extension popup(.html)
      if (
        key === "weekdayBarsVolume" ||
        key === "weekdayBarsSales"
      ) {
        return; 
      }

      if (merged[key] !== undefined) {
        const div = document.createElement("div");
        div.className = "metric";
        div.innerHTML = `<strong>${formatKey(key)}:</strong> ${merged[key]}`;
        details.appendChild(div);
      }
    });

    container.appendChild(details);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  chrome.runtime.sendMessage({ type: "GET_STATUS" }, (res) => {
    if (chrome.runtime.lastError) {
      console.error("Error getting status:", chrome.runtime.lastError.message);
      showServerStatus(false); // fallback
      return;
    }
    showServerStatus(res?.serverRunning);
  });
});

document.addEventListener("DOMContentLoaded", () => {
  chrome.runtime.sendMessage({ type: "GET_COOKIE_STATUS" }, (res) => {
    if (chrome.runtime.lastError) {
      console.error("Error getting status:", chrome.runtime.lastError.message);
      checkCookieStatus(false); // fallback
      return;
    }
    checkCookieStatus(res?.serverRunning);
  });
});

function showServerStatus() {
  const el = document.getElementById("serverStatus");
  const el1 = document.getElementById("refreshCookie")
  const el2 = document.getElementById("cookieStatus")
  if (!el) return;

  fetch("http://localhost:5001/status")
    .then((res) => {
      if (!res.ok) throw new Error("Flask not reachable");
      return res.json();
    })
    .then((data) => {
      el.textContent = "🟢 Server Running";
      el.className = "status-indicator status-ok";
      el.disabled = false;
      el1.disabled = false;
      el2.disabled = false;
    })
    .catch((err) => {
      el.textContent = "🔴 Server Stopped";
      el.className = "status-indicator status-error";
    });
}

function checkCookieStatus() {
  const el2 = document.getElementById("cookieStatus");
  if (!el2) return;

  fetch("http://localhost:5001/cookie_status")
    .then((res) => {
      if (res.status === 200) {
        el2.textContent = "🍪 Cookie present";
        el2.className = "status-indicator status-ok";
      } else if (res.status === 401) {
        el2.textContent = "⚠️ Cookie invalid/expired!";
        el2.className = "status-indicator status-401";
      } else if (res.status === 404) {
        el2.textContent = "🚫 Cookie missing";
        el2.className = "status-indicator status-missing";
      } else {
        el2.textContent = "";
        el2.className = "status-indicator status-error";
      }
    })
    .catch((err) => {
      console.warn("Fetch failed:", err);
    });
}


document.getElementById("saveJSON").addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "GET_METRICS" }, (response) => {
    if (chrome.runtime.lastError) {
      console.error("Failed to fetch metrics:", chrome.runtime.lastError.message);
      return;
    }

    const metrics = response?.metrics;
    if (!metrics || Object.keys(metrics).length === 0) {
      alert("No metrics to export yet. Please click \"Research\" on eBay first.");
      return;
    }

    exportToJSON(metrics);
  });
});


document.addEventListener("DOMContentLoaded", () => {
  chrome.runtime.sendMessage({ type: "GET_METRICS" }, (response) => {
    if (response && response.metrics) {
      updateMetrics(response.metrics);
    } else {
      document.getElementById("metrics").innerHTML = "<div class='metric'>No metrics available. Please open <a href=\"https://www.ebay.com/sh/research\" target=\"_blank\" rel=\"noopener noreferrer\">eBay Research</a></div>";
    }
  });
});


function exportToJSON(metrics) {
  const jsonString = JSON.stringify(metrics, null, 2); // Pretty-print JSON
  const blob = new Blob([jsonString], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  // Temporary link and download
  const a = document.createElement("a");
  a.href = url;
  a.download = "metrics.json";
  a.click();

  // Revoke the URL after use
  URL.revokeObjectURL(url);
}

