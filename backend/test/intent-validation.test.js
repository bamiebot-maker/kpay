/**
 * Tests for the /api/intents request validation added in issue #30.
 *
 * Two layers:
 *  - the pure validators in services/intentValidation, asserted field by field;
 *  - one HTTP pass through the real router, so the structured 400 body and the
 *    "valid payload still reaches the controller" path are both covered without
 *    depending on any other test file.
 */

const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const TMP_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kpay-validation-test-'));
process.env.KPAY_DATA_DIR = TMP_DATA_DIR;

const { validateCreateIntent, validateExecuteIntent } = require('../services/intentValidation');
const app = require('../index');

const SENDER = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
const RECEIVER = 'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34KPA2Y6';

const validCreate = () => ({
  sender: SENDER,
  receiver: RECEIVER,
  amount: '150.00',
  token: 'XLM',
  conditionType: 'fee',
  conditionValue: '120',
});

afterAll(() => {
  fs.rmSync(TMP_DATA_DIR, { recursive: true, force: true });
});

describe('validateCreateIntent', () => {
  it('accepts the documented happy-path payload', () => {
    expect(validateCreateIntent(validCreate())).toEqual({ ok: true });
  });

  it('accepts every supported condition type', () => {
    for (const conditionType of ['time', 'fee', 'manual']) {
      const body = { receiver: RECEIVER, amount: '1', conditionType };
      expect(validateCreateIntent(body).ok).toBe(true);
    }
  });

  it('requires a receiver', () => {
    const result = validateCreateIntent({ amount: '1', conditionType: 'time' });
    expect(result.ok).toBe(false);
    expect(result.fields.receiver).toMatch(/required/);
  });

  it('rejects a receiver that is not a G address', () => {
    for (const receiver of ['not-an-address', 'S' + RECEIVER.slice(1), RECEIVER.slice(0, -1)]) {
      const result = validateCreateIntent({ ...validCreate(), receiver });
      expect(result.ok).toBe(false);
      expect(result.fields.receiver).toMatch(/Stellar G\.\.\. address/);
    }
  });

  it('accepts a well-formed G address whose checksum was never computed', () => {
    // Same shape as the fixtures already used by test-stellar.js and the demo
    // data: the issue scopes validation to the strkey shape, not the CRC16.
    const shaped = 'G' + 'A'.repeat(55);
    expect(validateCreateIntent({ ...validCreate(), receiver: shaped }).ok).toBe(true);
  });

  it('rejects a non-string sender instead of letting it reach storage', () => {
    const result = validateCreateIntent({ ...validCreate(), sender: 42 });
    expect(result.ok).toBe(false);
    expect(result.fields.sender).toMatch(/must be a string/);
  });

  it('rejects amounts that are zero, negative, non-numeric or too precise', () => {
    for (const amount of ['0', '0.00', '-1', 'abc', '', '1.12345678', '1e3']) {
      const result = validateCreateIntent({ ...validCreate(), amount });
      expect(result.ok).toBe(false);
      expect(result.fields.amount).toBeDefined();
    }
  });

  it('rejects an amount above the Stellar supply cap', () => {
    const result = validateCreateIntent({ ...validCreate(), amount: '500000001' });
    expect(result.ok).toBe(false);
    expect(result.fields.amount).toMatch(/must not exceed/);
  });

  it('accepts a numeric amount as well as a string', () => {
    expect(validateCreateIntent({ ...validCreate(), amount: 5 }).ok).toBe(true);
  });

  it('rejects an unsupported condition type', () => {
    for (const conditionType of ['cron', 'TIME', '', null]) {
      const result = validateCreateIntent({ ...validCreate(), conditionType });
      expect(result.ok).toBe(false);
      expect(result.fields.conditionType).toBeDefined();
    }
  });

  it('requires an integer stroop ceiling for a fee condition', () => {
    const result = validateCreateIntent({ ...validCreate(), conditionValue: '1.5' });
    expect(result.ok).toBe(false);
    expect(result.fields.conditionValue).toMatch(/stroops/);
  });

  it('keeps a free-form conditionValue for time and manual conditions', () => {
    expect(
      validateCreateIntent({ ...validCreate(), conditionType: 'time', conditionValue: '2026-12-31T00:00:00Z' }).ok,
    ).toBe(true);
  });

  it('rejects malformed token symbols and boolean fields', () => {
    expect(validateCreateIntent({ ...validCreate(), token: 'XLM!<script>' }).ok).toBe(false);
    expect(validateCreateIntent({ ...validCreate(), token: 'X'.repeat(13) }).ok).toBe(false);
    expect(validateCreateIntent({ ...validCreate(), isClaimableBalance: 'yes' }).ok).toBe(false);
    expect(validateCreateIntent({ ...validCreate(), reclaimDays: 'soon' }).ok).toBe(false);
  });

  it('treats a missing or non-object body as invalid, never as a crash', () => {
    expect(validateCreateIntent(undefined).ok).toBe(false);
    expect(validateCreateIntent(null).ok).toBe(false);
    expect(validateCreateIntent('{}').fields.receiver).toBeDefined();
  });
});

describe('validateExecuteIntent', () => {
  it('accepts an empty body', () => {
    expect(validateExecuteIntent({})).toEqual({ ok: true });
  });

  it('accepts a well-formed on-chain confirmation', () => {
    expect(
      validateExecuteIntent({ transactionHash: 'a'.repeat(64), ledger: 1234, onChain: true }).ok,
    ).toBe(true);
  });

  it('rejects a malformed transaction hash, ledger or flag', () => {
    expect(validateExecuteIntent({ transactionHash: 'deadbeef' }).fields.transactionHash).toBeDefined();
    expect(validateExecuteIntent({ transactionHash: 'z'.repeat(64) }).fields.transactionHash).toBeDefined();
    expect(validateExecuteIntent({ ledger: -5 }).fields.ledger).toBeDefined();
    expect(validateExecuteIntent({ ledger: 1.5 }).fields.ledger).toBeDefined();
    expect(validateExecuteIntent({ onChain: 'true' }).fields.onChain).toBeDefined();
  });
});

describe('POST /api/intents/create through the router', () => {
  let server;
  let baseUrl;

  beforeAll(async () => {
    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  function post(pathname, body) {
    return new Promise((resolve, reject) => {
      const payload = JSON.stringify(body);
      const req = http.request(
        `${baseUrl}${pathname}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) },
        },
        (res) => {
          let raw = '';
          res.on('data', (chunk) => (raw += chunk));
          res.on('end', () => resolve({ status: res.statusCode, body: raw ? JSON.parse(raw) : {} }));
        },
      );
      req.on('error', reject);
      req.write(payload);
      req.end();
    });
  }

  it('returns 400 with field details before the controller runs', async () => {
    const res = await post('/api/intents/create', {
      receiver: 'not-an-address',
      amount: '0',
      conditionType: 'cron',
    });

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ success: false, error: 'Validation failed' });
    expect(Object.keys(res.body.fields).sort()).toEqual(['amount', 'conditionType', 'receiver']);
  });

  it('still creates a valid intent', async () => {
    const res = await post('/api/intents/create', validCreate());

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.intent.receiver).toBe(RECEIVER);
  });

  it('returns 400 for a malformed execute confirmation', async () => {
    const res = await post('/api/intents/execute/kpay-anything', { transactionHash: 'nope' });
    expect(res.status).toBe(400);
    expect(res.body.fields.transactionHash).toBeDefined();
  });
});
