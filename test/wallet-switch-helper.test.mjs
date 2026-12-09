import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWalletSwitchState } from '../frontend/src/services/walletSwitchHelper.js';

test('clears previous intents when switching to a different Stellar address', () => {
  const prev = { user: { address: 'G_OLD', walletType: 'Freighter' } };
  const res = buildWalletSwitchState(prev, {
    address: 'G_NEW',
    walletType: 'Albedo',
    balance: '500.0000 XLM',
  });
  assert.equal(res.shouldClearIntents, true);
  assert.equal(res.nextUser.address, 'G_NEW');
  assert.equal(res.nextUser.walletType, 'Albedo');
});

test('does not clear intents when reconnecting the same address', () => {
  const prev = { user: { address: 'G_SAME', walletType: 'Freighter' } };
  const res = buildWalletSwitchState(prev, {
    address: 'G_SAME',
    walletType: 'Freighter',
  });
  assert.equal(res.shouldClearIntents, false);
});
