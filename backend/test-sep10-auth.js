const test = require('node:test');
const assert = require('node:assert/strict');
const { Sep10AuthService } = require('./services/sep10AuthService');

const ACCOUNT = 'G' + 'B'.repeat(55);

test('issues challenge and verifies valid signature into scoped session token', () => {
  const svc = new Sep10AuthService({ secret: 'unit-test-secret' });
  const ch = svc.createChallenge(ACCOUNT, 1000);
  assert.ok(ch.challengeXdr.length > 20);

  const res = svc.verifySignedChallenge(
    {
      account: ACCOUNT,
      challengeXdr: ch.challengeXdr,
      signature: 'valid-ed25519-sig-payload',
      verifySignature: ({ signature }) => signature === 'valid-ed25519-sig-payload',
    },
    2000
  );
  assert.equal(res.valid, true);
  assert.ok(res.token.startsWith('kpay_'));
  assert.equal(svc.validateSession(res.token, 3000).account, ACCOUNT);

  // Replay attempt is rejected
  const replay = svc.verifySignedChallenge(
    { account: ACCOUNT, challengeXdr: ch.challengeXdr, signature: 'valid-ed25519-sig-payload' },
    2500
  );
  assert.equal(replay.valid, false);
});

test('rejects expired challenge and invalid signature', () => {
  const svc = new Sep10AuthService({ challengeTtlMs: 500 });
  const ch = svc.createChallenge(ACCOUNT, 1000);
  const expired = svc.verifySignedChallenge(
    { account: ACCOUNT, challengeXdr: ch.challengeXdr, signature: 'sig-1234567890123456' },
    2000
  );
  assert.equal(expired.valid, false);
  assert.match(expired.error, /expired/i);
});
