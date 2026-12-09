import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyAlbedoError, withAlbedoTimeout } from '../frontend/src/services/albedoHelper.js';

test('classifies popup-blocked error cleanly', () => {
  const res = classifyAlbedoError(new Error('Popup window blocked by browser'));
  assert.equal(res.code, 'POPUP_BLOCKED');
  assert.equal(res.isPopupBlocked, true);
  assert.match(res.message, /allow popups/i);
});

test('classifies timeout error cleanly', () => {
  const res = classifyAlbedoError(new Error('Albedo authorization timed out'));
  assert.equal(res.code, 'ALBEDO_TIMEOUT');
  assert.equal(res.isPopupBlocked, true);
});

test('classifies user-cancelled window cleanly without popup flag', () => {
  const res = classifyAlbedoError(new Error('User closed window'));
  assert.equal(res.code, 'USER_CANCELLED');
  assert.equal(res.isPopupBlocked, false);
});

test('withAlbedoTimeout rejects when Albedo window hangs', async () => {
  const never = new Promise(() => {});
  await assert.rejects(() => withAlbedoTimeout(never, 20), /timed out/i);
});
