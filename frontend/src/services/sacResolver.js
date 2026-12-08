import * as StellarSdk from '@stellar/stellar-sdk';

export const ASSET_ISSUERS = {
  TESTNET: {
    USDC: 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5',
    EURC: 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5',
  },
  PUBLIC: {
    USDC: 'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN',
    EURC: 'GDHU6WRG4IEQXM5NZ4BMPKOXHW76MZM4Y2IEMFDVXBSDP6SJY4ITNPP2',
  },
};

export function normalizeNetwork(network = 'TESTNET') {
  const upper = String(network || 'TESTNET').trim().toUpperCase();
  if (upper === 'TESTNET' || upper === 'TEST') return 'TESTNET';
  if (upper === 'PUBLIC' || upper === 'MAINNET' || upper === 'PUBNET') return 'PUBLIC';
  throw new Error(`Unsupported Stellar network "${network}". Expected TESTNET or PUBLIC.`);
}

export function resolveNetworkPassphrase(network = 'TESTNET') {
  const norm = normalizeNetwork(network);
  return norm === 'PUBLIC'
    ? StellarSdk.Networks.PUBLIC
    : StellarSdk.Networks.TESTNET;
}

/**
 * Deterministically derives the Stellar Asset Contract (SAC) address (`C...`)
 * for native XLM, USDC, EURC, or a custom `CODE:ISSUER` asset on Testnet or Public.
 *
 * @param {string} assetCode - e.g. 'XLM', 'native', 'USDC', 'EURC', or 'CODE:GISSUER...'
 * @param {string} [network='TESTNET'] - 'TESTNET' | 'PUBLIC' | 'MAINNET'
 * @param {string|null} [customIssuer=null] - optional Ed25519 issuer override
 * @returns {string} Stellar contract StrKey (`C...`)
 */
export function getAssetContractId(assetCode, network = 'TESTNET', customIssuer = null) {
  if (!assetCode || typeof assetCode !== 'string') {
    throw new Error('Asset code is required to derive a SAC contract ID.');
  }

  const trimmed = assetCode.trim();
  const normNetwork = normalizeNetwork(network);
  const passphrase = resolveNetworkPassphrase(normNetwork);

  let code = trimmed;
  let issuer = customIssuer ? String(customIssuer).trim() : null;

  if (trimmed.includes(':')) {
    const [parsedCode, parsedIssuer] = trimmed.split(':');
    code = parsedCode.trim();
    issuer = issuer || parsedIssuer?.trim() || null;
  }

  const upperCode = code.toUpperCase();

  let asset;
  if (upperCode === 'XLM' || upperCode === 'NATIVE') {
    asset = StellarSdk.Asset.native();
  } else {
    const resolvedIssuer = issuer || ASSET_ISSUERS[normNetwork]?.[upperCode] || null;
    if (!resolvedIssuer) {
      throw new Error(
        `Unknown asset "${code}" on ${normNetwork}. Provide an explicit issuer (CODE:G...) or customIssuer.`,
      );
    }
    if (!StellarSdk.StrKey.isValidEd25519PublicKey(resolvedIssuer)) {
      throw new Error(`Invalid Stellar issuer address "${resolvedIssuer}" for asset "${code}".`);
    }
    asset = new StellarSdk.Asset(upperCode, resolvedIssuer);
  }

  const contractId = asset.contractId(passphrase);
  if (!StellarSdk.StrKey.isValidContract(contractId)) {
    throw new Error(`Derived SAC address "${contractId}" is not a valid Stellar contract StrKey.`);
  }
  return contractId;
}
