/**
 * Soroban KPayContract::cancel_intent refund invocation & Firestore update payload helper.
 */
export const KPAY_SOROBAN_CONTRACT_ID = 'CDNA7D5BA2POANAVGA4B6EMZYIGFCHCUFOZOOX2BNPWP5SAOY6JBHFDC';

export function buildCancelIntentInvocation({ sorobanIntentId, senderAddress }) {
  const idNum = Number(sorobanIntentId);
  if (!Number.isInteger(idNum) || idNum <= 0) {
    throw new Error('Valid positive integer sorobanIntentId is required to cancel escrow.');
  }
  if (!senderAddress || !/^G[A-Z2-7]{55}$/.test(senderAddress)) {
    throw new Error('Valid Stellar sender public key (G...) is required.');
  }
  return {
    contractId: KPAY_SOROBAN_CONTRACT_ID,
    method: 'cancel_intent',
    args: {
      intentId: BigInt(idNum),
      sender: senderAddress,
    },
  };
}

export function buildCancelledIntentRecord(txHash, nowIso = new Date().toISOString()) {
  if (!txHash || typeof txHash !== 'string') {
    throw new Error('Cancellation transaction hash is required.');
  }
  return {
    status: 'cancelled',
    cancelTxHash: txHash,
    cancelledAt: nowIso,
    refunded: true,
  };
}
