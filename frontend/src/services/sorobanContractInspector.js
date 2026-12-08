/**
 * Read-only Soroban Contract State Inspector for KPayContract.
 * Simulates `get_intent_count()` and `get_intent(id)` against Stellar Testnet Soroban RPC
 * without requiring wallet signing or spending fees.
 */

export const KPAY_SOROBAN_CONTRACT_ID = 'CDNA7D5BA2POANAVGA4B6EMZYIGFCHCUFOZOOX2BNPWP5SAOY6JBHFDC';
export const DEFAULT_SOROBAN_RPC_URL = 'https://soroban-testnet.stellar.org';
export const READONLY_SIMULATION_ACCOUNT = 'GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7';

export function getContractExplorerUrl(contractId = KPAY_SOROBAN_CONTRACT_ID) {
  return `https://stellar.expert/explorer/testnet/contract/${contractId}`;
}

/**
 * Simulate `get_intent_count()` on KPayContract and return normalized telemetry.
 * Handles RPC downtime gracefully without throwing.
 */
export async function inspectSorobanContractState({
  contractId = KPAY_SOROBAN_CONTRACT_ID,
  rpcUrl = DEFAULT_SOROBAN_RPC_URL,
  sdk,
  server = null,
  sourcePublicKey = READONLY_SIMULATION_ACCOUNT
} = {}) {
  const explorerUrl = getContractExplorerUrl(contractId);
  const checkedAt = new Date().toISOString();

  try {
    if (!sdk) {
      throw new Error('Stellar SDK instance is required for Soroban simulation.');
    }

    const rpcServer = server || new sdk.rpc.Server(rpcUrl);
    const sourceAccount = new sdk.Account(sourcePublicKey, '0');
    const contract = new sdk.Contract(contractId);

    const tx = new sdk.TransactionBuilder(sourceAccount, {
      fee: sdk.BASE_FEE,
      networkPassphrase: sdk.Networks.TESTNET
    })
      .addOperation(contract.call('get_intent_count'))
      .setTimeout(30)
      .build();

    const sim = await rpcServer.simulateTransaction(tx);
    if (sdk.rpc?.Api?.isSimulationError?.(sim) || sim?.error) {
      return {
        ok: false,
        status: 'offline',
        contractId,
        intentCount: null,
        latestLedger: sim?.latestLedger ?? null,
        explorerUrl,
        checkedAt,
        error: sim?.error || 'Soroban simulation returned an error.'
      };
    }

    const retval = sim?.result?.retval;
    const rawCount = retval !== undefined && retval !== null ? sdk.scValToNative(retval) : 0;
    const intentCount = Number(rawCount);

    return {
      ok: true,
      status: 'online',
      contractId,
      intentCount: Number.isFinite(intentCount) ? intentCount : 0,
      latestLedger: sim?.latestLedger ?? null,
      explorerUrl,
      checkedAt,
      error: null
    };
  } catch (err) {
    return {
      ok: false,
      status: 'offline',
      contractId,
      intentCount: null,
      latestLedger: null,
      explorerUrl,
      checkedAt,
      error: err?.message || 'Soroban RPC unreachable'
    };
  }
}

/**
 * Simulate `get_intent(intent_id)` on KPayContract for read-only inspection.
 */
export async function inspectSorobanIntent(
  intentId,
  {
    contractId = KPAY_SOROBAN_CONTRACT_ID,
    rpcUrl = DEFAULT_SOROBAN_RPC_URL,
    sdk,
    server = null,
    sourcePublicKey = READONLY_SIMULATION_ACCOUNT
  } = {}
) {
  const numericId = Number(intentId);
  if (!Number.isInteger(numericId) || numericId < 0) {
    return {
      ok: false,
      intentId,
      intent: null,
      error: 'Intent ID must be a non-negative integer.'
    };
  }

  try {
    if (!sdk) {
      throw new Error('Stellar SDK instance is required for Soroban simulation.');
    }

    const rpcServer = server || new sdk.rpc.Server(rpcUrl);
    const sourceAccount = new sdk.Account(sourcePublicKey, '0');
    const contract = new sdk.Contract(contractId);

    const tx = new sdk.TransactionBuilder(sourceAccount, {
      fee: sdk.BASE_FEE,
      networkPassphrase: sdk.Networks.TESTNET
    })
      .addOperation(contract.call('get_intent', sdk.nativeToScVal(BigInt(numericId), { type: 'u64' })))
      .setTimeout(30)
      .build();

    const sim = await rpcServer.simulateTransaction(tx);
    if (sdk.rpc?.Api?.isSimulationError?.(sim) || sim?.error) {
      return {
        ok: false,
        intentId: numericId,
        intent: null,
        error: sim?.error || 'Intent not found or simulation failed.'
      };
    }

    const retval = sim?.result?.retval;
    const intent = retval !== undefined && retval !== null ? sdk.scValToNative(retval) : null;

    return {
      ok: true,
      intentId: numericId,
      intent,
      latestLedger: sim?.latestLedger ?? null,
      error: null
    };
  } catch (err) {
    return {
      ok: false,
      intentId: numericId,
      intent: null,
      error: err?.message || 'Failed to inspect Soroban intent.'
    };
  }
}
