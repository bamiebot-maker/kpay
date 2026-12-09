/**
 * Soroban KPayContract::execute_intent invocation & Stellar.Expert link builder.
 */
export const KPAY_SOROBAN_CONTRACT_ID = 'CDNA7D5BA2POANAVGA4B6EMZYIGFCHCUFOZOOX2BNPWP5SAOY6JBHFDC';

export function buildExecuteIntentInvocation({ sorobanIntentId, executorAddress }) {
  const idNum = Number(sorobanIntentId);
  if (!Number.isInteger(idNum) || idNum <= 0) {
    throw new Error('Valid positive integer sorobanIntentId is required.');
  }
  if (!executorAddress || !/^G[A-Z2-7]{55}$/.test(executorAddress)) {
    throw new Error('Valid Stellar executor public key (G...) is required.');
  }
  return {
    contractId: KPAY_SOROBAN_CONTRACT_ID,
    method: 'execute_intent',
    args: {
      intentId: BigInt(idNum),
      executor: executorAddress,
    },
  };
}

export function buildStellarExpertTxUrl(txHash, network = 'testnet') {
  if (!txHash || typeof txHash !== 'string') return null;
  const netSlug = String(network).toLowerCase().includes('public') ? 'public' : 'testnet';
  return `https://stellar.expert/explorer/${netSlug}/tx/${encodeURIComponent(txHash)}`;
}
