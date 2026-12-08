/**
 * Deployed KPay Soroban Contract Metadata (Stellar Testnet).
 * Sourced from contracts/soroban_kpay/deployed.testnet.json.
 */

export const CONTRACT_METADATA = Object.freeze({
  network: 'Stellar Testnet',
  rpcUrl: 'https://soroban-testnet.stellar.org',
  contractId: 'CDNA7D5BA2POANAVGA4B6EMZYIGFCHCUFOZOOX2BNPWP5SAOY6JBHFDC',
  wasmHash: 'd01fc9828a8ecae1c6638edf133af8267a5f8b73b6cb8bea40e5882f2774441f',
  wasmBytes: 5847,
  adminAddress: 'GA555WXKQFISANLLBINFVGN6VLTL25TKICQMJI2Z3DFF2ZHBDD7Z3UEJ',
  explorerUrl:
    'https://stellar.expert/explorer/testnet/contract/CDNA7D5BA2POANAVGA4B6EMZYIGFCHCUFOZOOX2BNPWP5SAOY6JBHFDC',
  deployedAt: '2026-12-02T00:01:58.319Z'
});

/**
 * Truncate a Stellar key, contract ID, or SHA-256 hash for compact 360px mobile layouts.
 */
export function formatMiddleEllipsis(value, startChars = 8, endChars = 6) {
  if (!value || typeof value !== 'string') return '';
  if (value.length <= startChars + endChars + 3) return value;
  return `${value.slice(0, startChars)}...${value.slice(-endChars)}`;
}

/**
 * Build a Stellar.Expert explorer URL for a contract or account on Stellar Testnet.
 */
export function buildContractExplorerUrl(contractId = CONTRACT_METADATA.contractId, network = 'testnet') {
  const safeNet = network === 'public' ? 'public' : 'testnet';
  return `https://stellar.expert/explorer/${safeNet}/contract/${contractId}`;
}
