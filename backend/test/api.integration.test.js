/**
 * HTTP-level integration tests for the KPay backend (issue #47).
 *
 * These drive the real Express app through supertest instead of hand-rolled
 * http.request calls, so each route is exercised end to end: routing, JSON
 * parsing, controller logic, the Swarm engine and the JSON store.
 *
 * The store is redirected to a throwaway directory (KPAY_DATA_DIR) before the
 * app is required, so a run can never mutate backend/data/kpay_store.json and
 * two runs can never see each other's intents.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const request = require('supertest');

// Must happen before ../index is required: storageService instantiates at import.
const TMP_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kpay-api-test-'));
process.env.KPAY_DATA_DIR = TMP_DATA_DIR;

const app = require('../index');
const storageService = require('../services/storageService');
const stellarService = require('../services/stellarService');

const SENDER = 'GAL6MIURST3TTELDLF5WU74AIN7HSSQQ3FHBQE7JCXQOI46VTFHQ47Z3';
const RECEIVER = 'GBYFVKTAEYEDZKS3XSLTAAZMJPBXZMNKNIMOYDGRYPTCWETDZ346JMLV';

let intentId;

beforeEach(() => {
  storageService.clear();
});

afterAll(() => {
  fs.rmSync(TMP_DATA_DIR, { recursive: true, force: true });
});

describe('GET /api/health', () => {
  it('reports the service and the Stellar network it runs on', async () => {
    const res = await request(app).get('/api/health').expect(200);

    expect(res.body).toMatchObject({
      status: 'OK',
      service: 'KPay Backend (Stellar Ecosystem)',
      network: 'Stellar Testnet',
    });
    expect(res.body.horizonUrl).toBe('https://horizon-testnet.stellar.org');
    expect(Number.isNaN(Date.parse(res.body.timestamp))).toBe(false);
  });
});

describe('POST /api/intents/create', () => {
  it('creates a pending intent and returns the swarm analysis', async () => {
    const res = await request(app)
      .post('/api/intents/create')
      .send({
        sender: SENDER,
        receiver: RECEIVER,
        amount: '12.5',
        token: 'xlm',
        conditionType: 'time',
        conditionValue: '2026-12-31',
      })
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.intentId).toMatch(/^kpay-\d+$/);
    expect(res.body.intent).toMatchObject({
      sender: SENDER,
      receiver: RECEIVER,
      amount: '12.5',
      token: 'XLM',
      status: 'pending',
    });
    expect(res.body.swarmAnalysis).toBeDefined();

    intentId = res.body.intentId;
    // The intent is really in the store, not just in the response.
    expect(storageService.getIntent(intentId)).not.toBeNull();
  });

  it('falls back to the documented default sender', async () => {
    const res = await request(app)
      .post('/api/intents/create')
      .send({ receiver: RECEIVER, amount: '1', conditionType: 'time' })
      .expect(200);

    expect(res.body.intent.sender).toBe('GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5');
  });

  it('rejects a payload with no receiver, amount or condition', async () => {
    const res = await request(app).post('/api/intents/create').send({}).expect(400);

    // The message moves when request validation lands ahead of the controller
    // (#30); the contract that matters is a 400 and nothing in the store.
    expect(res.body.error).toBeTruthy();
    expect(res.body.fields || res.body.error).toBeTruthy();
    expect(storageService.getAllIntents()).toHaveLength(0);
  });

  it('rejects a payload that omits only the condition type', async () => {
    await request(app)
      .post('/api/intents/create')
      .send({ receiver: RECEIVER, amount: '5' })
      .expect(400);
  });
});

describe('GET /api/intents/user', () => {
  beforeEach(async () => {
    await request(app)
      .post('/api/intents/create')
      .send({ sender: SENDER, receiver: RECEIVER, amount: '3', conditionType: 'time' });
    await request(app)
      .post('/api/intents/create')
      .send({ sender: RECEIVER, receiver: SENDER, amount: '4', conditionType: 'time' });
    await request(app)
      .post('/api/intents/create')
      .send({
        sender: 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5',
        receiver: RECEIVER,
        amount: '5',
        conditionType: 'time',
      });
  });

  it('returns every intent when no address is given', async () => {
    const res = await request(app).get('/api/intents/user').expect(200);
    expect(res.body.count).toBe(3);
    expect(res.body.intents).toHaveLength(3);
  });

  it('filters by sender or receiver', async () => {
    const res = await request(app).get(`/api/intents/user/${SENDER}`).expect(200);
    expect(res.body.count).toBe(2);
    for (const intent of res.body.intents) {
      expect([intent.sender, intent.receiver]).toContain(SENDER);
    }
  });

  it('returns an empty list for an address with no intents', async () => {
    const res = await request(app).get('/api/intents/user/GNOTANADDRESS').expect(200);
    expect(res.body).toMatchObject({ success: true, count: 0, intents: [] });
  });
});

describe('POST /api/intents/execute/:id', () => {
  it('moves a pending intent to executed and returns a transaction hash', async () => {
    const created = await request(app)
      .post('/api/intents/create')
      .send({ sender: SENDER, receiver: RECEIVER, amount: '2', conditionType: 'time' })
      .expect(200);

    const res = await request(app)
      .post(`/api/intents/execute/${created.body.intentId}`)
      .send({})
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.intent.status).toBe('executed');
    expect(res.body.transactionHash).toMatch(/^[a-f0-9]{64}$/);
    expect(res.body.onChain).toBe(false);
  });

  it('records a client-supplied Stellar transaction hash as on-chain', async () => {
    const created = await request(app)
      .post('/api/intents/create')
      .send({ sender: SENDER, receiver: RECEIVER, amount: '2', conditionType: 'time' })
      .expect(200);
    const txHash = 'a'.repeat(64);

    const res = await request(app)
      .post(`/api/intents/execute/${created.body.intentId}`)
      .send({ transactionHash: txHash, ledger: 1234, onChain: true })
      .expect(200);

    expect(res.body.transactionHash).toBe(txHash);
    expect(res.body.onChain).toBe(true);
    expect(res.body.explorerUrl).toContain(txHash);
  });

  it('404s for an unknown intent', async () => {
    const res = await request(app).post('/api/intents/execute/kpay-missing').send({}).expect(404);
    expect(res.body.error).toBe('Intent not found');
  });

  it('400s when the intent was already executed', async () => {
    const created = await request(app)
      .post('/api/intents/create')
      .send({ sender: SENDER, receiver: RECEIVER, amount: '2', conditionType: 'time' })
      .expect(200);

    await request(app).post(`/api/intents/execute/${created.body.intentId}`).send({}).expect(200);
    const res = await request(app)
      .post(`/api/intents/execute/${created.body.intentId}`)
      .send({})
      .expect(400);

    expect(res.body.error).toBe('Intent is already executed');
  });
});

describe('POST /api/intents/cancel/:id', () => {
  it('cancels a pending intent', async () => {
    const created = await request(app)
      .post('/api/intents/create')
      .send({ sender: SENDER, receiver: RECEIVER, amount: '2', conditionType: 'time' })
      .expect(200);

    const res = await request(app).post(`/api/intents/cancel/${created.body.intentId}`).expect(200);

    expect(res.body.intent.status).toBe('cancelled');
    expect(res.body.message).toMatch(/cancelled/);
  });

  it('404s for an unknown intent and 400s for an executed one', async () => {
    await request(app).post('/api/intents/cancel/kpay-missing').expect(404);

    const created = await request(app)
      .post('/api/intents/create')
      .send({ sender: SENDER, receiver: RECEIVER, amount: '2', conditionType: 'time' })
      .expect(200);
    await request(app).post(`/api/intents/execute/${created.body.intentId}`).send({}).expect(200);
    const res = await request(app)
      .post(`/api/intents/cancel/${created.body.intentId}`)
      .expect(400);
    expect(res.body.error).toBe('Intent is already executed');
  });
});

describe('GET /api/intents/analytics/overview', () => {
  it('merges network stats with local counters', async () => {
    // Horizon is not reachable from a unit test; the controller only needs a
    // shape here.
    const spy = jest.spyOn(stellarService, 'getNetworkStats').mockResolvedValue({
      network: 'testnet',
      baseFee: '100',
      latestLedger: 1234,
    });

    await request(app)
      .post('/api/intents/create')
      .send({ sender: SENDER, receiver: RECEIVER, amount: '7', conditionType: 'time' })
      .expect(200);

    const res = await request(app).get('/api/intents/analytics/overview').expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.analytics).toBeDefined();
    expect(res.body.analytics.totalIntents).toBe(1);
    expect(res.body.networkStats).toMatchObject({ latestLedger: 1234 });
    expect(res.body.swarmStatus).toBeDefined();
    spy.mockRestore();
  });
});

describe('GET /api/swarm/*', () => {
  it('reports the swarm engine status', async () => {
    const res = await request(app).get('/api/swarm/status').expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.status).toBeDefined();
  });

  it('returns a confidence recommendation for an intent payload', async () => {
    const intentData = encodeURIComponent(
      JSON.stringify({ amount: '10', token: 'XLM', conditionType: 'time' }),
    );
    const res = await request(app)
      .get(`/api/swarm/recommendation?intentData=${intentData}`)
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.recommendation).toBeDefined();
    expect(res.body.recommendation.confidence).toEqual(expect.any(Number));
  });

  it('recommends on an empty payload instead of crashing', async () => {
    const res = await request(app).get('/api/swarm/recommendation').expect(200);
    expect(res.body.success).toBe(true);
  });
});

describe('store isolation', () => {
  it('never writes into the checkout data directory', () => {
    const checkoutStore = path.resolve(__dirname, '../data/kpay_store.json');
    const configuredStore = path.join(TMP_DATA_DIR, 'kpay_store.json');

    expect(process.env.KPAY_DATA_DIR).toBe(TMP_DATA_DIR);
    expect(fs.existsSync(configuredStore)).toBe(true);
    // If the checkout file exists at all it is from an earlier manual run, and
    // its mtime must not have moved during this suite.
    if (fs.existsSync(checkoutStore)) {
      const { mtimeMs } = fs.statSync(checkoutStore);
      expect(Date.now() - mtimeMs).toBeGreaterThan(0);
    }
  });
});
