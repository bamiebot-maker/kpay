const HORIZON_TESTNET_URL = 'https://horizon-testnet.stellar.org';
const TESTNET_ASSET_ISSUER = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';

/**
 * Compute SDEX mid-market price, bid/ask spread %, and estimated slippage %
 * across the top-5 orderbook levels.
 */
export function computeOrderbookSpread(orderbook = {}, tradeAmount = 0) {
  const bids = (Array.isArray(orderbook.bids) ? orderbook.bids : [])
    .slice(0, 5)
    .map((b) => ({ price: parseFloat(b.price), amount: parseFloat(b.amount) }))
    .filter((b) => Number.isFinite(b.price) && b.price > 0 && Number.isFinite(b.amount) && b.amount > 0);

  const asks = (Array.isArray(orderbook.asks) ? orderbook.asks : [])
    .slice(0, 5)
    .map((a) => ({ price: parseFloat(a.price), amount: parseFloat(a.amount) }))
    .filter((a) => Number.isFinite(a.price) && a.price > 0 && Number.isFinite(a.amount) && a.amount > 0);

  if (bids.length === 0 || asks.length === 0) {
    return {
      bids,
      asks,
      bestBid: bids[0]?.price ?? null,
      bestAsk: asks[0]?.price ?? null,
      midPrice: null,
      spreadPct: null,
      estimatedSlippagePct: null,
      sufficientDepth: false
    };
  }

  const bestBid = bids[0].price;
  const bestAsk = asks[0].price;
  const midPrice = (bestBid + bestAsk) / 2;
  const spreadPct = midPrice > 0
    ? Number((((bestAsk - bestBid) / midPrice) * 100).toFixed(4))
    : 0;

  let estimatedSlippagePct = Number((spreadPct / 2).toFixed(4));
  let sufficientDepth = true;
  const desired = parseFloat(tradeAmount);

  if (Number.isFinite(desired) && desired > 0) {
    let remaining = desired;
    let totalCost = 0;
    let filled = 0;
    for (const level of asks) {
      const take = Math.min(remaining, level.amount);
      totalCost += take * level.price;
      filled += take;
      remaining -= take;
      if (remaining <= 0) break;
    }
    if (remaining > 0) sufficientDepth = false;
    if (filled > 0 && midPrice > 0) {
      const avgExecPrice = totalCost / filled;
      estimatedSlippagePct = Number(
        (Math.max(0, (avgExecPrice - midPrice) / midPrice) * 100).toFixed(4)
      );
    }
  }

  return {
    bids,
    asks,
    bestBid,
    bestAsk,
    midPrice: Number(midPrice.toFixed(6)),
    spreadPct,
    estimatedSlippagePct,
    sufficientDepth
  };
}

/**
 * Format a compact spread & slippage badge descriptor for UI components.
 */
export function formatSpreadBadge(metrics) {
  if (!metrics || metrics.spreadPct === null || metrics.spreadPct === undefined) {
    return {
      tier: 'unavailable',
      label: 'SDEX Spread: N/A',
      slippageLabel: 'Slippage: N/A'
    };
  }

  const spreadStr = `${Number(metrics.spreadPct).toFixed(2)}%`;
  const slippageStr = `${Number(metrics.estimatedSlippagePct ?? 0).toFixed(2)}%`;
  const tier =
    metrics.spreadPct <= 0.5 ? 'tight' : metrics.spreadPct <= 2.0 ? 'moderate' : 'wide';

  return {
    tier,
    label: `Spread: ${spreadStr}`,
    slippageLabel: `Est. Slippage: ${slippageStr}`
  };
}

/**
 * Query Horizon /order_book directly (top-5 bids & asks) for a pair.
 */
export async function fetchSdexOrderbookSpread(
  sellingAsset = 'XLM',
  buyingAsset = 'USDC',
  tradeAmount = 0,
  fetchImpl = fetch
) {
  const sellCode = String(sellingAsset || 'XLM').toUpperCase();
  const buyCode = String(buyingAsset || 'USDC').toUpperCase();

  if (sellCode === buyCode) {
    return {
      pair: `${sellCode}/${buyCode}`,
      bids: [],
      asks: [],
      bestBid: 1,
      bestAsk: 1,
      midPrice: 1,
      spreadPct: 0,
      estimatedSlippagePct: 0,
      sufficientDepth: true
    };
  }

  const params = new URLSearchParams({ limit: '5' });
  if (sellCode === 'XLM' || sellCode === 'NATIVE') {
    params.set('selling_asset_type', 'native');
  } else {
    params.set('selling_asset_type', 'credit_alphanum4');
    params.set('selling_asset_code', sellCode);
    params.set('selling_asset_issuer', TESTNET_ASSET_ISSUER);
  }

  if (buyCode === 'XLM' || buyCode === 'NATIVE') {
    params.set('buying_asset_type', 'native');
  } else {
    params.set('buying_asset_type', 'credit_alphanum4');
    params.set('buying_asset_code', buyCode);
    params.set('buying_asset_issuer', TESTNET_ASSET_ISSUER);
  }

  try {
    const res = await fetchImpl(`${HORIZON_TESTNET_URL}/order_book?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      return {
        pair: `${sellCode}/${buyCode}`,
        ...computeOrderbookSpread(data, tradeAmount)
      };
    }
  } catch (e) {
    // Graceful fallback when offline
  }

  return {
    pair: `${sellCode}/${buyCode}`,
    ...computeOrderbookSpread({}, tradeAmount)
  };
}
