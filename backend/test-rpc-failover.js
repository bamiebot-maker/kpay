const assert = require('assert');
const http = require('http');
const stellarService = require('./services/stellarService');
const { StellarBackendService } = stellarService;
const app = require('./index');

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
    await test('Horizon failover retries once on HTTP 503 and switches to secondary endpoint', async () => {
        const svc = new StellarBackendService({
            horizonUrl: 'https://primary-horizon.test',
            horizonFallbackUrl: 'https://fallback-horizon.test',
            timeoutMs: 1000
        });
        const origFetch = global.fetch;
        const calls = [];
        global.fetch = async (url) => {
            calls.push(url);
            if (url.startsWith('https://primary-horizon.test')) {
                return { ok: false, status: 503, json: async () => ({}) };
            }
            return {
                ok: true,
                status: 200,
                json: async () => ({
                    last_ledger_base_fee: '150',
                    min_accepted_fee: '100',
                    mode_accepted_fee: '150',
                    p90_accepted_fee: '200',
                    ledger_capacity_usage: '0.25'
                })
            };
        };
        try {
            const fee = await svc.getFeeStats();
            assert.strictEqual(fee.currentBaseFeeStroops, 150);
            assert.deepStrictEqual(calls, [
                'https://primary-horizon.test/fee_stats',
                'https://fallback-horizon.test/fee_stats'
            ]);
            const health = svc.getEndpointHealth();
            assert.strictEqual(health.horizon.active, 'https://fallback-horizon.test');
            assert.strictEqual(health.horizon.status, 'failover_active');
            assert.strictEqual(health.horizon.failoverCount, 1);
            assert.strictEqual(typeof health.horizon.latencyMs, 'number');
        } finally {
            global.fetch = origFetch;
        }
    });

    await test('Soroban RPC failover retries once on network error and succeeds on secondary', async () => {
        const svc = new StellarBackendService({
            sorobanRpcUrl: 'https://primary-rpc.test',
            sorobanRpcFallbackUrl: 'https://fallback-rpc.test',
            timeoutMs: 1000
        });
        const origFetch = global.fetch;
        const calls = [];
        global.fetch = async (url) => {
            calls.push(url);
            if (url === 'https://primary-rpc.test') {
                throw new Error('ETIMEDOUT');
            }
            return {
                ok: true,
                status: 200,
                json: async () => ({ jsonrpc: '2.0', id: 1, result: { status: 'healthy' } })
            };
        };
        try {
            const res = await svc.rpcCall('getHealth');
            assert.strictEqual(res.result.status, 'healthy');
            assert.deepStrictEqual(calls, ['https://primary-rpc.test', 'https://fallback-rpc.test']);
            const health = svc.getEndpointHealth();
            assert.strictEqual(health.sorobanRpc.active, 'https://fallback-rpc.test');
            assert.strictEqual(health.sorobanRpc.status, 'failover_active');
            assert.strictEqual(health.sorobanRpc.failoverCount, 1);
        } finally {
            global.fetch = origFetch;
        }
    });

    await test('Marks endpoint down when both primary and fallback fail', async () => {
        const svc = new StellarBackendService({
            sorobanRpcUrl: 'https://primary-rpc.test',
            sorobanRpcFallbackUrl: 'https://fallback-rpc.test',
            timeoutMs: 1000
        });
        const origFetch = global.fetch;
        global.fetch = async () => { throw new Error('ECONNREFUSED'); };
        try {
            await assert.rejects(() => svc.rpcCall('getHealth'), /ECONNREFUSED/);
            const health = svc.getEndpointHealth();
            assert.strictEqual(health.sorobanRpc.status, 'down');
            assert.strictEqual(health.sorobanRpc.failoverCount, 1);
        } finally {
            global.fetch = origFetch;
        }
    });

    await test('/api/health exposes endpoints status and rpcLatencyMs', async () => {
        await new Promise((resolve, reject) => {
            const server = app.listen(0, () => {
                const { port } = server.address();
                http.get(`http://127.0.0.1:${port}/api/health`, (res) => {
                    let body = '';
                    res.on('data', (c) => body += c);
                    res.on('end', () => {
                        server.close();
                        try {
                            const json = JSON.parse(body);
                            assert.strictEqual(res.statusCode, 200);
                            assert.strictEqual(json.status, 'OK');
                            assert(json.endpoints && json.endpoints.horizon && json.endpoints.sorobanRpc);
                            assert('rpcLatencyMs' in json);
                            assert.strictEqual(typeof json.sorobanRpcUrl, 'string');
                            resolve();
                        } catch (e) {
                            reject(e);
                        }
                    });
                }).on('error', (e) => {
                    server.close();
                    reject(e);
                });
            });
        });
    });

    console.log(`\nrpc-failover: ${passed}/${passed + failed} passed`);
    if (failed > 0) process.exit(1);
}

run();
