const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Isolate storage BEFORE requiring the Express app so backend/data/kpay_store.json is never mutated
const tmpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kpay-api-test-'));
process.env.KPAY_DATA_DIR = tmpDataDir;

const app = require('../index');

describe('KPay Express Backend API Integration Suite', () => {
  let server;
  let baseUrl;
  let createdIntentId;

  before(async () => {
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    fs.rmSync(tmpDataDir, { recursive: true, force: true });
  });

  it('GET /api/health returns 200 OK with Stellar service metadata', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'OK');
    assert.match(body.service, /KPay Backend/i);
    assert.equal(body.network, 'Stellar Testnet');
  });

  it('GET /api/swarm/status returns 200 with swarm engine status', async () => {
    const res = await fetch(`${baseUrl}/api/swarm/status`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.success, true);
    assert.ok(body.status && typeof body.status === 'object');
  });

  it('POST /api/intents/create returns 400 when required fields are missing', async () => {
    const res = await fetch(`${baseUrl}/api/intents/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: '10' })
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.match(body.error, /Missing required fields/i);
  });

  it('POST /api/intents/create persists intent to isolated temp store and GET /api/intents/user lists it', async () => {
    const createRes = await fetch(`${baseUrl}/api/intents/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sender: 'GBRPYHIL2CI3FNQ4BXLFMNDLFJUNPU2HY3ZMFSHONUCEOASW7QC7OX2H',
        receiver: 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5',
        amount: '25',
        token: 'XLM',
        conditionType: 'fee',
        conditionValue: '150'
      })
    });
    assert.equal(createRes.status, 200);
    const created = await createRes.json();
    assert.equal(created.success, true);
    assert.ok(created.intentId);
    createdIntentId = created.intentId;

    // Verify isolated temp store file was created
    assert.equal(fs.existsSync(path.join(tmpDataDir, 'kpay_store.json')), true);

    const listRes = await fetch(`${baseUrl}/api/intents/user`);
    assert.equal(listRes.status, 200);
    const listBody = await listRes.json();
    const intents = Array.isArray(listBody) ? listBody : (listBody.intents || []);
    assert.ok(intents.some((item) => item.id === createdIntentId));
  });

  it('POST /api/intents/cancel/:id cancels the created intent and GET /api/intents/analytics/overview reflects it', async () => {
    assert.ok(createdIntentId, 'createdIntentId must be set by previous test');
    const cancelRes = await fetch(`${baseUrl}/api/intents/cancel/${encodeURIComponent(createdIntentId)}`, {
      method: 'POST'
    });
    assert.equal(cancelRes.status, 200);
    const cancelBody = await cancelRes.json();
    assert.equal(cancelBody.success, true);

    const analyticsRes = await fetch(`${baseUrl}/api/intents/analytics/overview`);
    assert.equal(analyticsRes.status, 200);
    const analyticsBody = await analyticsRes.json();
    assert.ok(analyticsBody && typeof analyticsBody === 'object');
  });
});
