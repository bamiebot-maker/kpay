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
     * Compute SDEX orderbook mid-market price, percentage spread, and estimated
     * price-impact/slippage percentage for a given trade size from top bids/asks.
     */
    computeOrderbookMetrics(orderbook = {}, tradeAmount = 0) {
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
            if (remaining > 0) {
                sufficientDepth = false;
            }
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
     * Fetch top-5 bids/asks from Stellar Horizon /order_book and compute spread
     * and estimated slippage percentage.
     */
    async getOrderBookSpread(sellingAsset = 'XLM', buyingAsset = 'USDC', amount = 0, limit = 5, fetchImpl = fetch) {
        const defaultIssuer = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
        const sellCode = String(sellingAsset || 'XLM').toUpperCase();
        const buyCode = String(buyingAsset || 'USDC').toUpperCase();

        const params = new URLSearchParams({ limit: String(Math.min(20, Math.max(1, limit))) });
        if (sellCode === 'XLM' || sellCode === 'NATIVE') {
            params.set('selling_asset_type', 'native');
        } else {
            params.set('selling_asset_type', 'credit_alphanum4');
            params.set('selling_asset_code', sellCode);
            params.set('selling_asset_issuer', defaultIssuer);
        }

        if (buyCode === 'XLM' || buyCode === 'NATIVE') {
            params.set('buying_asset_type', 'native');
        } else {
            params.set('buying_asset_type', 'credit_alphanum4');
            params.set('buying_asset_code', buyCode);
            params.set('buying_asset_issuer', defaultIssuer);
        }

        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 3500);
            const res = await fetchImpl(`${this.horizonUrl}/order_book?${params.toString()}`, {
                signal: controller.signal
            });
            clearTimeout(timeoutId);

            if (res.ok) {
                const data = await res.json();
                const metrics = this.computeOrderbookMetrics(data, amount);
                return {
                    success: true,
                    pair: `${sellCode}/${buyCode}`,
                    ...metrics
                };
            }
        } catch (e) {
            // Orderbook fallback
        }

        return {
            success: false,
            pair: `${sellCode}/${buyCode}`,
            ...this.computeOrderbookMetrics({}, amount)
        };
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

            const [res, orderbook] = await Promise.all([
                fetch(url, { signal: controller.signal }),
                this.getOrderBookSpread(
                    sourceAsset === 'native' ? 'XLM' : sourceAsset,
                    destinationAsset === 'native' ? 'XLM' : destinationAsset,
                    parseFloat(destinationAmount) || 0
                )
            ]);
            clearTimeout(timeoutId);

            if (res.ok) {
                const data = await res.json();
                const paths = data._embedded?.records || [];
                return {
                    success: true,
                    orderbook,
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
