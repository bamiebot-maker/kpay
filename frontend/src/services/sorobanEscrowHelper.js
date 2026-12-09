/**
 * Soroban KPayContract::create_intent invocation builder & argument encoder.
 * Contract deployed on Stellar Testnet:
 *   CDNA7D5BA2POANAVGA4B6EMZYIGFCHCUFOZOOX2BNPWP5SAOY6JBHFDC
 */
export const KPAY_SOROBAN_CONTRACT_ID = 'CDNA7D5BA2POANAVGA4B6EMZYIGFCHCUFOZOOX2BNPWP5SAOY6JBHFDC';
export const SOROBAN_TESTNET_RPC_URL = 'https://soroban-testnet.stellar.org';
export const STROOPS_PER_UNIT = 10_000_000n;

export const CONDITION_TYPE_MAP = {
  time: 0,
  fee: 1,
  manual: 2,
};

export function toStroopsBigInt(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) {
    throw new Error('Intent amount must be a positive number.');
  }
  return BigInt(Math.round(num * 1e7));
}

export function encodeCreateIntentParams({
  sender,
  receiver,
  tokenAddress,
  amount,
  conditionType = 'manual',
  conditionValue = 0,
}) {
  if (!sender || !/^G[A-Z2-7]{55}$/.test(sender)) {
    throw new Error('Valid Stellar sender address (G...) is required.');
  }
  if (!receiver || !/^G[A-Z2-7]{55}$/.test(receiver)) {
    throw new Error('Valid Stellar receiver address (G...) is required.');
  }
  if (!tokenAddress || !/^C[A-Z2-7]{55}$/.test(tokenAddress)) {
    throw new Error('Valid Soroban SAC token contract address (C...) is required.');
  }
  const condCode = CONDITION_TYPE_MAP[String(conditionType).toLowerCase()];
  if (condCode === undefined) {
    throw new Error(`Unsupported conditionType: ${conditionType}`);
  }
  const condValBigInt = BigInt(Math.max(0, Math.floor(Number(conditionValue) || 0)));
  return {
    contractId: KPAY_SOROBAN_CONTRACT_ID,
    method: 'create_intent',
    rpcUrl: SOROBAN_TESTNET_RPC_URL,
    args: {
      sender,
      receiver,
      token: tokenAddress,
      amountStroops: toStroopsBigInt(amount),
      conditionType: condCode,
      conditionValue: condValBigInt,
    },
  };
}
