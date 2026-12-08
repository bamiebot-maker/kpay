const assert = require('assert');
const stellarService = require('./services/stellarService');

async function run() {
    const sampleBook = {
        bids: [
            { price: '0.0995', amount: '500' },
            { price: '0.0990', amount: '1000' }
        ],
        asks: [
            { price: '0.1005', amount: '200' },
            { price: '0.1020', amount: '800' }
        ]
    };

    // 1. Mid-market & spread %
    const m1 = stellarService.computeOrderbookMetrics(sampleBook, 100);
    assert.strictEqual(m1.midPrice, 0.1);
    assert.strictEqual(m1.spreadPct, 1);
    assert.strictEqual(m1.estimatedSlippagePct, 0.5);
    assert.strictEqual(m1.sufficientDepth, true);

    // 2. Multi-level slippage calculation
    const m2 = stellarService.computeOrderbookMetrics(sampleBook, 600);
    assert.strictEqual(m2.estimatedSlippagePct, 1.5);

    // 3. Empty orderbook graceful fallback
    const empty = stellarService.computeOrderbookMetrics({ bids: [], asks: [] }, 50);
    assert.strictEqual(empty.spreadPct, null);
    assert.strictEqual(empty.sufficientDepth, false);

    // 4. getOrderBookSpread with mocked Horizon response
    const res = await stellarService.getOrderBookSpread('XLM', 'USDC', 100, 5, async (url) => {
        assert.ok(url.includes('/order_book?'));
        assert.ok(url.includes('limit=5'));
        return { ok: true, async json() { return sampleBook; } };
    });
    assert.strictEqual(res.success, true);
    assert.strictEqual(res.pair, 'XLM/USDC');
    assert.strictEqual(res.spreadPct, 1);

    console.log('✅ ALL 4/4 SDEX ORDERBOOK SPREAD & SLIPPAGE TESTS PASSED!');
}

run().catch((err) => {
    console.error('❌ SDEX orderbook test failed:', err);
    process.exit(1);
});
