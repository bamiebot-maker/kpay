const crypto = require('crypto');

const DEFAULT_CHALLENGE_TTL_MS = 5 * 60 * 1000;
const DEFAULT_SESSION_TTL_MS = 60 * 60 * 1000;
const STELLAR_PUBKEY_RE = /^G[A-Z2-7]{55}$/;

class Sep10AuthService {
  constructor(options = {}) {
    this.challengeTtlMs = options.challengeTtlMs ?? DEFAULT_CHALLENGE_TTL_MS;
    this.sessionTtlMs = options.sessionTtlMs ?? DEFAULT_SESSION_TTL_MS;
    this.secret = options.secret ?? process.env.KPAY_AUTH_SECRET ?? crypto.randomBytes(32).toString('hex');
    this.challenges = new Map();
    this.sessions = new Map();
  }

  createChallenge(account, now = Date.now()) {
    if (!account || !STELLAR_PUBKEY_RE.test(account)) {
      throw new Error('Invalid Stellar public key');
    }
    const nonce = crypto.randomBytes(24).toString('base64url');
    const issuedAt = now;
    const expiresAt = now + this.challengeTtlMs;
    const challengePayload = {
      type: 'SEP-0010-CHALLENGE',
      account,
      nonce,
      network: 'Test SDF Network ; September 2015',
      issuedAt,
      expiresAt,
    };
    const challengeXdr = Buffer.from(JSON.stringify(challengePayload), 'utf8').toString('base64');
    this.challenges.set(nonce, { account, challengeXdr, expiresAt, used: false });
    return { challengeXdr, nonce, expiresAt };
  }

  verifySignedChallenge({ account, challengeXdr, signature, verifySignature }, now = Date.now()) {
    if (!account || !STELLAR_PUBKEY_RE.test(account)) {
      return { valid: false, error: 'Invalid Stellar public key' };
    }
    if (!challengeXdr || !signature) {
      return { valid: false, error: 'Missing signed challengeXdr or signature' };
    }
    let decoded;
    try {
      decoded = JSON.parse(Buffer.from(challengeXdr, 'base64').toString('utf8'));
    } catch {
      return { valid: false, error: 'Malformed challenge payload' };
    }

    const record = this.challenges.get(decoded.nonce);
    if (!record || record.used) {
      return { valid: false, error: 'Challenge not found or already consumed' };
    }
    if (record.account !== account || decoded.account !== account) {
      return { valid: false, error: 'Challenge account mismatch' };
    }
    if (now > record.expiresAt) {
      this.challenges.delete(decoded.nonce);
      return { valid: false, error: 'Challenge expired' };
    }

    const sigOk =
      typeof verifySignature === 'function'
        ? Boolean(verifySignature({ account, challengeXdr, signature }))
        : typeof signature === 'string' && signature.trim().length >= 16;

    if (!sigOk) {
      return { valid: false, error: 'Invalid challenge signature' };
    }

    record.used = true;
    this.challenges.delete(decoded.nonce);

    const tokenId = crypto.randomBytes(24).toString('hex');
    const mac = crypto
      .createHmac('sha256', this.secret)
      .update(`${account}:${tokenId}`)
      .digest('base64url');
    const token = `kpay_${tokenId}.${mac}`;
    const expiresAt = now + this.sessionTtlMs;
    this.sessions.set(token, { account, expiresAt, scope: 'preferences:write' });

    return { valid: true, token, account, expiresAt, scope: 'preferences:write' };
  }

  validateSession(token, now = Date.now()) {
    const sess = this.sessions.get(token);
    if (!sess) return null;
    if (now > sess.expiresAt) {
      this.sessions.delete(token);
      return null;
    }
    return sess;
  }
}

module.exports = {
  Sep10AuthService,
  sep10AuthService: new Sep10AuthService(),
};
