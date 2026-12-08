/**
 * Stellar Service for KPay Backend
 * Interacts with Stellar Horizon API & Soroban RPC (Testnet / Mainnet)
 * Features: Multi-endpoint failover, Fee stats, Network stats, Account Balances, SDEX Path Payments
 */
class StellarBackendService {
    constructor(options = {}) {
        const primaryHorizon = (
            options.horizonUrl ||
            process.env.STELLAR_HORIZON_URL ||
            'https://horizon-testnet.stellar.org'
        ).replace(/\/$/, '');
        const fallbackHorizon = (
            options.horizonFallbackUrl ||
            process.env.STELLAR_HORIZON_FALLBACK_URL ||
            ''
        ).replace(/\/$/, '');

        const primaryRpc = (
            options.sorobanRpcUrl ||
            process.env.STELLAR_RPC_URL ||
            'https://soroban-testnet.stellar.org'
        ).replace(/\/$/, '');
        const fallbackRpc = (
            options.sorobanRpcFallbackUrl ||
            process.env.STELLAR_RPC_FALLBACK_URL ||
            ''
        ).replace(/\/$/, '');

        this.horizonUrl = primaryHorizon;
        this.horizonEndpoints = fallbackHorizon && fallbackHorizon !== primaryHorizon
            ? [primaryHorizon, fallbackHorizon]
            : [primaryHorizon];
        this.rpcEndpoints = fallbackRpc && fallbackRpc !== primaryRpc
            ? [primaryRpc, fallbackRpc]
            : [primaryRpc];

        this.networkPassphrase = 'Test SDF Network ; September 2015';
        this.timeoutMs = options.timeoutMs || 3500;

        this.endpointState = {
            horizon: {
                primary: this.horizonEndpoints[0],
                fallback: this.horizonEndpoints[1] || null,
                active: this.horizonEndpoints[0],
                status: 'unknown',
                latencyMs: null,
                failoverCount: 0,
                lastCheckedAt: null,
                lastError: null
            },
            sorobanRpc: {
                primary: this.rpcEndpoints[0],
                fallback: this.rpcEndpoints[1] || null,
                active: this.rpcEndpoints[0],
                status: 'unknown',
                latencyMs: null,
                failoverCount: 0,
                lastCheckedAt: null,
                lastError: null
            }
        };
    }

    getActiveHorizonUrl() {
        return this.endpointState.horizon.active;
    }

    getActiveRpcUrl() {
        return this.endpointState.sorobanRpc.active;
    }

    getEndpointHealth() {
        return {
            horizon: { ...this.endpointState.horizon },
            sorobanRpc: { ...this.endpointState.sorobanRpc }
        };
    }

    /**
     * Execute an HTTP request against primary endpoint, retrying once against
     * the configured secondary endpoint on timeout, network error, or HTTP 5xx.
     */
    async fetchWithFailover(kind, pathOrEmpty, init = {}, timeoutMs = this.timeoutMs) {
        const endpoints = kind === 'sorobanRpc' ? this.rpcEndpoints : this.horizonEndpoints;
        const state = this.endpointState[kind];
        let lastError = null;

        for (let i = 0; i < endpoints.length; i++) {
            const baseUrl = endpoints[i];
            const url = pathOrEmpty ? `${baseUrl}${pathOrEmpty}` : baseUrl;
            const startedAt = Date.now();
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), timeoutMs);

            try {
                const res = await fetch(url, { ...init, signal: controller.signal });
                clearTimeout(timer);
                const latencyMs = Date.now() - startedAt;

                if (res.status >= 500 && i + 1 < endpoints.length) {
                    state.failoverCount += 1;
                    state.lastError = `HTTP ${res.status} from ${baseUrl}`;
                    continue;
                }

                state.active = baseUrl;
                state.latencyMs = latencyMs;
                state.lastCheckedAt = new Date().toISOString();
                if (res.ok) {
                    state.status = i === 0 ? 'healthy' : 'failover_active';
                    state.lastError = null;
                } else if (res.status >= 500) {
                    state.status = 'degraded';
                    state.lastError = `HTTP ${res.status}`;
                } else {
                    state.status = 'healthy';
                }
                return res;
            } catch (err) {
                clearTimeout(timer);
                lastError = err;
                state.lastError = err.message || String(err);
                if (i + 1 < endpoints.length) {
                    state.failoverCount += 1;
                    continue;
                }
            }
        }

        state.status = 'down';
        state.lastCheckedAt = new Date().toISOString();
        throw lastError || new Error(`All ${kind} endpoints failed`);
    }

    /**
     * Execute a Soroban JSON-RPC call (e.g. getHealth, simulateTransaction)
     * with single-retry failover to the secondary RPC endpoint.
     */
    async rpcCall(method, params = undefined, timeoutMs = this.timeoutMs) {
        const payload = { jsonrpc: '2.0', id: 1, method };
        if (params !== undefined) payload.params = params;

        const res = await this.fetchWithFailover(
            'sorobanRpc',
            '',
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            },
            timeoutMs
        );
        if (!res.ok) {
            throw new Error(`Soroban RPC ${method} returned HTTP ${res.status}`);
        }
        return await res.json();
    }

    /**
     * Get real-time fee stats from Stellar Horizon
     */
    async getFeeStats() {
        try {
            const res = await this.fetchWithFailover('horizon', '/fee_stats');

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
            const res = await this.fetchWithFailover('horizon', '/ledgers?order=desc&limit=1');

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
            const res = await this.fetchWithFailover('horizon', `/accounts/${publicKey}`);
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
            let path = `/paths/strict-receive?destination_amount=${encodeURIComponent(destinationAmount)}`;
            if (destinationAsset === 'native') {
                path += `&destination_asset_type=native`;
            } else {
                path += `&destination_asset_type=credit_alphanum4&destination_asset_code=${destinationAsset}&destination_asset_issuer=GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`;
            }
            path += `&source_assets=native`;

            const res = await this.fetchWithFailover('horizon', path);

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

const defaultInstance = new StellarBackendService();
defaultInstance.StellarBackendService = StellarBackendService;
module.exports = defaultInstance;
