/**
 * Market quote plumbing for StellarService.getMarketData (issue #29).
 *
 * CoinGecko's free tier answers HTTP 429 often enough that the dashboard used to
 * lose its XLM price entirely. Three pieces live here, kept free of Stellar SDK
 * imports so they can be tested without a browser:
 *
 * - a 60 second in-memory cache, so a burst of renders costs one request;
 * - `impliedXlmUsd`, which turns an SDEX path-find rate into an XLM price;
 * - `resolveMarketQuote`, which tries CoinGecko, falls back to the order book,
 *   and otherwise reports "unavailable" with no invented percentages.
 */

export const MARKET_CACHE_TTL_MS = 60_000;

export const COINGECKO_PRICE_URL =
  'https://api.coingecko.com/api/v3/simple/price?ids=stellar,usd-coin,euro-coin&vs_currencies=usd&include_24hr_change=true';

function unavailableQuote() {
  return {
    success: false,
    xlmUsd: null,
    xlmChange24h: null,
    usdcUsd: 1.0,
    usdcChange24h: null,
    eurcUsd: null,
    eurcChange24h: null,
    source: 'unavailable',
    updatedAt: null
  };
}

export function createMarketCache(ttlMs = MARKET_CACHE_TTL_MS, clock = () => Date.now()) {
  let entry = null;
  return {
    read() {
      if (!entry || clock() - entry.at >= ttlMs) return null;
      return { ...entry.data, cached: true };
    },
    write(data) {
      entry = { at: clock(), data };
      return data;
    },
    clear() {
      entry = null;
    }
  };
}

/**
 * `estimatedRate` is XLM per USDC from `/paths/strict-receive`; USDC is treated
 * as $1, so one over that rate is the dollar price of one XLM.
 */
export function impliedXlmUsd(estimatedRate) {
  const xlmPerUsdc = Number.parseFloat(estimatedRate);
  if (!Number.isFinite(xlmPerUsdc) || xlmPerUsdc <= 0) return null;
  return 1 / xlmPerUsdc;
}

export async function resolveMarketQuote({
  cache,
  fetchImpl = (...args) => fetch(...args),
  getSdexImplied = async () => null,
  force = false,
  now = () => new Date()
} = {}) {
  if (!force) {
    const hit = cache.read();
    if (hit) return hit;
  }

  try {
    const res = await fetchImpl(COINGECKO_PRICE_URL);
    if (res.ok) {
      const data = await res.json();
      return cache.write({
        success: true,
        xlmUsd: data.stellar?.usd ?? null,
        xlmChange24h: data.stellar?.usd_24h_change ?? null,
        usdcUsd: data['usd-coin']?.usd ?? 1.0,
        usdcChange24h: data['usd-coin']?.usd_24h_change ?? 0,
        eurcUsd: data['euro-coin']?.usd ?? null,
        eurcChange24h: data['euro-coin']?.usd_24h_change ?? null,
        source: 'coingecko',
        updatedAt: now().toISOString()
      });
    }
  } catch {
    // Rate limited or offline: the order book is the next best evidence.
  }

  let xlmUsd = null;
  try {
    xlmUsd = await getSdexImplied();
  } catch {
    xlmUsd = null;
  }
  if (xlmUsd) {
    // A path find has no history, so the 24h change is genuinely unknown; null
    // keeps the dashboard from printing a percentage it never measured.
    return cache.write({
      success: true,
      xlmUsd,
      xlmChange24h: null,
      usdcUsd: 1.0,
      usdcChange24h: null,
      eurcUsd: null,
      eurcChange24h: null,
      source: 'sdex',
      updatedAt: now().toISOString()
    });
  }

  return unavailableQuote();
}
