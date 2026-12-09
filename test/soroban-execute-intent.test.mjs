import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExecuteIntentInvocation,
  buildStellarExpertTxUrl,
} from '../frontend/src/services/sorobanExecuteHelper.js';

const EXECUTOR = 'G' + 'C'.repeat(55);

test('builds execute_intent invocation for contract-backed intent', () => {
  const inv = buildExecuteIntentInvocation({ sorobanIntentId: 7, executorAddress: EXECUTOR });
  assert.equal(inv.method, 'execute_intent');
  assert.equal(inv.args.intentId, 7n);
  assert.equal(inv.args.executor, EXECUTOR);
});

test('rejects invalid intentId or executor address', () => {
  assert.throws(() => buildExecuteIntentInvocation({ sorobanIntentId: 0, executorAddress: EXECUTOR }));
  assert.throws(() => buildExecuteIntentInvocation({ sorobanIntentId: 1, executorAddress: 'INVALID' }));
});

test('builds Stellar.Expert testnet transaction link', () => {
  assert.equal(
    buildStellarExpertTxUrl('abc123', 'testnet'),
    'https://stellar.expert/explorer/testnet/tx/abc123'
  );
});
