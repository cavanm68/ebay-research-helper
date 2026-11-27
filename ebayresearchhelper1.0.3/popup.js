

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
            "listingVelocity",
            "avgTimeToSell",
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
        soldTrend: "Volume Trend",
        medianPricePosition: "Avg. Price Position",
        priceHL: "Price High/Low",
        volumeHL: "Volume High/Low",
        peakDay: "Peak Volume On",
        slowestDay: "Slowest Day",
        weekdayTotalsLine: "Revenue by Weekday",
        weekdayCountsLine: "Volume by Weekday",
        peakRevDay: "Peak Revenue On",
        avgTimeToSell: "Max Days to Sale",
        listingVelocity: "Listing Velocity"
      };

  return customNames[k] || k
    .replace(/_active$/, "")
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, str => str.toUpperCase());
}



function updateMetrics(data) {
  const container = document.getElementById("metrics");
  container.innerHTML = "";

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
      // Skip ASCII bars in extension popup.html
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
  const jsonString = JSON.stringify(metrics, null, 2);
  const blob = new Blob([jsonString], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = "metrics.json";
  a.click();

  URL.revokeObjectURL(url);
}


/*
-- for testing only --

document.addEventListener("DOMContentLoaded", () => {
  const testBtn = document.getElementById("testTerapeak");

  testBtn.addEventListener("click", () => {
    testTerapeak()
      .then(() => alert("Terapeak test completed. Check console for results."))
      .catch(err => alert("Terapeak test failed: " + err.message));
  });
});

document.addEventListener("DOMContentLoaded", () => {
  const testBtn = document.getElementById("testDrafts");

  testBtn.addEventListener("click", () => {
    getAllDraftPreviews()
      .then(() => alert("Drafts test completed. Check console for results."))
      .catch(err => alert("Drafts test failed: " + err.message));
  });
});

async function testTerapeak() {
    const keywords = "dewalt";
    const categoryId = 0;
    
    const ACTIVE_MODULES = ["aggregates", "resultsHeader", "searchV2Filter", "categoryCrumb"];
    const SOLD_MODULES = [...ACTIVE_MODULES, "searchResults", "metricsTrends"];

    const soldRaw = await getTerapeakSold(keywords, categoryId, "SOLD", SOLD_MODULES);
    const activeRaw = await getTerapeakSold(keywords, categoryId, "ACTIVE", ACTIVE_MODULES);
    
    const data = extractTerapeakData(soldRaw, activeRaw);
    
    console.log(JSON.stringify(data, null, 2));
}

*/
