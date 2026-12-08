const assert = require('assert');
const stellarService = require('./services/stellarService');
const SwarmEngine = require('./services/swarmEngine');

let passed = 0;
let failed = 0;

async function test(name, fn) {
    try {
        await fn();
        passed++;
        console.log(`✅ [PASS] ${name}`);
    } catch (err) {
        failed++;
        console.error(`❌ [FAIL] ${name}: ${err.message}`);
    }
}

async function run() {
    await test('computePercentile calculates p10/p50/p90 accurately', () => {
        const samples = [100, 100, 100, 120, 150, 200, 250, 300, 400, 500];
        assert.strictEqual(stellarService.computePercentile(samples, 10), 100);
        assert.strictEqual(stellarService.computePercentile(samples, 50), 175);
        assert.strictEqual(stellarService.computePercentile(samples, 90), 410);
    });

    await test('classifyFeeTrend classifies rising, falling, and stable', () => {
        assert.strictEqual(stellarService.classifyFeeTrend(200, 100).trend, 'rising');
        assert.strictEqual(stellarService.classifyFeeTrend(100, 200).trend, 'falling');
        assert.strictEqual(stellarService.classifyFeeTrend(102, 100).trend, 'stable');
    });

    await test('getRecentLedgerFeeStats computes rolling averages, percentiles, and rising trend from 10 ledgers', async () => {
        const origFetch = global.fetch;
        // Order is desc (newest first): recent 5 ledgers at 300 stroops, older 5 at 100 stroops
        const records = [
            { sequence: 1010, base_fee_in_stroops: 300, operation_count: 80 },
            { sequence: 1009, base_fee_in_stroops: 300, operation_count: 70 },
            { sequence: 1008, base_fee_in_stroops: 300, operation_count: 60 },
            { sequence: 1007, base_fee_in_stroops: 300, operation_count: 50 },
            { sequence: 1006, base_fee_in_stroops: 300, operation_count: 40 },
            { sequence: 1005, base_fee_in_stroops: 100, operation_count: 30 },
            { sequence: 1004, base_fee_in_stroops: 100, operation_count: 20 },
            { sequence: 1003, base_fee_in_stroops: 100, operation_count: 20 },
            { sequence: 1002, base_fee_in_stroops: 100, operation_count: 15 },
            { sequence: 1001, base_fee_in_stroops: 100, operation_count: 15 }
        ];
        let requestedUrl = '';
        global.fetch = async (url) => {
            requestedUrl = url;
            return { ok: true, json: async () => ({ _embedded: { records } }) };
        };
        try {
            const stats = await stellarService.getRecentLedgerFeeStats(10);
            assert(requestedUrl.includes('/ledgers?order=desc&limit=10'));
            assert.strictEqual(stats.ledgerCount, 10);
            assert.strictEqual(stats.avgBaseFeeStroops, 200);
            assert.strictEqual(stats.avgOperationCount, 40);
            assert.strictEqual(stats.p10, 100);
            assert.strictEqual(stats.p50, 200);
            assert.strictEqual(stats.p90, 300);
            assert.strictEqual(stats.trend, 'rising');
            assert.strictEqual(stats.feeDeltaPct, 200);
        } finally {
            global.fetch = origFetch;
        }
    });

    await test('getRecentLedgerFeeStats detects falling trend when recent fees drop', async () => {
        const origFetch = global.fetch;
        const records = [
            { sequence: 2010, base_fee_in_stroops: 100, operation_count: 10 },
            { sequence: 2009, base_fee_in_stroops: 100, operation_count: 10 },
            { sequence: 2008, base_fee_in_stroops: 250, operation_count: 40 },
            { sequence: 2007, base_fee_in_stroops: 250, operation_count: 40 }
        ];
        global.fetch = async () => ({ ok: true, json: async () => ({ _embedded: { records } }) });
        try {
            const stats = await stellarService.getRecentLedgerFeeStats(4);
            assert.strictEqual(stats.trend, 'falling');
            assert.strictEqual(stats.avgBaseFeeStroops, 175);
            assert.strictEqual(stats.avgOperationCount, 25);
        } finally {
            global.fetch = origFetch;
        }
    });

    await test('getRecentLedgerFeeStats falls back gracefully on network error', async () => {
        const origFetch = global.fetch;
        global.fetch = async () => { throw new Error('network down'); };
        try {
            const stats = await stellarService.getRecentLedgerFeeStats(10);
            assert.strictEqual(stats.fallback, true);
            assert.strictEqual(stats.trend, 'stable');
            assert.strictEqual(stats.avgBaseFeeStroops, 100);
        } finally {
            global.fetch = origFetch;
        }
    });

    await test('SwarmEngine.analyzeConditions exposes feeTrend and 10-ledger feeHistory and flags rising spikes', async () => {
        const swarm = new SwarmEngine();
        swarm.fetchStellarFeeData = async () => ({
            currentBaseFeeStroops: 450,
            currentBaseFeeXLM: '0.0000450',
            minAcceptedFee: 100,
            modeAcceptedFee: 300,
            p90Fee: 450,
            ledgerCapacityUsage: 0.4
        });
        swarm.fetchStellarNetworkData = async () => ({
            latestLedger: 5000,
            operationCount: 65,
            transactionCount: 25,
            capacityUsage: 0.4
        });
        swarm.fetchSDEXLiquidity = async () => ({ success: true, paths: [] });
        swarm.fetchHistoricalLedgerFees = async () => ({
            ledgerCount: 10,
            avgBaseFeeStroops: 210,
            avgOperationCount: 42.5,
            p10: 100,
            p50: 150,
            p90: 300,
            trend: 'rising',
            feeDeltaPct: 140
        });

        const result = await swarm.analyzeConditions({});
        assert.strictEqual(result.feeTrend, 'rising');
        assert.strictEqual(result.feeHistory.ledgerCount, 10);
        assert.strictEqual(result.feeHistory.p10, 100);
        assert.strictEqual(result.feeHistory.p50, 150);
        assert.strictEqual(result.feeHistory.p90, 300);
        assert.strictEqual(result.feeHistory.avgBaseFeeStroops, 210);
        assert.strictEqual(result.feeHistory.avgOperationCount, 42.5);
        assert.strictEqual(result.stellarMetrics.feeTrend, 'rising');

        const feeBots = swarm.microbots.filter(b => b.specialization === 'stellar_fee_stats');
        assert.strictEqual(feeBots.length, 6);
        assert(feeBots.every(b => b.lastVote && b.lastVote.recommend === false));
        assert(feeBots[0].lastVote.reason.includes('Short-term fee spike'));
    });

    console.log(`\nfee-percentiles: ${passed}/${passed + failed} passed`);
    if (failed > 0) process.exit(1);
}

run();
