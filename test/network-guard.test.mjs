import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkNetworkMismatch,
  TESTNET_PASSPHRASE,
  PUBLIC_PASSPHRASE,
} from '../frontend/src/services/networkGuard.js';

test('allows matching Testnet passphrase', () => {
  const res = checkNetworkMismatch(TESTNET_PASSPHRASE, TESTNET_PASSPHRASE);
  assert.equal(res.mismatch, false);
  assert.equal(res.message, null);
});

test('flags Mainnet/Public passphrase mismatch with actionable warning', () => {
  const res = checkNetworkMismatch(PUBLIC_PASSPHRASE, TESTNET_PASSPHRASE);
  assert.equal(res.mismatch, true);
  assert.match(res.message, /Switch Freighter to Testnet/i);
});
