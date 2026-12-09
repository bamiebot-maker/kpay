import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isRabetAvailable,
  connectRabetWallet,
  signWithRabetWallet,
} from '../frontend/src/services/rabetAdapter.js';

const VALID_PK = 'G' + 'A'.repeat(55);

test('detects window.rabet presence accurately', () => {
  assert.equal(isRabetAvailable({}), false);
  assert.equal(isRabetAvailable({ rabet: { connect: async () => ({}) } }), true);
});

test('connectRabetWallet returns valid Stellar public key', async () => {
  const win = { rabet: { connect: async () => ({ publicKey: VALID_PK }) } };
  const res = await connectRabetWallet(win);
  assert.equal(res.success, true);
  assert.equal(res.publicKey, VALID_PK);
});

test('connectRabetWallet handles user-cancelled popup cleanly', async () => {
  const win = { rabet: { connect: async () => { throw { error: 'user-rejected' }; } } };
  const res = await connectRabetWallet(win);
  assert.equal(res.success, false);
  assert.match(res.error, /cancelled/i);
});

test('signWithRabetWallet signs XDR on testnet', async () => {
  let passedNetwork = null;
  const win = {
    rabet: {
      connect: async () => ({ publicKey: VALID_PK }),
      sign: async (xdr, net) => {
        passedNetwork = net;
        return { xdr: `signed:${xdr}` };
      },
    },
  };
  const signed = await signWithRabetWallet('RAW_XDR', 'TESTNET', win);
  assert.equal(signed, 'signed:RAW_XDR');
  assert.equal(passedNetwork, 'testnet');
});
