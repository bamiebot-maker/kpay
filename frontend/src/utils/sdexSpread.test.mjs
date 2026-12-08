import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeOrderbookSpread,
  formatSpreadBadge,
  fetchSdexOrderbookSpread
} from './sdexSpread.js';

const MOCK_BOOK = {
  bids: [
    { price: '0.0995', amount: '500' },
    { price: '0.0990', amount: '1000' }
  ],
  asks: [
    { price: '0.1005', amount: '200' },
    { price: '0.1020', amount: '800' }
  ]
};

describe('sdexSpread utilities', () => {
  it('computes mid-market price and percentage spread from top bids/asks', () => {
    const metrics = computeOrderbookSpread(MOCK_BOOK, 100);
    assert.equal(metrics.bestBid, 0.0995);
    assert.equal(metrics.bestAsk, 0.1005);
    assert.equal(metrics.midPrice, 0.1);
    assert.equal(metrics.spreadPct, 1);
    assert.equal(metrics.estimatedSlippagePct, 0.5);
    assert.equal(metrics.sufficientDepth, true);
  });

  it('walks multiple ask levels to calculate larger-order price impact', () => {
    const metrics = computeOrderbookSpread(MOCK_BOOK, 600);
    // 200 @ 0.1005 + 400 @ 0.1020 => avg = 0.1015 => (0.1015 - 0.1) / 0.1 = 1.5%
    assert.equal(metrics.estimatedSlippagePct, 1.5);
    assert.equal(metrics.sufficientDepth, true);
  });

  it('flags insufficientDepth when trade size exceeds top-5 ask liquidity', () => {
    const metrics = computeOrderbookSpread(MOCK_BOOK, 2500);
    assert.equal(metrics.sufficientDepth, false);
  });

  it('returns null spread metrics gracefully for empty orderbook', () => {
    const metrics = computeOrderbookSpread({ bids: [], asks: [] }, 100);
    assert.equal(metrics.spreadPct, null);
    const badge = formatSpreadBadge(metrics);
    assert.equal(badge.tier, 'unavailable');
  });

  it('formats spread badge tiers and fetches from Horizon /order_book', async () => {
    assert.equal(formatSpreadBadge({ spreadPct: 0.25, estimatedSlippagePct: 0.12 }).tier, 'tight');
    assert.equal(formatSpreadBadge({ spreadPct: 1.2, estimatedSlippagePct: 0.6 }).tier, 'moderate');
    assert.equal(formatSpreadBadge({ spreadPct: 3.5, estimatedSlippagePct: 2.1 }).tier, 'wide');

    const res = await fetchSdexOrderbookSpread('XLM', 'USDC', 100, async () => ({
      ok: true,
      async json() {
        return MOCK_BOOK;
      }
    }));
    assert.equal(res.pair, 'XLM/USDC');
    assert.equal(res.spreadPct, 1);
  });
});
