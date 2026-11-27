

/**
 * @param {number} daysBack
 * @param {string} tzStr
 * @returns {[number, number]}
 */
function getEpochRange(daysBack = 90, tzStr = "America/New_York") {
    const now = new Date();
    const past = new Date(now.getTime() - (daysBack * 24 * 60 * 60 * 1000));
    
    return [past.getTime(), now.getTime()];
}

/**
 * @param {string} keywords
 * @param {number} categoryId
 * @param {string} tabName
 * @param {string[]} searchModules
 * @returns {Promise<object>}
 */
export async function getTerapeakSold(keywords, categoryId, tabName, searchModules) {
  console.log(`Fetching Terapeak data for "${keywords}" in category ${categoryId} (${tabName}) with modules: ${searchModules.join(", ")}`);
    const [startMs, endMs] = getEpochRange();

    const builtModules = searchModules.map(m => `modules=${m}`).join("&");

    const headers = {
        "accept": "*/*",
        "accept-language": "en-US,en;q=0.9",
        "content-type": "application/json",
        "referer": "https://www.ebay.com/sh/research",
        "sec-ch-ua": '"Chromium";v="120", "Not-A.Brand";v="99"',
        "sec-ch-ua-mobile": "?0",
        "sec-ch-ua-platform": '"Windows"',
        "sec-fetch-dest": "empty",
        "sec-fetch-mode": "cors",
        "sec-fetch-site": "same-origin",
        "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "x-requested-with": "XMLHttpRequest"
    };

    const params = new URLSearchParams({
        "marketplace": "EBAY-US",
        "keywords": keywords,
        "tabName": tabName,
        "dayRange": "90",
        "offset": "0",
        "limit": "50",
        "startDate": startMs.toString(),
        "endDate": endMs.toString(),
        "tz": "America/New_York",
        "categoryId": categoryId.toString(),
    });

    try {
        const response = await fetch(`https://www.ebay.com/sh/research/api/search?${params}&${builtModules}`, {
            method: "GET",
            headers: headers,
            credentials: "include"
        });

        if (!response.ok) {
            return { error: `HTTP ${response.status}`, text: await response.text() };
        }

        const text = await response.text();
        try {
            return JSON.parse(text);
        } catch (e) {
            return { error: "Invalid JSON in response", text: text };
        }
    } catch (e) {
        return { error: `Request failed: ${e.message}` };
    }
}

/**
 * Parse chunks from Terapeak response
 * @param {string} rawText - Raw response text
 * @returns {object} - Parsed data structure
 */
function parseChunks(rawText) {
    const data = {
        financial_summary: {},
        chart_insights: {},
        sales_by_day: {},
        sold_results: [],
        condition_filter: [],
        format_filter: [],
        top_rated_filter: [],
        leaf_categories: [],
        category_counts: {}
    };

    const chunks = rawText.trim().split("\n");
    
    for (const chunk of chunks) {
        if (!chunk.trim()) continue;
        
        try {
            const mod = JSON.parse(chunk);
            const moduleType = mod._type;

            // Financial Summary
            if (moduleType === "ResearchAggregateModule") {
                const sections = mod.sections || [];
                for (const section of sections) {
                    for (const item of section.dataItems || []) {
                        const header = item.header?.textSpans?.[0]?.text;
                        const value = item.value?.textSpans?.[0]?.text;
                        if (header && value) {
                            data.financial_summary[header] = value;
                        }
                    }
                }
            }

            // Chart Insights (only in sold)
            else if (moduleType === "MetricsTrendsModule") {
                const series = mod.series || [];

                // Helper functions
                const parseSeries = (seriesList, seriesId) => {
                    const found = seriesList.find(s => s.id === seriesId);
                    return found?.data || [];
                };

                const getPriceRange = (data) => {
                    const values = data.map(point => point[1]).filter(v => v !== null);
                    return values.length > 0 ? [Math.min(...values), Math.max(...values)] : [null, null];
                };

                const calculateVolatility = (data) => {
                    const values = data.map(point => point[1]).filter(v => v !== null);
                    if (values.length === 0) return 0;
                    
                    const mean = values.reduce((a, b) => a + b, 0) / values.length;
                    const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
                    const stddev = Math.sqrt(variance);
                    
                    return mean ? Math.round((stddev / mean) * 100) / 100 : 0;
                };

                const avgSold = parseSeries(series, "averageSold");
                const quantity = parseSeries(series, "quantity");
                const regression = parseSeries(series, "quantityRegressionLine");

                const [priceLow, priceHigh] = getPriceRange(avgSold);
                const [quantityLow, quantityHigh] = getPriceRange(quantity);

                data.chart_insights = {
                    price_high: priceHigh,
                    price_low: priceLow,
                    volume_high: quantityHigh !== null ? Math.floor(quantityHigh) : null,
                    volume_low: quantityLow !== null ? Math.floor(quantityLow) : null,
                    price_volatility: calculateVolatility(avgSold),
                    quantity_volatility: calculateVolatility(quantity),
                    trend: regression.length > 0 
                        ? (regression[regression.length - 1][1] > regression[0][1] ? "Up" 
                            : regression[regression.length - 1][1] < regression[0][1] ? "Down" 
                            : "Flat")
                        : "Flat"
                };

                // Sales by day
                const volumeByDay = {};
                const revenueByDay = {};
                
                for (let i = 0; i < quantity.length && i < avgSold.length; i++) {
                    const [tsQ, qty] = quantity[i];
                    const [tsP, price] = avgSold[i];
                    
                    if (qty === null || price === null) continue;
                    
                    const weekday = new Date(tsQ).toLocaleDateString('en-US', { weekday: 'short' });
                    volumeByDay[weekday] = (volumeByDay[weekday] || 0) + qty;
                    revenueByDay[weekday] = (revenueByDay[weekday] || 0) + (qty * price);
                }

                data.sales_by_day = {
                    volume: volumeByDay,
                    revenue: revenueByDay
                };
            }

            // Sold Results (only in sold)
            else if (moduleType === "SearchResultsModule") {
                const results = mod.results || [];
                for (const result of results) {
                    const title = result.listing?.title?.textSpans?.[0]?.text;
                    const avgPrice = result.avgsalesprice?.avgsalesprice?.textSpans?.[0]?.text;
                    const sold = result.itemssold?.textSpans?.[0]?.text;
                    const revenue = result.totalsales?.textSpans?.[0]?.text;
                    const lastSold = result.datelastsold?.textSpans?.[0]?.text;
                    const url = result.listing?.title?.action?.URL;

                    const match = url ? url.match(/\/itm\/(\d+)/) : null;
                    const itemId = match ? match[1] : null;

                    data.sold_results.push({
                        item_id: itemId,
                        title: title,
                        avg_price: avgPrice,
                        sold_count: sold,
                        total_revenue: revenue,
                        last_sold_date: lastSold
                    });
                }
            }

            // Filters
            else if (moduleType === "SearchV2FilterModule") {
                const filters = mod.filters || {};

                // Condition filter
                const conditionOpts = filters.conditionFilter?.options || [];
                for (const opt of conditionOpts) {
                    data.condition_filter.push({
                        id: opt.value,
                        label: opt.text,
                        count: opt.count
                    });
                }

                // Format filter
                const formatOpts = filters.formatFilter?.options || [];
                for (const opt of formatOpts) {
                    data.format_filter.push({
                        id: opt.value,
                        label: opt.text,
                        count: opt.count
                    });
                }

                // Top rated filter
                const ratedOpts = filters.topRatedProductsFilter?.options || [];
                for (const opt of ratedOpts) {
                    data.top_rated_filter.push({
                        id: opt.value,
                        label: opt.text,
                        count: opt.count
                    });
                }

                // Leaf categories
                const catDropdown = mod.categorySelection?.categoryDropdown || {};
                for (const opt of catDropdown.options || []) {
                    data.leaf_categories.push({
                        id: opt.id,
                        name: opt.name
                    });
                }
            }

            // Category counts
            else if (moduleType === "CategoryCrumbModule") {
                const primary = mod.primaryCategories || {};
                const leaf = mod.leafCategories || {};

                for (const cat of primary.categoryCount || []) {
                    data.category_counts[cat.text] = {
                        id: cat.value,
                        count: cat.count,
                        type: "primary"
                    };
                }

                for (const cat of leaf.categoryCount || []) {
                    data.category_counts[cat.text] = {
                        id: cat.value,
                        count: cat.count,
                        type: "leaf"
                    };
                }
            }

        } catch (e) {
            // Skip invalid JSON chunks
            continue;
        }
    }

    return data;
}

/**
 * @param {object} soldResult
 * @param {object} activeResult
 * @returns {object}
 */
export function extractTerapeakData(soldResult, activeResult) {
    const soldData = parseChunks(soldResult.text || "");
    const activeData = parseChunks(activeResult.text || "");

    return {
        sold: soldData,
        active: activeData
    };
}

// Export for use in extension
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        getTerapeakSold,
        extractTerapeakData,
        parseChunks,
        getEpochRange,
        ACTIVE_MODULES,
        SOLD_MODULES
    };
}

/*
async function testTerapeak() {
    const keywords = "La Crosse Technology weather station";
    const categoryId = 0; // or specific category
    
    const soldRaw = await getTerapeakSold(keywords, categoryId, "sold", SOLD_MODULES);
    const activeRaw = await getTerapeakSold(keywords, categoryId, "active", ACTIVE_MODULES);
    
    const data = extractTerapeakData(soldRaw, activeRaw);
    
    console.log(JSON.stringify(data, null, 2));
}
*/