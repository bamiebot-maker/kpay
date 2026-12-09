const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const BASE32_MAP = Object.fromEntries(
  BASE32_ALPHABET.split('').map((ch, idx) => [ch, idx])
);
const ED25519_PUBLIC_KEY_VERSION_BYTE = 6 << 3; // 48 ('G' in Base32)
export const DEFAULT_HORIZON_TESTNET_URL = 'https://horizon-testnet.stellar.org';

/**
 * Compute CRC16-XModem checksum (polynomial 0x1021, initial value 0x0000).
 * @param {Uint8Array} bytes
 * @returns {number}
 */
export function crc16xmodem(bytes) {
  let crc = 0x0000;
  for (let i = 0; i < bytes.length; i += 1) {
    let code = (crc >>> 8) & 0xff;
    code ^= bytes[i] & 0xff;
    code ^= code >>> 4;
    crc = (crc << 8) & 0xffff;
    crc ^= code;
    code = (code << 5) & 0xffff;
    crc ^= code;
    code = (code << 7) & 0xffff;
    crc ^= code;
  }
  return crc & 0xffff;
}

/**
 * Decode an unpadded RFC 4648 Base32 string into bytes.
 * Returns null if any character is outside A-Z, 2-7.
 * @param {string} input
 * @returns {Uint8Array | null}
 */
export function decodeBase32(input) {
  let bits = 0;
  let value = 0;
  const out = [];
  for (let i = 0; i < input.length; i += 1) {
    const idx = BASE32_MAP[input[i]];
    if (idx === undefined) return null;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

/**
 * Validate a Stellar Ed25519 public key (StrKey G... address) with CRC16-XModem checksum.
 * @param {string} rawAddress
 * @returns {{ valid: boolean, status: 'empty' | 'valid' | 'invalid', error: string | null }}
 */
export function validateStellarPublicKey(rawAddress) {
  const address = typeof rawAddress === 'string' ? rawAddress.trim() : '';
  if (!address) {
    return { valid: false, status: 'empty', error: null };
  }
  if (!address.startsWith('G')) {
    return {
      valid: false,
      status: 'invalid',
      error: 'Stellar public key must start with "G".'
    };
  }
  if (address.length !== 56) {
    return {
      valid: false,
      status: 'invalid',
      error: `Expected 56 characters (currently ${address.length}).`
    };
  }
  if (!/^[A-Z2-7]{56}$/.test(address)) {
    return {
      valid: false,
      status: 'invalid',
      error: 'Contains invalid Base32 characters (only A-Z and 2-7 allowed).'
    };
  }

  const decoded = decodeBase32(address);
  if (!decoded || decoded.length !== 35) {
    return {
      valid: false,
      status: 'invalid',
      error: 'Invalid StrKey payload length.'
    };
  }
  if (decoded[0] !== ED25519_PUBLIC_KEY_VERSION_BYTE) {
    return {
      valid: false,
      status: 'invalid',
      error: 'Invalid StrKey version byte for an Ed25519 public key.'
    };
  }

  const payload = decoded.subarray(0, 33);
  const expectedCrc = decoded[33] | (decoded[34] << 8);
  const actualCrc = crc16xmodem(payload);
  if (expectedCrc !== actualCrc) {
    return {
      valid: false,
      status: 'invalid',
      error: 'Invalid StrKey checksum — please check for typos.'
    };
  }

  return { valid: true, status: 'valid', error: null };
}

/**
 * Check whether a valid Stellar public key is funded on Horizon Testnet.
 * Unfunded accounts return 404 and can still receive funds via Claimable Balance Escrow.
 * @param {string} address
 * @param {{ horizonUrl?: string, fetchImpl?: typeof fetch }} [options]
 */
export async function checkHorizonAccountStatus(address, options = {}) {
  const validation = validateStellarPublicKey(address);
  if (!validation.valid) {
    return { funded: false, status: 'invalid', note: validation.error };
  }
  const horizonUrl = (options.horizonUrl || DEFAULT_HORIZON_TESTNET_URL).replace(/\/$/, '');
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  try {
    const res = await fetchImpl(`${horizonUrl}/accounts/${encodeURIComponent(address.trim())}`);
    if (res.status === 200) {
      return {
        funded: true,
        status: 'funded',
        note: 'Active funded account on Stellar Testnet.'
      };
    }
    if (res.status === 404) {
      return {
        funded: false,
        status: 'unfunded',
        note: 'Destination account is not yet funded on Horizon Testnet — enable Claimable Balance Escrow to send safely.'
      };
    }
    return {
      funded: false,
      status: 'error',
      note: `Could not verify account status on Horizon (HTTP ${res.status}).`
    };
  } catch (err) {
    return {
      funded: false,
      status: 'error',
      note: `Horizon lookup unavailable: ${err?.message || 'network error'}`
    };
  }
}
