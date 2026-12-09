import test from 'node:test';
import assert from 'node:assert/strict';
import { extractSignedXdr, normalizeXBullError, XBULL_INSTALL_URL } from '../frontend/src/services/xbullHelper.js';

test('extractSignedXdr handles string and object XDR response shapes', () => {
  assert.equal(extractSignedXdr('AAAA_SIGNED'), 'AAAA_SIGNED');
  assert.equal(extractSignedXdr({ signedXdr: 'BBBB_SIGNED' }), 'BBBB_SIGNED');
  assert.equal(extractSignedXdr({ xdr: 'CCCC_SIGNED' }), 'CCCC_SIGNED');
  assert.equal(extractSignedXdr({}), null);
  assert.equal(extractSignedXdr('   '), null);
});

test('normalizeXBullError normalizes rejections and missing extension errors', () => {
  assert.match(normalizeXBullError(new Error('User rejected request')), /rejected or cancelled/i);
  assert.match(normalizeXBullError('not detected'), /Albedo/i);
  assert.ok(XBULL_INSTALL_URL.startsWith('https://'));
});
