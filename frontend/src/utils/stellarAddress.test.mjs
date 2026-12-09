import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateStellarPublicKey,
  checkHorizonAccountStatus,
  crc16xmodem
} from './stellarAddress.js';

// Known valid Stellar Ed25519 Testnet/Root public key
const VALID_G_KEY = 'GBRPYHIL2CI3FNQ4BXLFMNDLFJUNPU2HY3ZMFSHONUCEOASW7QC7OX2H';

test('validateStellarPublicKey accepts a valid G... StrKey public key', () => {
  const res = validateStellarPublicKey(VALID_G_KEY);
  assert.equal(res.valid, true);
  assert.equal(res.status, 'valid');
  assert.equal(res.error, null);
});

test('validateStellarPublicKey returns empty state for blank input', () => {
  const res = validateStellarPublicKey('   ');
  assert.equal(res.valid, false);
  assert.equal(res.status, 'empty');
  assert.equal(res.error, null);
});

test('validateStellarPublicKey rejects wrong prefix, wrong length, and invalid Base32 chars', () => {
  const wrongPrefix = validateStellarPublicKey('S' + VALID_G_KEY.slice(1));
  assert.equal(wrongPrefix.valid, false);
  assert.match(wrongPrefix.error, /start with "G"/);

  const shortKey = validateStellarPublicKey('GBRPYHIL2CI3');
  assert.equal(shortKey.valid, false);
  assert.match(shortKey.error, /56 characters/);

  const badChars = validateStellarPublicKey('G' + '0'.repeat(55));
  assert.equal(badChars.valid, false);
  assert.match(badChars.error, /Base32/);
});

test('validateStellarPublicKey detects single-character checksum typos', () => {
  // Flip last character from H to A
  const typoKey = VALID_G_KEY.slice(0, -1) + 'A';
  const res = validateStellarPublicKey(typoKey);
  assert.equal(res.valid, false);
  assert.equal(res.status, 'invalid');
  assert.match(res.error, /checksum/i);
});

test('crc16xmodem matches standard vector for "123456789"', () => {
  const bytes = new TextEncoder().encode('123456789');
  assert.equal(crc16xmodem(bytes), 0x31c3);
});

test('checkHorizonAccountStatus detects funded vs unfunded (404 Claimable Balance note)', async () => {
  const funded = await checkHorizonAccountStatus(VALID_G_KEY, {
    fetchImpl: async () => ({ status: 200 })
  });
  assert.equal(funded.funded, true);
  assert.equal(funded.status, 'funded');

  const unfunded = await checkHorizonAccountStatus(VALID_G_KEY, {
    fetchImpl: async () => ({ status: 404 })
  });
  assert.equal(unfunded.funded, false);
  assert.equal(unfunded.status, 'unfunded');
  assert.match(unfunded.note, /Claimable Balance Escrow/i);
});
