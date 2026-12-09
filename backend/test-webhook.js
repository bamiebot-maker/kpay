const test = require('node:test');
const assert = require('node:assert/strict');
const { WebhookService, formatWebhookPayload } = require('./services/webhookService');

test('formatWebhookPayload includes all required Stellar intent fields', () => {
  const payload = formatWebhookPayload('executed', {
    id: 'intent-42',
    txHash: 'abc123def456',
    stellarAddress: 'GABC1234567890',
    amount: '150.5',
    asset: 'USDC',
    ledgerTimestamp: '2026-12-09T19:00:00.000Z',
  });
  assert.equal(payload.event, 'intent.executed');
  assert.equal(payload.intentId, 'intent-42');
  assert.equal(payload.txHash, 'abc123def456');
  assert.equal(payload.stellarAddress, 'GABC1234567890');
  assert.equal(payload.amount, '150.5');
  assert.equal(payload.asset, 'USDC');
  assert.equal(payload.ledgerTimestamp, '2026-12-09T19:00:00.000Z');
});

test('retries up to 3 attempts with exponential backoff and succeeds on attempt 3', async () => {
  let calls = 0;
  const delays = [];
  const svc = new WebhookService({
    maxRetries: 3,
    baseDelayMs: 100,
    sleepImpl: async (ms) => { delays.push(ms); },
    fetchImpl: async () => {
      calls += 1;
      if (calls < 3) return { ok: false, status: 503 };
      return { ok: true, status: 200 };
    },
  });

  const res = await svc.notifyIntentStatus('executed', {
    id: 'intent-99',
    txHash: 'tx-99',
    stellarAddress: 'GXYZ',
    amount: '25',
    asset: 'XLM',
    webhookUrl: 'https://hooks.example.com/kpay',
  });

  assert.equal(res.delivered, true);
  assert.equal(res.attempts, 3);
  assert.deepEqual(delays, [100, 200]);
});

test('skips cleanly when no webhook URL is configured', async () => {
  const svc = new WebhookService({ defaultWebhookUrl: '' });
  const res = await svc.notifyIntentStatus('cancelled', { id: 'intent-1' });
  assert.equal(res.skipped, true);
});
