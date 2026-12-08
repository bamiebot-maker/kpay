/**
 * Multi-asset Horizon trustline scanner and one-click Operation.changeTrust builder
 * for Stellar Testnet USDC and EURC.
 */

export const TESTNET_TRUSTLINE_ASSETS = Object.freeze({
  USDC: Object.freeze({
    code: 'USDC',
    issuer: 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5'
  }),
  EURC: Object.freeze({
    code: 'EURC',
    issuer: 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5'
  })
});

export const DEFAULT_TRUSTLINE_STATUS = Object.freeze({
  USDC: 'missing',
  EURC: 'missing'
});

/**
 * Inspect Horizon account.balances and classify each tracked asset as 'active' or 'missing'.
 * Matches both asset_code and asset_issuer to prevent spoofed-issuer false positives.
 *
 * @param {Array<{ asset_type?: string, asset_code?: string, asset_issuer?: string }>} accountBalances
 * @returns {{ USDC: 'active' | 'missing', EURC: 'active' | 'missing' }}
 */
export function scanAccountTrustlines(accountBalances = []) {
  const balances = Array.isArray(accountBalances) ? accountBalances : [];
  const status = { ...DEFAULT_TRUSTLINE_STATUS };

  for (const [code, spec] of Object.entries(TESTNET_TRUSTLINE_ASSETS)) {
    const hasTrustline = balances.some(
      (b) => b && b.asset_code === spec.code && b.asset_issuer === spec.issuer
    );
    status[code] = hasTrustline ? 'active' : 'missing';
  }

  return status;
}

/**
 * Build a Stellar Operation.changeTrust transaction for USDC or EURC.
 */
export function buildChangeTrustTransaction({
  sourceAccount,
  assetCode,
  networkPassphrase,
  baseFee = '100',
  limit = undefined,
  sdk
}) {
  if (!sdk) {
    throw new Error('Stellar SDK instance is required to build a changeTrust transaction.');
  }
  const normalizedCode = String(assetCode || '').toUpperCase();
  const spec = TESTNET_TRUSTLINE_ASSETS[normalizedCode];
  if (!spec) {
    throw new Error(`Unsupported trustline asset "${assetCode}". Supported assets: USDC, EURC.`);
  }
  if (!sourceAccount) {
    throw new Error('Loaded Stellar sourceAccount is required to build a changeTrust transaction.');
  }

  const asset = new sdk.Asset(spec.code, spec.issuer);
  const opOpts = limit !== undefined ? { asset, limit: String(limit) } : { asset };

  return new sdk.TransactionBuilder(sourceAccount, {
    fee: String(baseFee || sdk.BASE_FEE),
    networkPassphrase: networkPassphrase || sdk.Networks.TESTNET
  })
    .addOperation(sdk.Operation.changeTrust(opOpts))
    .addMemo(sdk.Memo.text(`KPay:Trust:${spec.code}`))
    .setTimeout(60)
    .build();
}
