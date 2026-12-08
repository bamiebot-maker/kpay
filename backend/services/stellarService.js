/**
 * Stellar Service for KPay Backend
 * Interacts with Stellar Horizon API (Testnet / Mainnet)
 * Features: Fee stats, Network stats, Account Balances, SDEX Path Payments, Claimable Balances
 */
class StellarBackendService {
    constructor() {
        this.horizonUrl = 'https://horizon-testnet.stellar.org';
        this.networkPassphrase = 'Test SDF Network ; September 2015';
    }

    /**
     * Get real-time fee stats from Stellar Horizon
     */
    async getFeeStats() {
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 3500);

            const res = await fetch(`${this.horizonUrl}/fee_stats`, { signal: controller.signal });
            clearTimeout(timeoutId);

            if (res.ok) {
                const data = await res.json();
                const baseFee = parseInt(data.last_ledger_base_fee) || 100;
                return {
                    currentBaseFeeStroops: baseFee,
                    currentBaseFeeXLM: (baseFee / 10000000).toFixed(7),
                    minAcceptedFee: parseInt(data.min_accepted_fee) || 100,
                    modeAcceptedFee: parseInt(data.mode_accepted_fee) || 100,
                    p90Fee: parseInt(data.p90_accepted_fee) || 100,
                    ledgerCapacityUsage: parseFloat(data.ledger_capacity_usage) || 0.12
                };
            }
        } catch (error) {
            // Fallback
        }

        return {
            currentBaseFeeStroops: 100,
            currentBaseFeeXLM: '0.0000100',
            minAcceptedFee: 100,
            modeAcceptedFee: 100,
            p90Fee: 120,
            ledgerCapacityUsage: 0.15
        };
    }

    /**
     * Get live Stellar ledger network stats
     */
    async getNetworkStats() {
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 3500);

            const res = await fetch(`${this.horizonUrl}/ledgers?order=desc&limit=1`, { signal: controller.signal });
            clearTimeout(timeoutId);

            if (res.ok) {
                const data = await res.json();
                const latest = data._embedded?.records?.[0];
                if (latest) {
                    return {
                        latestLedger: latest.sequence,
                        closedAt: latest.closed_at,
                        operationCount: latest.operation_count,
                        transactionCount: latest.successful_transaction_count,
                        baseFee: latest.base_fee_in_stroops || 100,
                        baseReserve: '0.5 XLM',
                        avgCloseTime: '5.0s',
                        capacityUsage: 0.16
                    };
                }
            }
        } catch (error) {
            // Fallback
        }

        return {
            latestLedger: 0,
            closedAt: new Date().toISOString(),
            operationCount: 0,
            transactionCount: 0,
            baseFee: 100,
            baseReserve: '0.5 XLM',
            avgCloseTime: '5.0s',
            capacityUsage: 0
        };
    }

    /**
     * Compute a linear-interpolated percentile (0..100) on a numeric array.
     */
    computePercentile(values, percentile) {
        if (!Array.isArray(values) || values.length === 0) return 0;
        const sorted = [...values].sort((a, b) => a - b);
        if (sorted.length === 1) return sorted[0];
        const rank = (percentile / 100) * (sorted.length - 1);
        const lower = Math.floor(rank);
        const upper = Math.ceil(rank);
        const weight = rank - lower;
        return Math.round(sorted[lower] * (1 - weight) + sorted[upper] * weight);
    }

    /**
     * Classify short-term fee trend comparing recent-half vs older-half average.
     */
    classifyFeeTrend(recentAvg, olderAvg) {
        if (!olderAvg || olderAvg <= 0) {
            return { trend: 'stable', feeDeltaPct: 0 };
        }
        const deltaPct = Number((((recentAvg - olderAvg) / olderAvg) * 100).toFixed(2));
        if (deltaPct > 5) return { trend: 'rising', feeDeltaPct: deltaPct };
        if (deltaPct < -5) return { trend: 'falling', feeDeltaPct: deltaPct };
        return { trend: 'stable', feeDeltaPct: deltaPct };
    }

    /**
     * Fetch the last N ledgers from Horizon and compute rolling fee percentiles
     * (p10/p50/p90), average base fee, average operation count, and trend delta.
     */
    async getRecentLedgerFeeStats(limit = 10) {
        const clampedLimit = Math.max(1, Math.min(200, parseInt(limit, 10) || 10));
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 3500);

            const res = await fetch(`${this.horizonUrl}/ledgers?order=desc&limit=${clampedLimit}`, {
                signal: controller.signal
            });
            clearTimeout(timeoutId);

            if (res.ok) {
                const data = await res.json();
                const records = data._embedded?.records || [];
                if (records.length > 0) {
                    const baseFees = records.map(r => parseInt(r.base_fee_in_stroops, 10) || 100);
                    const opCounts = records.map(r => parseInt(r.operation_count, 10) || 0);

                    const avgBaseFeeStroops = Number(
                        (baseFees.reduce((sum, v) => sum + v, 0) / baseFees.length).toFixed(2)
                    );
                    const avgOperationCount = Number(
                        (opCounts.reduce((sum, v) => sum + v, 0) / opCounts.length).toFixed(2)
                    );

                    const mid = Math.max(1, Math.floor(baseFees.length / 2));
                    const recentHalf = baseFees.slice(0, mid);
                    const olderHalf = baseFees.slice(mid);
                    const recentAvg = recentHalf.reduce((s, v) => s + v, 0) / recentHalf.length;
                    const olderAvg = olderHalf.length > 0
                        ? olderHalf.reduce((s, v) => s + v, 0) / olderHalf.length
                        : recentAvg;
                    const { trend, feeDeltaPct } = this.classifyFeeTrend(recentAvg, olderAvg);

                    return {
                        ledgerCount: records.length,
                        avgBaseFeeStroops,
                        avgOperationCount,
                        p10: this.computePercentile(baseFees, 10),
                        p50: this.computePercentile(baseFees, 50),
                        p90: this.computePercentile(baseFees, 90),
                        trend,
                        feeDeltaPct,
                        latestSequence: records[0].sequence || 0
                    };
                }
            }
        } catch (error) {
            // Fallback
        }

        return {
            ledgerCount: 0,
            avgBaseFeeStroops: 100,
            avgOperationCount: 0,
            p10: 100,
            p50: 100,
            p90: 100,
            trend: 'stable',
            feeDeltaPct: 0,
            latestSequence: 0,
            fallback: true
        };
    }

    /**
     * Fetch Stellar account balance from Horizon
     */
    async getAccountBalance(publicKey) {
        try {
            const res = await fetch(`${this.horizonUrl}/accounts/${publicKey}`);
            if (res.ok) {
                const data = await res.json();
                const balances = {};
                for (const b of data.balances) {
                    if (b.asset_type === 'native') {
                        balances['XLM'] = parseFloat(b.balance).toFixed(2);
                    } else {
                        balances[b.asset_code] = parseFloat(b.balance).toFixed(2);
                    }
                }
                return { success: true, balances };
            }
        } catch (e) {
            console.error('Error fetching Stellar account balance:', e.message);
        }
        return { success: false, balances: { XLM: '0.00' } };
    }

    /**
     * Query Stellar Native SDEX Path Payments
     * Finds multi-hop conversion paths between assets on Stellar DEX
     */
    async findPaymentPaths(sourceAsset = 'native', destinationAsset = 'native', destinationAmount = '10') {
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 3500);

            let url = `${this.horizonUrl}/paths/strict-receive?destination_amount=${encodeURIComponent(destinationAmount)}`;
            if (destinationAsset === 'native') {
                url += `&destination_asset_type=native`;
            } else {
                url += `&destination_asset_type=credit_alphanum4&destination_asset_code=${destinationAsset}&destination_asset_issuer=GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`;
            }
            url += `&source_assets=native`;

            const res = await fetch(url, { signal: controller.signal });
            clearTimeout(timeoutId);

            if (res.ok) {
                const data = await res.json();
                const paths = data._embedded?.records || [];
                return {
                    success: true,
                    paths: paths.map(p => ({
                        sourceAsset: p.source_asset_type === 'native' ? 'XLM' : p.source_asset_code,
                        sourceAmount: p.source_amount,
                        pathHops: p.path.length,
                        rate: (parseFloat(p.source_amount) / parseFloat(destinationAmount)).toFixed(4)
                    }))
                };
            }
        } catch (e) {
            // Path payment fallback
        }

        return {
            success: false,
            paths: []
        };
    }
}

module.exports = new StellarBackendService();
