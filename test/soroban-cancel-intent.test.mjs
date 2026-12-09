import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCancelIntentInvocation,
  buildCancelledIntentRecord,
} from '../frontend/src/services/sorobanCancelHelper.js';

const SENDER = 'G' + 'E'.repeat(55);

test('builds cancel_intent invocation for escrowed Soroban intent', () => {
  const inv = buildCancelIntentInvocation({ sorobanIntentId: 12, senderAddress: SENDER });
  assert.equal(inv.method, 'cancel_intent');
  assert.equal(inv.args.intentId, 12n);
  assert.equal(inv.args.sender, SENDER);
});

test('builds Firestore cancellation record with txHash and refunded flag', () => {
  const rec = buildCancelledIntentRecord('tx-cancel-999', '2026-12-09T19:40:00.000Z');
  assert.equal(rec.status, 'cancelled');
  assert.equal(rec.cancelTxHash, 'tx-cancel-999');
  assert.equal(rec.refunded, true);
});
