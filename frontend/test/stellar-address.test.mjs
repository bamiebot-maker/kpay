import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ADDRESS_LENGTH,
  checkRecipientAccount,
  validateStellarAddress
} from '../src/utils/stellarAddress.js';

// The testnet USDC issuer: a real, checksum-valid ed25519 public key.
const VALID = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';

test('a checksum-valid public key passes', () => {
  const result = validateStellarAddress(VALID);
  assert.equal(result.valid, true);
  assert.equal(result.status, 'valid');
  assert.equal(result.message, '');
});

test('surrounding whitespace is ignored', () => {
  assert.equal(validateStellarAddress(`  ${VALID}\n`).valid, true);
});

test('an empty field is empty, not an error', () => {
  const result = validateStellarAddress('');
  assert.equal(result.valid, false);
  assert.equal(result.status, 'empty');
  assert.equal(result.message, '');
  assert.equal(validateStellarAddress(undefined).status, 'empty');
});

test('a single changed character fails the checksum', () => {
  const broken = `${VALID.slice(0, -1)}${VALID.endsWith('5') ? '6' : '5'}`;
  const result = validateStellarAddress(broken);
  assert.equal(result.valid, false);
  assert.equal(result.status, 'invalid');
  assert.match(result.message, /checksum/);
});

test('an address that does not start with G is rejected with its own message', () => {
  const result = validateStellarAddress('SBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5');
  assert.equal(result.status, 'invalid');
  assert.match(result.message, /starts with G/);
});

test('a short address reports its length', () => {
  const result = validateStellarAddress('GABCDE');
  assert.equal(result.valid, false);
  assert.match(result.message, new RegExp(String(ADDRESS_LENGTH)));
});

test('an unfunded account is reported without being an error', async () => {
  const check = await checkRecipientAccount(VALID, {
    fetchImpl: async () => new Response('', { status: 404 })
  });
  assert.equal(check.funded, false);
  assert.match(check.message, /Claimable Balance Escrow/);
});

test('a funded account reports funded with no message', async () => {
  const check = await checkRecipientAccount(VALID, {
    fetchImpl: async () => new Response('{}', { status: 200 })
  });
  assert.deepEqual(check, { funded: true, message: '' });
});

test('a failing Horizon is unknown rather than funded or unfunded', async () => {
  const check = await checkRecipientAccount(VALID, {
    fetchImpl: async () => new Response('', { status: 503 })
  });
  assert.equal(check.funded, null);

  const offline = await checkRecipientAccount(VALID, {
    fetchImpl: () => Promise.reject(new Error('offline'))
  });
  assert.equal(offline.funded, null);
});

test('the probe asks Horizon for the exact address', async () => {
  let asked = '';
  await checkRecipientAccount(VALID, {
    horizonUrl: 'https://horizon-testnet.stellar.org',
    fetchImpl: async (url) => {
      asked = url;
      return new Response('{}', { status: 200 });
    }
  });
  assert.equal(asked, `https://horizon-testnet.stellar.org/accounts/${VALID}`);
});
