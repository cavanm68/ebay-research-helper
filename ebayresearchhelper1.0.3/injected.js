// Inject the overlay container into the page
const overlay = document.createElement("div");
overlay.id = "metricsOverlay";
overlay.style.position = "fixed";
overlay.style.top = "105px";
overlay.style.left = "10px";
overlay.style.width = "280px";
overlay.style.resize = "both"; // Allow both horizontal and vertical resizing
overlay.style.overflow = "auto"; // Ensure content scrolls if resized smaller
overlay.style.minHeight = "80px"; // Set a minimum height
overlay.style.maxHeight = "70vh"; // Keep the maximum height
overlay.style.backgroundColor = "white";
overlay.style.border = "1px solid #ccc";
overlay.style.borderRadius = "8px";
overlay.style.boxShadow = "0 4px 8px rgba(0, 0, 0, 0.2)";
overlay.style.padding = "16px";
overlay.style.zIndex = "9999";
overlay.style.fontFamily = "Arial, sans-serif";
overlay.style.fontSize = "14px";
overlay.style.color = "#333";
overlay.style.display = "none"; // Initially hidden
document.body.appendChild(overlay);

// Add a primary header to the overlay
const header = document.createElement("h1");
header.textContent = "🚀 eBay Research Helper";
header.style.fontSize = "20px"; // Larger font size for the header
header.style.fontWeight = "bold"; // Bold text
header.style.marginBottom = "16px"; // Add spacing below the header
header.style.textAlign = "center"; // Center the header text
header.style.color = "#333"; // Match the overlay text color
overlay.appendChild(header);

// Add a thin line below the header
const headerLine = document.createElement("hr");
headerLine.style.border = "none";
headerLine.style.borderTop = "1px solid #ccc"; // Light gray line
headerLine.style.margin = "0 0 16px 0"; 
overlay.appendChild(headerLine);

// Add a close button to the overlay
const closeButton = document.createElement("button");
closeButton.textContent = "x";
closeButton.style.position = "absolute";
closeButton.style.top = "8px";
closeButton.style.right = "8px";
closeButton.style.backgroundColor = "#f44336";
closeButton.style.color = "white";
closeButton.style.border = "none";
closeButton.style.borderRadius = "4px";
closeButton.style.padding = "4px 8px";
closeButton.style.cursor = "pointer";
closeButton.addEventListener("click", () => {
  overlay.style.display = "none";
  tab.style.display = "block"; // Show the tab when the overlay is closed
});
overlay.appendChild(closeButton);

// Add a container for metrics inside the overlay
const metricsContainer = document.createElement("div");
metricsContainer.id = "metrics";
overlay.appendChild(metricsContainer);

// Add a tab to reopen the overlay
const tab = document.createElement("div");
tab.id = "overlayTab";
tab.textContent = "Open";
tab.style.position = "fixed";
tab.style.top = "50%";
tab.style.left = "0";
tab.style.transform = "translateY(-50%)";
tab.style.width = "50px";
tab.style.height = "100px";
tab.style.backgroundColor = "#007bff";
tab.style.color = "white";
tab.style.borderRadius = "0 8px 8px 0";
tab.style.cursor = "pointer";
tab.style.textAlign = "center";
tab.style.lineHeight = "100px";
tab.style.fontWeight = "bold";
tab.addEventListener("click", () => {
  overlay.style.display = "block";
  tab.style.display = "none"; // Hide the tab when the overlay is opened
});
document.body.appendChild(tab);

// Request overlay visibility state from the content script
window.postMessage({ type: "GET_OVERLAY_STATE" }, "*");

// Listen for the response
window.addEventListener("message", (event) => {
  if (event.source !== window || event.data.type !== "OVERLAY_STATE") return;

  const isVisible = event.data.visible || false;
  overlay.style.display = isVisible ? "block" : "none";
  tab.style.display = isVisible ? "none" : "block";
});

// Start XHR Interception

const url = new URL(window.location.href);
const currentMarketplace = url.searchParams.get("marketplace") || "";
const keywords = decodeURIComponent((url.searchParams.get("keywords") || "").replace(/\+/g, " ")).trim();
const dayRange = url.searchParams.get("dayRange") || ""; // Extract dayRange from the URL
const categoryID = url.searchParams.get("categoryId") || ""; // Extract categoryID 
const endDate = url.searchParams.get("endDate") || "";
const startDate = url.searchParams.get("startDate") || "";
const tz = url.searchParams.get("tz") || "";

console.log("Current marketplace:", currentMarketplace);
console.log("Current keywords:", keywords);

async function requestRestful() {
  //ebay switched to GraphQL for their terapeak API
  //but the restful endpoints are still alive
  //for how long... i dont know. this will work
  //until i come out with the GraphQL version
  //of research helper (v2.0.0)
  try {
    const modules = ["aggregates", "resultsHeader", "searchV2Filter", "categoryCrumb", "searchResults", "metricsTrends"];
    const url = `https://www.ebay.com/sh/research/api/search?marketplace=${currentMarketplace}&keywords=${keywords}&dayRange=${dayRange}&endDate=${endDate}&startDate=${startDate}&tz=${tz}&modules=${modules.join("&modules=")}`;
    const response = await fetch(url, {
      method: "GET",
      credentials: "include",
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const rawText = await response.text();
    return rawText;
  } catch (error) {
    console.error("Failed to fetch restful data:", error);
    return null;
  }
}

(async function () {
  const XHR = XMLHttpRequest.prototype;
  const open = XHR.open;
  const send = XHR.send;
  
  const restfulData = await requestRestful();

  let currentKeyword = null;
  let currentDayRange = null;
  let metrics = null;

  XHR.open = function (method, url) {
    this._interceptedUrl = url;
    return open.apply(this, arguments);
  };

  XHR.send = function () {
    this.addEventListener("load", function () {
      if (!this._interceptedUrl || !this._interceptedUrl.includes("/sh/research/api/search")) return;


      const url = new URL(this._interceptedUrl, window.location.origin);
      const tabName = url.searchParams.get("tabName")?.toUpperCase() || "";
      const keywords = decodeURIComponent((url.searchParams.get("keywords") || "").replace(/\+/g, " ")).trim();
      const dayRange = url.searchParams.get("dayRange") || ""; // Extract dayRange from the URL
      const categoryID = url.searchParams.get("categoryId") || ""; // Extract categoryID 
      const formattedDayRange = dayRange ? `${dayRange} days` : null; // Append "days" if dayRange exists


      // Reset metrics if keyword or dayRange changed
      if (keywords !== currentKeyword || dayRange !== currentDayRange) {
        currentKeyword = keywords;
        currentDayRange = dayRange;
        currentCategory = categoryID;
        soldLoaded = false;
        activeLoaded = false;

        metrics = {
          searchKeywords: keywords,
          searchRange: formattedDayRange || null,
          totalListingVolume: null,
          subcategories: null,
          currentEligibleConditions: [],
          soldOverActive: null,
          marketVelocity: null,

          Sold: {
            eligibleConditions: metrics?.Sold?.eligibleConditions || [], // Preserve existing conditions if available
            avgSoldPrice: null,
            soldPriceRange: null,
            avgShipping: null,
            freeShipping: null,
            sellThrough: null,
            soldCategoryCounts: [],
            top90PercentSoldCategories: null,
            totalSoldItems: null,
            estSoldListings: null,
            bestOfferAcceptedCount: null,
            fixedPriceCount: null,
            auctionCount: null,
            bestOfferAcceptedPercent: null,
            totalSellers: null,
            percentTopRated: null,
            topRatedCount: null,
            aboveAverageCount: null,
            categoryReach: null,
            rootSold: null,
            soldPriceVolatility: null,
            soldVolumeVolatility: null,
            soldTrend: null,
            medianPricePosition: null,
            priceHL: [],
            volumeHL: [],
            weekdayTotals: [],
            weekdayCounts: [],
            peakDay: null,
            slowestDay: null,
            avgTimeToSell: null,
          },
          Active: {
            eligibleConditions: metrics?.Active?.eligibleConditions || [], // Preserve existing conditions if available
            avgListingPrice: null,
            listingPriceRange: null,
            avgShipping: null,
            freeShipping: null,
            activeCategoryCounts: [],
            top90PercentActiveCategories: null,
            rootcategoryListings: null,
            totalActiveListings: null,
            estActiveItems: null,
            promotedListings: null,
            listingRemovalRate: null,
          }
        };
      }
      
      const braceChunks = restfulData.match(/\{(?:[^{}]|(?:\{[^{}]*\}))*\}/g) || [];
      const textValues = [];

    for (const chunk of braceChunks) {
      try {
        //console.log("Processing chunk:", chunk); // Log each chunk being processed

        const parsed = JSON.parse(chunk);

        //console.log("Parsed chunk:", parsed); // parsed values

                
        // Figure Listing Velocity
        if (tabName === "SOLD" && metrics.Sold.totalSoldItems 
            && metrics.Active.estActiveItems && !metrics.marketVelocity) {
            
            const sold = parseInt(String(metrics.Sold.totalSoldItems).replace(/,/g, ""), 10);
            const active = parseInt(String(metrics.Active.estActiveItems).replace(/,/g, ""), 10);

            const str = sold / (sold + active);

          
            //const velocity = (str ** 0.6) * (Math.log10(sold + 1) ** 0.4);

            const velocity = Math.sqrt(str) * Math.max(1.0, Math.log(Math.pow(sold + 1.0, 0.4)));

            // round to hundredths place
            metrics.marketVelocity = Math.round(velocity * 100) / 100; 


        }



        // Figure avgTimeToSell
        if (tabName === "SOLD" && metrics.Sold.sellThrough && !metrics.Sold.avgTimeToSell) {
          const dayRangeNum = parseInt(url.searchParams.get("dayRange") || "0", 10);
          if (dayRangeNum > 0 && metrics.Sold.sellThrough) {
            const sellThroughNum = metrics.Sold.sellThrough.replace("%", "");
            const sellThroughFraction = sellThroughNum / 100;
            const avgTime = dayRangeNum / sellThroughFraction;

            metrics.Sold.avgTimeToSell = `${avgTime.toFixed(1)} days`;
          } else {
            metrics.Sold.avgTimeToSell = null;
          }
        }


        // chart insights
        if (!metrics.Sold.chartInsightsPopulated && parsed.series) {
          const priceSeries = parsed.series.find(s => s.id === "averageSold");
          const volumeSeries = parsed.series.find(s => s.id === "quantity");
          const trendSeries = parsed.series.find(s => s.id === "quantityRegressionLine");

          if (priceSeries && volumeSeries) {
            metrics.Sold = metrics.Sold || {};

            // Extract values
            const prices = priceSeries.data.map(d => d[1]).filter(v => v != null);
            const volumes = volumeSeries.data.map(d => d[1]).filter(v => v != null);

            if (prices.length && volumes.length) {
              const avg = arr => arr.reduce((a, b) => a + b, 0) / arr.length;
              const stdDev = arr => {
                const mean = avg(arr);
                return Math.sqrt(arr.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / arr.length);
              };

              // Core Metrics
              const minPrice = Math.min(...prices);
              const maxPrice = Math.max(...prices);
              const minVolume = Math.min(...volumes);
              const maxVolume = Math.max(...volumes);

              const priceVolatility = stdDev(prices) / avg(prices);
              const volumeVolatility = stdDev(volumes) / avg(volumes);

              // Trend (Volume Slope) dynamic tolerance
              let slope = 0;
              const avgVolume = volumes.length ? avg(volumes) : 1;
              const trendThreshold = avgVolume * 0.02; // 2% tolerance

              let soldTrend = "Flat";

              if (trendSeries && trendSeries.data.length >= 2) {
                const [, v0] = trendSeries.data[0];
                const [, v1] = trendSeries.data[trendSeries.data.length - 1];

                const diff = v1 - v0;
                const threshold = Math.max(1, avgVolume * 0.02); // 2% of avg, minimum 1

                if (diff > threshold) soldTrend = "Rising";
                else if (diff < -threshold) soldTrend = "Falling";
              }


              // Assign Metrics
              Object.assign(metrics.Sold, {
                soldPriceVolatility: `${Number(priceVolatility.toFixed(2))}`,
                soldVolumeVolatility: `${Number(volumeVolatility.toFixed(2))}`,
                soldTrend,
                priceHL: `${"$" + maxPrice.toFixed(2)} / ${"$" + minPrice.toFixed(2)}`,
                volumeHL: `${maxVolume} / ${minVolume}`
              });

              metrics.Sold.chartInsightsPopulated = true;
            }
          }
        }


        // figure sales by day from unix dates
        try {
          const priceSeries = parsed.series?.find(s => s.id === "averageSold");
          const volumeSeries = parsed.series?.find(s => s.id === "quantity");

          if (priceSeries && volumeSeries && Array.isArray(volumeSeries.data)) {
            const dayNames = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
            const weekdayTotals = { Sunday:0,Monday:0,Tuesday:0,Wednesday:0,Thursday:0,Friday:0,Saturday:0 };  // $ sales
            const weekdayCounts = { Sunday:0,Monday:0,Tuesday:0,Wednesday:0,Thursday:0,Friday:0,Saturday:0 };  // item quantity

            const dayNamesShort = ["S","M","T","W","T","F","S"];

            for (let i = 0; i < volumeSeries.data.length; i++) {
              const [timestamp, quantity] = volumeSeries.data[i];
              const price = priceSeries.data[i]?.[1] ?? 0;

              if (!timestamp || quantity == null || isNaN(quantity) || isNaN(price)) continue;

              const weekday = dayNames[new Date(timestamp).getUTCDay()];
              weekdayCounts[weekday] += quantity;
              weekdayTotals[weekday] += quantity * price;
            }

            // Round to hundredths on total sales $ for readability
            for (const day of dayNames) {
              weekdayTotals[day] = Number(weekdayTotals[day].toFixed(2));
              weekdayCounts[day] = Number(weekdayCounts[day]);
            }

            const weekdayCountsLine = dayNamesShort.map((d, i) => `${d}${weekdayCounts[dayNames[i]]}`).join(" ");
            const weekdayTotalsLine = dayNamesShort.map((d, i) => `${d}$${weekdayTotals[dayNames[i]]}`).join(" ");

            // load in weekdays for both counts and totals
            const dayEntries = Object.entries(weekdayCounts);
            const dayTotals = Object.entries(weekdayTotals);

            // Combine volume + revenue to get a composite score per day (for slowest day)
            const dayComposite = {};
            Object.keys(weekdayCounts).forEach(day => {
              const count = weekdayCounts[day] || 0;
              const total = weekdayTotals[day] || 0;
              dayComposite[day] = count + total; 
            });

            // Peak = highest count
            const peakEntry = dayEntries.reduce((a, b) => (a[1] > b[1] ? a : b));
            const peakDay = peakEntry[0];

            // Peak = highest count
            const peakTotal = dayTotals.reduce((a, b) => (a[1] > b[1] ? a : b));
            const peakRevDay = peakTotal[0];

            // Composite score for slowest day
            let slowestDay = "No Sales";
            const compositeEntries = Object.entries(dayComposite);
            if (compositeEntries.every(([_, val]) => val === 0)) {
              slowestDay = "No Sales"; // all zero case
            } else {
              const minComposite = Math.min(...compositeEntries.map(([_, val]) => val));
              slowestDay = compositeEntries.find(([_, val]) => val === minComposite)?.[0] || peakDay;
            }

            // Update main object
            metrics.Sold.peakDay = peakDay;
            metrics.Sold.peakRevDay = peakRevDay;
            metrics.Sold.slowestDay = slowestDay;

            // ASCII bar charts
            const maxBarWidth = 20;
            const maxCount = Math.max(...Object.values(weekdayCounts));
            const maxTotal = Math.max(...Object.values(weekdayTotals));

            const weekdayBarsVolume = Object.entries(weekdayCounts).map(([day,count]) => {
              const barLength = Math.round((count / maxCount) * maxBarWidth);
              const bar = "█".repeat(barLength);
              return `${day.slice(0,3)} | ${bar} ${count}`;
            }).join("\n");

            const weekdayBarsSales = Object.entries(weekdayTotals).map(([day,total]) => {
              const barLength = Math.round((total / maxTotal) * maxBarWidth);
              const bar = "█".repeat(barLength);
              return `${day.slice(0,3)} | ${bar} $${total.toFixed(0)}`;
            }).join("\n");

            metrics.Sold = metrics.Sold || {};
            Object.assign(metrics.Sold, {
              weekdayCounts,
              weekdayTotals,
              weekdayCountsLine,
              weekdayTotalsLine,
              weekdayBarsVolume,
              weekdayBarsSales,
              peakDay,
              slowestDay
            });
          }
        } catch (err) {
        }


        // Calculate soldOverActive as sold items over active items
        if (metrics.Sold.totalSoldItems && metrics.Active.estActiveItems) {
          const soldItems = parseInt(String(metrics.Sold.totalSoldItems).replace(/,/g, ""), 10);
          const activeItems = parseInt(String(metrics.Active.estActiveItems).replace(/,/g, ""), 10);

          if (activeItems > 0) {
            metrics.soldOverActive = (soldItems / activeItems).toFixed(2); // Keep 2 decimal places
          } else {
            metrics.soldOverActive = 0; // Avoid division by zero
          }
        } else {
          metrics.soldOverActive = null; // Default to null if data is missing
        }

        // eligibleCondition parsing
        let currentEligibleConditions = null;
        let stopConditions = [];

        // Dynamically assign currentEligibleConditions based on tabName
        if (tabName === "SOLD") {
          currentEligibleConditions = metrics.Sold.eligibleConditions;
          stopConditions = ["Auction", "Best Offer accepted", "Fixed price", "Exclude top rated listings", "Show only top rated listings"];
        } else if (tabName === "ACTIVE") {
          currentEligibleConditions = metrics.Active.eligibleConditions;
          stopConditions = ["Auction", "Best Offer accepted", "Fixed price", "Exclude top rated listings", "Show only top rated listings"];
        }

        // Update metrics.currentEligibleConditions dynamically
        metrics.currentEligibleConditions = currentEligibleConditions;

        // Dynamically assign currentEligibleConditions based on tabName
        if (tabName === "SOLD") {
          currentEligibleConditions = metrics.Sold.eligibleConditions;
        } else if (tabName === "ACTIVE") {
          currentEligibleConditions = metrics.Active.eligibleConditions;
        }
                
        // Parse eligibleConditions dynamically
        if (
          parsed.value !== undefined &&
          parsed.text &&
          parsed.count !== undefined &&
          parsed.selected !== undefined
        ) {
          if (stopConditions.includes(parsed.text)) {
          } else if (!currentEligibleConditions.includes(parsed.text)) {
            // Add the condition only if it doesn't already exist
            currentEligibleConditions.push(parsed.text);
          }
        }
        
        // topRatedCount parsing
        if (
          tabName === "SOLD" &&
          parsed.text === "Show only top rated listings" &&
          parsed.count !== undefined
        ) {
          metrics.Sold.topRatedCount = parsed.count;
        }

        // aboveAverageCount parsing
        if (
          tabName === "SOLD" &&
          parsed.text === "Exclude top rated listings" &&
          parsed.count !== undefined
        ) {
          metrics.Sold.aboveAverageCount = parsed.count;
        }

        // auctionCount parsing
        if (
          tabName === "SOLD" &&
          parsed.text === "Auction" &&
          parsed.count !== undefined
        ) {
          metrics.Sold.auctionCount = parsed.count;
        }

        // bestOfferAcceptedCount parsing
        if (
          tabName === "SOLD" &&
          parsed.text === "Best Offer accepted" &&
          parsed.count !== undefined
        ) {
          metrics.Sold.bestOfferAcceptedCount = parsed.count;
        }

        // fixedPriceCount parsing
        if (
          tabName === "SOLD" &&
          parsed.text === "Fixed price" &&
          parsed.count !== undefined
        ) {
          metrics.Sold.fixedPriceCount = parsed.count;
        }

        // Calculate auctionStyleListings and fixedpriceListings
        if (metrics.Sold.auctionCount > 0 || metrics.Sold.fixedPriceCount > 0) {
          const totalListings = metrics.Sold.auctionCount + metrics.Sold.fixedPriceCount;

          if (totalListings > 0) {
            metrics.Sold.auctionStyleListings = ((metrics.Sold.auctionCount / totalListings) * 100).toFixed(2) + "%";
            metrics.Sold.fixedpriceListings = ((metrics.Sold.fixedPriceCount / totalListings) * 100).toFixed(2) + "%";

          } else {
            metrics.Sold.auctionStyleListings = null;
            metrics.Sold.fixedpriceListings = null;
          }
        }
        
        // figure bestOfferAcceptedPercent
        if (
          metrics.Sold.bestOfferAcceptedCount > 0 &&
          metrics.Sold.fixedPriceCount > 0
        ) {
          metrics.Sold.bestOfferAcceptedPercent = (
            (metrics.Sold.bestOfferAcceptedCount / metrics.Sold.fixedPriceCount) * 100
          ).toFixed(2) + "%";
        } else {
          metrics.Sold.bestOfferAcceptedPercent = 0;
        }



        // figure estSoldListings
        if (
          metrics.Active.totalActiveListings &&
          metrics.Sold.sellThrough
        ) {
          const totalActiveListings = parseInt(
            String(metrics.Active.totalActiveListings).replace(/,/g, ""),
            10
          );
          const sellThrough = parseFloat(
            String(metrics.Sold.sellThrough).replace("%", "")
          ) / 100;

          if (totalActiveListings > 0 && sellThrough > 0) {
            metrics.Sold.estSoldListings = Math.round(totalActiveListings * sellThrough).toLocaleString();
          } else {
            metrics.Sold.estSoldListings = null;
          }
        }



        // SubCategories parsing
        if (!metrics.subcategories) {
          metrics.subcategories = [];
          metrics.parsedSubcategoryNames = new Set(); // Track unique subcategory names
        }

        if (parsed.id !== undefined && parsed.name) {
          // Check if the subcategory name is already parsed
          if (!metrics.parsedSubcategoryNames.has(parsed.name)) {
            // Add the subcategory to the list
            metrics.subcategories.push({
              name: parsed.name,
              path: parsed.path || null // Use null if path is not available
            });

            // Add the name to the Set to track it as parsed
            metrics.parsedSubcategoryNames.add(parsed.name);
          } else {
          }
        }

        // Create a formatted string for parsedSubcategoryNames, excluding "All Categories"
        const formattedSubcategories = Array.from(metrics.parsedSubcategoryNames)
          .filter(name => name !== "All Categories") // Exclude "All Categories"
          .join(", ");
        metrics.formattedSubcategoryNames = formattedSubcategories;

        // Populate categoryCounts based on the current tab
        if (
          parsed._type === "CategoryCountSpan" &&
          parsed.text &&
          parsed.count !== undefined &&
          parsed.text.length > 1 &&
          !parsed.text.toLowerCase().includes("ebay")
        ) {
          if (tabName === "SOLD") {
            metrics.Sold.soldCategoryCounts.push({
              text: parsed.text,
              count: parsed.count
            });
          } else if (tabName === "ACTIVE") {
            metrics.Active.activeCategoryCounts.push({
              text: parsed.text,
              count: parsed.count
            });
          }
        }

        // SOLD parsing
        if (tabName !== "ACTIVE" && parsed._type === "TextualDisplay" && parsed.accessibilityText) {

          const text = parsed.accessibilityText.trim();
          textValues.push(text);

          const sold = metrics.Sold;

        // categoryReach calculation
        if (metrics.Sold.top90PercentSoldCategories) {

          const categories = metrics.Sold.top90PercentSoldCategories
            .split(",")
            .map(c => c.trim()); // Split by commas and trim whitespace

          metrics.Sold.categoryReach = Math.max(0, categories.length); // Subtract 1 for the root category, ensure non-negative
        } else {
          metrics.Sold.categoryReach = null; // Handle missing data
        }

        // percentTopRated calculation
        if (metrics.Sold.topRatedCount > 0 && metrics.Sold.aboveAverageCount > 0) {
          metrics.Sold.percentTopRated = Math.min(
            100,
            Math.round((metrics.Sold.topRatedCount / metrics.Sold.aboveAverageCount) * 100)
          ) + "%"; 
        } else {
          metrics.Sold.percentTopRated = 0;
        }
          
        // Derive top categories for sold
        if (
          tabName === "SOLD" &&
          metrics.Sold.soldCategoryCounts.length > 0 &&
          metrics.Sold.rootSold &&
          !metrics.Sold.top90PercentSoldCategories
        ) {
          const sorted = metrics.Sold.soldCategoryCounts.sort((a, b) => b.count - a.count);
          const soldRootTotal = parseInt(metrics.Sold.rootSold.replace(/,/g, ""), 10);

          let cumulative = 0;
          const topCategories = [];

          for (const item of sorted) {
            cumulative += item.count;

            // Calculate percentage
            const percent = soldRootTotal > 0 ? ((item.count / soldRootTotal) * 100).toFixed(1) : "0.0";
            topCategories.push(`${item.text} (${percent}%)`);

            // Stop when cumulative percentage reaches 90%
            if (cumulative / soldRootTotal >= 0.9) break;
          }

          metrics.Sold.top90PercentSoldCategories = topCategories.join(", ");
        }

          // parse regular expressions
          if (!sold.soldPriceRange) {
            const priceRangePattern = /^\$\d{1,3}(,\d{3})*(\.\d{1,2})?\s*[-–]\s*\$\d{1,3}(,\d{3})*(\.\d{1,2})?$/;
            if (priceRangePattern.test(text)) {
              sold.soldPriceRange = text;
            } 
          }
          if (!sold.avgSoldPrice && /^\$\d{1,3}(,\d{3})*(\.\d{2})?$/.test(text)) {
            sold.avgSoldPrice = text;
          }
          if (!sold.avgShipping && /^\$\d+(\.\d{2})?$/.test(text)) {
            if (sold.avgSoldPrice !== text) sold.avgShipping = text;
          }
          if (!sold.freeShipping && /^\d+%$/.test(text)) {
            sold.freeShipping = text;
          }
          if (!sold.sellThrough && /^\d+\.\d+%$/.test(text)) {
            sold.sellThrough = text;
          }
          if (!sold.totalItemSales && /^\$\d{1,3}(?:,\d{3})*(?:\.\d{2})?$/.test(text)) {
            const numeric = parseFloat(text.replace(/[$,]/g, ""));
            
            if (!sold.avgSoldPrice || numeric > parseFloat(sold.avgSoldPrice.replace(/[$,]/g, ""))) {
              sold.totalItemSales = text;
            }
          }
          if (!sold.totalSellers || !sold.totalSoldItems) {
            const numbers = textValues.filter(v => /^\d{1,3}(,\d{3})*$/.test(v));
            if (numbers.length >= 2) {
              const sorted = numbers
                .map(v => ({ str: v, num: parseInt(v.replace(/,/g, ""), 10) }))
                .sort((a, b) => a.num - b.num);
              sold.totalSellers = sorted[0].str;
              sold.totalSoldItems = sorted[1].str;
            }
          }
        }
        

        // rootSold parsing
        if (
          tabName === "SOLD" &&
          parsed._type === "CategoryCountSpan" &&
          parsed.text &&
          parsed.count !== undefined
        ) {

          // Filter specifically for "ebay.com"
          if (/^ebay\.com$/i.test(parsed.text)) {

            if (parsed.accessibilityText) {
              const match = parsed.accessibilityText.match(/\(([\d,]+)\)/); // Extract numbers inside parentheses
              if (match) {

                // Extract the number inside the parentheses
                const found = parseInt(match[1].replace(/,/g, ""), 10); // Remove commas and parse as integer

                const currentRoot = metrics.Sold.rootSold
                  ? parseInt(String(metrics.Sold.rootSold).replace(/,/g, ""), 10)
                  : 0;

                if (found > currentRoot) {
                  metrics.Sold.rootSold = match[1];
                }
              } else {
              }
            }
          }
        }


        //ACTIVE parsing (only if ACTIVE tab)
        if (tabName === "ACTIVE" &&
          parsed._type === "TextualDisplay" &&
          parsed.accessibilityText) {
          const text = parsed.accessibilityText.trim();
          textValues.push(text);


        // Derive top categories for Active
        if (
          tabName === "ACTIVE" &&
          metrics.Active.activeCategoryCounts.length > 0 &&
          metrics.Active.rootcategoryListings &&
          !metrics.Active.top90PercentActiveCategories
        ) {
          const sorted = metrics.Active.activeCategoryCounts.sort((a, b) => b.count - a.count);
          const activeRootTotal = parseInt(metrics.Active.rootcategoryListings.replace(/,/g, ""), 10);

          let cumulative = 0;
          const topCategories = [];

          for (const item of sorted) {
            cumulative += item.count;

            // Calculate percentage
            const percent = activeRootTotal > 0 ? ((item.count / activeRootTotal) * 100).toFixed(1) : "0.0";
            topCategories.push(`${item.text} (${percent}%)`);

            // Stop when cumulative percentage reaches 90%
            if (cumulative / activeRootTotal >= 0.9) break;
          }

          metrics.Active.top90PercentActiveCategories = topCategories.join(", ");
        }

          const active = metrics.Active;
          if (typeof active._percentCount === "undefined") active._percentCount = 0;

          if (!active.listingPriceRange && /^\$\d{1,3}(,\d{3})*(\.\d{2})?\s*-\s*\$\d{1,3}(,\d{3})*(\.\d{2})?$/.test(text)) {
            active.listingPriceRange = text;
          }
          if (!active.avgListingPrice && /^\$\d{1,3}(,\d{3})*(\.\d{2})?$/.test(text)) {
            active.avgListingPrice = text;
          }
          if (!active.avgShipping && /^\$\d+(\.\d{2})?$/.test(text)) {
            if (active.avgListingPrice !== text) active.avgShipping = text;
          }
          if (!active.freeShipping && /^\d+%$/.test(text)) {
            active.freeShipping = text;
          }
          if (/^\d+%$/.test(text)) {
            if (!active.freeShipping && active._percentCount === 0) {
              active.freeShipping = text;
            } else if (!active.promotedListings && active._percentCount === 1) {
              active.promotedListings = text;
            }
            active._percentCount++;
          }
          if (!active.totalActiveListings && /^\d{1,3}(,\d{3})*$/.test(text)) {
            active.totalActiveListings = text;
          }
        }

        
        // dataItems parsing (table/structured)
        if (parsed.dataItems) {
          const active = metrics.Active;
          for (const item of parsed.dataItems) {
            const label = item.header?.accessibilityText?.trim();
            const value = item.value?.accessibilityText?.trim();
          }
        }



        // rootcategoryListings parsing
        if (
          tabName === "ACTIVE" &&
          parsed._type === "CategoryCountSpan" &&
          parsed.text &&
          parsed.count !== undefined
        ) {

          // Filter specifically for "ebay.com"
          if (/^ebay\.com$/i.test(parsed.text)) {

            if (parsed.accessibilityText) {
              const match = parsed.accessibilityText.match(/\(([\d,]+)\)/); // Extract numbers inside parentheses
              if (match) {

                // Extract the number inside the parentheses
                const found = parseInt(match[1].replace(/,/g, ""), 10); // Remove commas and parse as integer

                const currentRoot = metrics.Active.rootcategoryListings
                  ? parseInt(String(metrics.Active.rootcategoryListings).replace(/,/g, ""), 10)
                  : 0;

                if (found > currentRoot) {
                  metrics.Active.rootcategoryListings = match[1];
                }
              } else {
              }
            }
          }
        }

        } catch (e) {
        }
      }



      // figure listingRemovalRate
      if (
        tabName !== "" &&
        metrics.Active.rootcategoryListings &&
        metrics.Active.totalActiveListings
      ) {
        // Needed variables
        const rootListings = parseInt(
          String(metrics.Active.rootcategoryListings).replace(/,/g, ""),
          10
        );
        const totalListings = parseInt(
          String(metrics.Active.totalActiveListings).replace(/,/g, ""),
          10
        );
        const visibilityRate =
          rootListings && totalListings ? rootListings / totalListings : 0;
        const STR = (() => {
          const raw = metrics?.Sold?.sellThrough;
          if (!raw) return null;
          const num = parseFloat(String(raw).replace("%", "").replace(/,/g, ""));
          return isNaN(num) ? null : num / 100; // normalize to 0–1
        })();

        // New LRR Buckets
        if (visibilityRate !== null && STR !== null) {
          if (visibilityRate < 0.7 && STR < 0.05) {
            metrics.Active.listingRemovalRate = "🔴 Possibly Restricted or Filtered";
          } else if (visibilityRate < 0.5 && STR > 0.05 && STR < 0.15) {
            metrics.Active.listingRemovalRate = "🟡 Possibly Restricted, Some Sales";
          } else if (visibilityRate < 0.7 && STR > 0.2) {
            metrics.Active.listingRemovalRate = "🟣 Possibly Restricted, Strong Sales";
          } else if (visibilityRate > 0.5 && STR < 0.1) {
            metrics.Active.listingRemovalRate = "🟠 Low Sales (or Broad Query)";
          } else if (visibilityRate > 0.7 && STR > 0.15 && STR < 0.4) {
            metrics.Active.listingRemovalRate = "🟢 Clean & Performing";
          } else if (visibilityRate > 0.7 && STR > 0.4) {
            metrics.Active.listingRemovalRate = "🔥 Hot Item";
          } else {
            metrics.Active.listingRemovalRate = "⚪ Unclear";
          }
        } else {
          metrics.Active.listingRemovalRate = null;
        }


      } else {
      }

      const soldItems = metrics.Sold.totalSoldItems
        ? parseInt(String(metrics.Sold.totalSoldItems).replace(/,/g, ""), 10)
        : 0;
      const sellThrough = metrics.Sold.sellThrough
        ? parseFloat(String(metrics.Sold.sellThrough).replace("%", ""))
        : 0;


      // Always use a local variable for estActiveItems
      let estActiveItems_active = 0;
      if (soldItems > 0 && sellThrough > 0) {
        estActiveItems_active = Math.max(0, Math.round(soldItems / (sellThrough / 100)) - soldItems); // Subtract soldItems
        metrics.Active.estActiveItems = estActiveItems_active.toLocaleString(); // write the final value to the object
      } else {
        metrics.Active.estActiveItems = 0; 
      }



      // figure avg price position using priceHL (chart-based)
      try {
        if (metrics.Sold.avgSoldPrice && metrics.Sold.priceHL) {
          const avgSold = parseFloat(metrics.Sold.avgSoldPrice.replace(/[$,]/g, ""));

          // Parse priceHL string like $141.49 / $70.82 -> [70.82, 141.49]
          const hlParts = metrics.Sold.priceHL
            .split("/")
            .map(v => parseFloat(v.replace(/[$,]/g, "").trim()));

          if (hlParts.length !== 2 || hlParts.some(isNaN)) {
            console.warn("⚠️ Invalid priceHL for Avg Price Position:", metrics.Sold.priceHL);
            metrics.Sold.medianPricePosition = null;
            return;
          }

          // Confirm order
          let [maxPrice, minPrice] = hlParts;
          if (minPrice > maxPrice) [minPrice, maxPrice] = [maxPrice, minPrice]; // auto-fix if reversed

          if (maxPrice === minPrice) {
            metrics.Sold.medianPricePosition = "1.00"; // Flat market
            return;
          }

          // Calculate where avg price sits in the chart range
          let avgPricePosition = (avgSold - minPrice) / (maxPrice - minPrice);
          avgPricePosition = Math.min(Math.max(avgPricePosition, 0), 1); // Clamp 0-1

          metrics.Sold.medianPricePositionRaw = avgPricePosition;
          metrics.Sold.medianPricePosition = avgPricePosition.toFixed(2);
        } else {
          metrics.Sold.medianPricePosition = null;
        }
      } catch (err) {
        metrics.Sold.medianPricePosition = null;
      }


      // figure  totalItemVolume
      metrics.totalItemVolume = (soldItems + estActiveItems_active).toLocaleString();

      const soldListings = metrics.Sold.estSoldListings
        ? parseInt(String(metrics.Sold.estSoldListings).replace(/,/g, ""), 10)
        : 0;
      const activeListings = metrics.Active.totalActiveListings
        ? parseInt(String(metrics.Active.totalActiveListings).replace(/,/g, ""), 10)
        : 0;

      if (soldListings > 0 && activeListings > 0) {
        metrics.totalListingVolume = (soldListings + activeListings).toLocaleString();
      } else {
        metrics.totalListingVolume = "0"; 
      }

      
     
      window.__terapeakMetrics = metrics;
      
      //console.log("Final metrics:", metrics); // log structured metrics object
      
      updateOverlay(metrics);
    });
    //end of XHR.send



    
    // send metrics to popup
    window.postMessage({
      type: "TERAPEAK_METRICS_READY",
      payload: metrics
    }, "*");


    

    
    return send.apply(this, arguments);
  };


    function updateOverlay(metrics) {
      const container = document.getElementById("metrics");
      if (!container) return;

      container.innerHTML = ""; // Clear previous content

      // Flatten Sold and Active into one merged metrics object
      const merged = {
        ...metrics,
        ...metrics?.Sold,
        ...Object.fromEntries(Object.entries(metrics?.Active || {}).map(([k, v]) => [`${k}_active`, v]))
      };

      // Convert parsedSubcategoryNames (Set or Array) to a string if it exists
      if (merged.parsedSubcategoryNames instanceof Set) {
        merged.parsedSubcategoryNames = Array.from(merged.parsedSubcategoryNames)
          .filter(name => name !== "All Categories") // Exclude "All Categories"
          .join(", ");
      } else if (Array.isArray(merged.parsedSubcategoryNames)) {
        merged.parsedSubcategoryNames = merged.parsedSubcategoryNames
          .filter(name => name !== "All Categories") // Exclude "All Categories"
          .join(", ");
      }

      // Use the same metricsGroups structure from popup.js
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
            "marketVelocity",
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
            "weekdayBarsVolume",
            "weekdayBarsSales",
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
          openByDefault: false // closed by default
        }
      ];

      // Render metrics in groups
      metricsGroups.forEach(group => {
        const details = document.createElement("details");
        const tooltipMap = {
        listingRemovalRate_active: "Classifies listings based on visibility and sales patterns. Useful for identifying potential listing removals, competition inefficiencies, and top-performing search terms.",
        top90PercentSoldCategories: "Breakdown of master categories covering 90% of sold items. Shows where demand is concentrated at the highest level.",
        formattedSubcategoryNames: "Lowest-level (leaf) eBay categories assigned to listings. Useful for identifying niche segments and item targeting.",
        soldOverActive: "A powerful short-term demand signal. High values here mean inventory is being bought up quickly — if this value is greater than 1, it suggests that listings are selling faster than they are being created.",
        soldPriceVolatility: "A measure of how much sold prices fluctuate over time. High volatility indicates price instability, while low volatility suggests stable pricing.",
        soldVolumeVolatility: "A measure of how much sold item counts fluctuate over time. High volatility indicates demand instability, while low volatility suggests stable demand.",
        medianPricePosition: "The average position of sold items in the chart's price range. A value of 0.50 means the average sold price is in the middle of the range, while 0.00 or 1.00 indicates it is at the extremes.",
        slowestDay: "Composite score based on volume and revenue.",
        sellThrough: "The percentage of sold listings relative to active listings with all volume considered. Sell Through is calculated as (Sold Items / (Sold Items + Active Items)) * 100.",
        avgTimeToSell: "This is a worst-case estimate of how long it could take to sell this item based on the current sell-through rate and search range. Sell-through rate is the percentage of the market that converts per period.",
        marketVelocity: "Calculated as: √STR*max(1.0,ln((sold + 1)^0.4)) Market Velocity combines both the sell-through rate and the absolute number of sold items to provide a balanced score of the market's overall quality."
      };
        if (group.openByDefault) details.open = true;

        const summary = document.createElement("summary");
        summary.textContent = group.title;
        summary.style.fontSize = "18px"; // Increase header size
        summary.style.fontWeight = "bold"; // Make headers bold
        summary.style.marginBottom = "6px"; // Add spacing below headers
        details.appendChild(summary);



        group.keys.forEach(key => {
          if (merged[key] !== undefined) {
            const div = document.createElement("div");
            div.className = "metric";
            div.style.marginBottom = "3px";
            div.style.padding = "4px 0";

            const metricKey = document.createElement("strong");
            metricKey.textContent = formatKey(key);

            // Tooltip handling
            if (tooltipMap[key]) {
              const tooltipIcon = document.createElement("span");
              tooltipIcon.textContent = "ⓘ"; 
              tooltipIcon.style.cursor = "pointer";
              tooltipIcon.style.marginLeft = "4px";
              tooltipIcon.style.color = "#007bff"; 
              tooltipIcon.title = tooltipMap[key]; 
              metricKey.appendChild(tooltipIcon);
            }

            div.appendChild(metricKey);
            div.innerHTML += ": ";

            // Special rendering for ASCII bar metrics
            if (key === "weekdayBarsVolume" || key === "weekdayBarsSales") {
              const pre = document.createElement("pre");
              pre.style.whiteSpace = "pre";       // preserve \n
              pre.style.fontFamily = "monospace"; // align bars
              pre.style.margin = "0";
              pre.innerText = merged[key];        // innerText preserves \n
              div.appendChild(pre);
            } else {
              div.innerHTML += merged[key];
            }

            details.appendChild(div);
          }
        });


        details.style.marginBottom = "16px"; // spacing between groups
        container.appendChild(details);
      });

      // Show overlay
      const overlay = document.getElementById("metricsOverlay");
    }

    // should always be same as popup.js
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
        weekdayBarsSales: "Revenue by Weekday",
        weekdayBarsVolume: "Volume by Weekday",
        peakRevDay: "Peak Revenue On",
        avgTimeToSell: "Max Days to Sale",
        marketVelocity: "Market Velocity"
      };


      return customNames[k] || k
        .replace(/_active$/, "") // Remove "_active" suffix
        .replace(/([A-Z])/g, " $1") // Add spaces before uppercase letters
        .replace(/^./, str => str.toUpperCase()); // Capitalize the first letter
    }

  // Call updateOverlay whenever metrics are updated
  setTimeout(() => {
    if (window.__terapeakMetrics) {
      updateOverlay(window.__terapeakMetrics);
    }
  }, 200);
})();
