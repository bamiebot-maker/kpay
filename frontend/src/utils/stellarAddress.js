/**
 * Recipient validation for the intent form (issue #37).
 *
 * `startsWith('G')` accepts almost every typo. A Stellar public key is 56
 * base32 characters whose last two bytes are a CRC16-XModem checksum over the
 * version byte and the 32-byte key, and `StrKey.isValidEd25519PublicKey` is the
 * implementation everyone else uses, so the form asks it instead of guessing.
 */

import * as StellarSdk from '@stellar/stellar-sdk';

export const HORIZON_URL = 'https://horizon-testnet.stellar.org';
export const ADDRESS_LENGTH = 56;

/**
 * @returns {{ status: 'empty'|'invalid'|'valid', valid: boolean, message: string }}
 */
export function validateStellarAddress(value) {
  const address = (value || '').trim();
  if (!address) return { status: 'empty', valid: false, message: '' };
  if (!address.startsWith('G'))
    return {
      status: 'invalid',
      valid: false,
      message: 'A Stellar public key starts with G.'
    };
  if (address.length !== ADDRESS_LENGTH)
    return {
      status: 'invalid',
      valid: false,
      message: `A Stellar public key is ${ADDRESS_LENGTH} characters long (this one has ${address.length}).`
    };
  if (!StellarSdk.StrKey.isValidEd25519PublicKey(address))
    return {
      status: 'invalid',
      valid: false,
      message: 'That address has a typo: its checksum does not match.'
    };
  return { status: 'valid', valid: true, message: '' };
}

/**
 * Ask Horizon whether the destination account exists. A 404 is not an error
 * here: an unfunded account is normal on testnet and the payment still settles
 * through a Claimable Balance Escrow, which the form tells the operator.
 *
 * @returns {Promise<{ funded: boolean|null, message: string }>}
 */
export async function checkRecipientAccount(
  address,
  { fetchImpl = (...args) => fetch(...args), horizonUrl = HORIZON_URL } = {}
) {
  try {
    const res = await fetchImpl(`${horizonUrl}/accounts/${encodeURIComponent(address)}`);
    if (res.status === 404)
      return {
        funded: false,
        message:
          'This account is not funded yet. The payment will be held in a Claimable Balance Escrow until the recipient creates the account.'
      };
    if (res.ok) return { funded: true, message: '' };
    return { funded: null, message: 'Could not check the destination account right now.' };
  } catch {
    return { funded: null, message: 'Could not check the destination account right now.' };
  }
}
