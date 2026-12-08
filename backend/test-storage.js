const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {
    StorageService,
    LocalJsonAdapter,
    FirestoreAdapter,
    createStorageAdapter
} = require('./services/storageService');

function createMockFirestore() {
    const collections = new Map();
    return {
        collection(name) {
            if (!collections.has(name)) {
                collections.set(name, new Map());
            }
            const docs = collections.get(name);
            return {
                doc(id) {
                    return {
                        async get() {
                            const exists = docs.has(id);
                            return {
                                id,
                                exists,
                                data: () => (exists ? { ...docs.get(id) } : undefined)
                            };
                        },
                        async set(data, opts) {
                            if (opts && opts.merge && docs.has(id)) {
                                docs.set(id, { ...docs.get(id), ...data });
                            } else {
                                docs.set(id, { ...data });
                            }
                        },
                        async delete() {
                            docs.delete(id);
                        }
                    };
                },
                async get() {
                    const list = Array.from(docs.entries()).map(([id, data]) => ({
                        id,
                        data: () => ({ ...data })
                    }));
                    return {
                        forEach(cb) {
                            list.forEach(cb);
                        }
                    };
                }
            };
        }
    };
}

async function runTests() {
    let passed = 0;

    // Test 1: LocalJsonAdapter CRUD & disk persistence
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kpay-storage-'));
    const dataFile = path.join(tmpDir, 'kpay_store.json');
    try {
        const local = new StorageService({ adapter: new LocalJsonAdapter({ dataFile }) });
        assert.strictEqual(local.getAdapterName(), 'local-json');

        await local.saveIntent({
            id: 'intent-1',
            amount: '100',
            token: 'XLM',
            status: 'pending',
            createdAt: '2026-12-08T10:00:00.000Z',
            swarmAnalysis: { confidence: 90 }
        });
        await local.saveIntent({
            id: 'intent-2',
            amount: '50',
            token: 'USDC',
            status: 'pending',
            createdAt: '2026-12-08T11:00:00.000Z',
            swarmAnalysis: { confidence: 80 }
        });

        const fetched = await local.getIntent('intent-1');
        assert.strictEqual(fetched.amount, '100');

        const all = await local.getAllIntents();
        assert.strictEqual(all.length, 2);
        assert.strictEqual(all[0].id, 'intent-2');

        const updated = await local.updateIntent('intent-1', { status: 'executed' });
        assert.strictEqual(updated.status, 'executed');
        assert.strictEqual(await local.updateIntent('missing-id', { status: 'cancelled' }), null);

        const analytics = await local.getAnalytics();
        assert.strictEqual(analytics.totalIntents, 2);
        assert.strictEqual(analytics.executedIntents, 1);
        assert.strictEqual(analytics.totalVolumeXLM, 100);
        assert.strictEqual(analytics.totalVolumeUSD, 50);
        assert.strictEqual(analytics.averageConfidence, 85);

        const reloaded = new StorageService({ adapter: new LocalJsonAdapter({ dataFile }) });
        assert.strictEqual((await reloaded.getAllIntents()).length, 2);
        await reloaded.clear();
        assert.strictEqual((await reloaded.getAllIntents()).length, 0);
        passed++;
        console.log('✅ Test 1 passed: LocalJsonAdapter CRUD, analytics & disk persistence');
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }

    // Test 2: FirestoreAdapter CRUD & analytics
    const mockDb = createMockFirestore();
    const firestoreService = new StorageService({ adapter: new FirestoreAdapter(mockDb) });
    assert.strictEqual(firestoreService.getAdapterName(), 'firestore');

    await firestoreService.saveIntent({
        id: 'fs-1',
        amount: '250',
        token: 'XLM',
        status: 'pending',
        createdAt: '2026-12-08T12:00:00.000Z',
        swarmAnalysis: { confidence: 94 }
    });
    assert.strictEqual((await firestoreService.getIntent('fs-1')).amount, '250');
    assert.strictEqual(await firestoreService.getIntent('nonexistent'), null);

    const fsUpdated = await firestoreService.updateIntent('fs-1', { status: 'cancelled' });
    assert.strictEqual(fsUpdated.status, 'cancelled');
    assert.strictEqual((await firestoreService.getAnalytics()).cancelledIntents, 1);

    await firestoreService.clear();
    assert.strictEqual((await firestoreService.getAllIntents()).length, 0);
    passed++;
    console.log('✅ Test 2 passed: FirestoreAdapter CRUD, analytics & clear');

    // Test 3: Adapter selection & graceful fallback when Firestore init fails
    const tmpFallbackDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kpay-fallback-'));
    try {
        const defaultAdapter = createStorageAdapter({
            credentialsPath: '',
            dataFile: path.join(tmpFallbackDir, 'store.json')
        });
        assert.strictEqual(defaultAdapter.name, 'local-json');

        const fallbackAdapter = createStorageAdapter({
            credentialsPath: '/nonexistent/creds.json',
            dataFile: path.join(tmpFallbackDir, 'fallback.json'),
            loadFirebaseAdmin: () => {
                throw new Error('Cannot find module firebase-admin');
            }
        });
        assert.strictEqual(fallbackAdapter.name, 'local-json');

        const selectedFirestore = createStorageAdapter({ firestoreClient: mockDb });
        assert.strictEqual(selectedFirestore.name, 'firestore');
        passed++;
        console.log('✅ Test 3 passed: Adapter factory selection & graceful fallback');
    } finally {
        fs.rmSync(tmpFallbackDir, { recursive: true, force: true });
    }

    console.log(`\n✅ ALL ${passed}/3 STORAGE ADAPTER TESTS PASSED!`);
}

runTests().catch(err => {
    console.error('❌ Storage adapter test failed:', err);
    process.exit(1);
});
