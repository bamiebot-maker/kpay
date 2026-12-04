import assert from 'node:assert/strict';
import test from 'node:test';

import {
  COINGECKO_PRICE_URL,
  MARKET_CACHE_TTL_MS,
  createMarketCache,
  impliedXlmUsd,
  resolveMarketQuote
} from '../src/services/marketPrice.js';

function coingecko(payload, init = {}) {
  return () => Promise.resolve(new Response(JSON.stringify(payload), { status: 200, ...init }));
}

function failing(status) {
  return () => Promise.resolve(new Response('rate limited', { status }));
}

test('a successful quote is served from the cache for 60 seconds', async () => {
  let clock = 1_000;
  const cache = createMarketCache(MARKET_CACHE_TTL_MS, () => clock);
  let calls = 0;
  const fetchImpl = () => {
    calls += 1;
    return coingecko({
      stellar: { usd: 0.42, usd_24h_change: 3.5 },
      'usd-coin': { usd: 1, usd_24h_change: 0.01 },
      'euro-coin': { usd: 1.08, usd_24h_change: -0.2 }
    })();
  };

  const first = await resolveMarketQuote({ cache, fetchImpl });
  const second = await resolveMarketQuote({ cache, fetchImpl });

  assert.equal(calls, 1);
  assert.equal(first.cached, undefined);
  assert.equal(second.cached, true);
  assert.equal(second.xlmUsd, 0.42);
  assert.equal(first.source, 'coingecko');

  clock += MARKET_CACHE_TTL_MS;
  const third = await resolveMarketQuote({ cache, fetchImpl });
  assert.equal(calls, 2);
  assert.equal(third.cached, undefined);
});

test('force skips the cache without waiting for it to expire', async () => {
  const cache = createMarketCache(MARKET_CACHE_TTL_MS, () => 5_000);
  let calls = 0;
  const fetchImpl = () => {
    calls += 1;
    return coingecko({ stellar: { usd: 0.4 } })();
  };

  await resolveMarketQuote({ cache, fetchImpl });
  await resolveMarketQuote({ cache, fetchImpl, force: true });

  assert.equal(calls, 2);
});

test('a rate-limited CoinGecko falls back to the SDEX implied price', async () => {
  const cache = createMarketCache(MARKET_CACHE_TTL_MS, () => 1);
  const quote = await resolveMarketQuote({
    cache,
    fetchImpl: failing(429),
    getSdexImplied: async () => 0.125
  });

  assert.equal(quote.success, true);
  assert.equal(quote.source, 'sdex');
  assert.equal(quote.xlmUsd, 0.125);
  assert.equal(quote.xlmChange24h, null);
  assert.equal(quote.eurcChange24h, null);
  assert.ok(quote.updatedAt);
});

test('an unreachable order book reports unavailable, never a made-up number', async () => {
  const cache = createMarketCache(MARKET_CACHE_TTL_MS, () => 1);
  const quote = await resolveMarketQuote({
    cache,
    fetchImpl: failing(503),
    getSdexImplied: async () => null
  });

  assert.deepEqual(quote, {
    success: false,
    xlmUsd: null,
    xlmChange24h: null,
    usdcUsd: 1,
    usdcChange24h: null,
    eurcUsd: null,
    eurcChange24h: null,
    source: 'unavailable',
    updatedAt: null
  });
  assert.equal(cache.read(), null);
});

test('a throwing order book is treated the same as an empty one', async () => {
  const cache = createMarketCache();
  const quote = await resolveMarketQuote({
    cache,
    fetchImpl: () => Promise.reject(new Error('offline')),
    getSdexImplied: () => Promise.reject(new Error('horizon down'))
  });

  assert.equal(quote.success, false);
  assert.equal(quote.source, 'unavailable');
});

test('the SDEX rate converts to a dollar price per XLM', () => {
  assert.equal(impliedXlmUsd('8'), 0.125);
  assert.equal(impliedXlmUsd(2.5), 0.4);
  assert.equal(impliedXlmUsd('0'), null);
  assert.equal(impliedXlmUsd('not-a-number'), null);
  assert.equal(impliedXlmUsd('-4'), null);
  assert.equal(impliedXlmUsd(undefined), null);
});

test('the CoinGecko endpoint asks for the three assets and their daily change', () => {
  assert.match(COINGECKO_PRICE_URL, /ids=stellar,usd-coin,euro-coin/);
  assert.match(COINGECKO_PRICE_URL, /include_24hr_change=true/);
});
