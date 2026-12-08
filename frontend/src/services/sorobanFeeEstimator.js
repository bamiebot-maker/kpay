/**
 * Pre-submission Soroban simulation resource & fee estimator.
 * Calls Soroban RPC `simulateTransaction` before wallet signing to surface
 * CPU instructions, read/write bytes, estimated resource fees (stroops & XLM),
 * and any simulation warnings.
 */

export const KPAY_CONTRACT_ID = 'CDNA7D5BA2POANAVGA4B6EMZYIGFCHCUFOZOOX2BNPWP5SAOY6JBHFDC';
export const DEFAULT_SOROBAN_RPC_URL = 'https://soroban-testnet.stellar.org';
export const DEFAULT_ESTIMATOR_SOURCE = 'GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7';
export const STROOPS_PER_XLM = 10_000_000;
export const HIGH_FEE_WARNING_STROOPS = 1_000_000; // 0.1 XLM

export function stroopsToXlm(stroops) {
  const num = Number(stroops);
  if (!Number.isFinite(num) || num < 0) return '0.0000000';
  return (num / STROOPS_PER_XLM).toFixed(7);
}

/**
 * Extract CPU instructions, read/write bytes, fees, and warnings from a simulateTransaction response.
 */
export function parseSimulationResources(sim, { baseFeeStroops = 100 } = {}) {
  const warnings = [];
  const baseFee = Number.isFinite(Number(baseFeeStroops)) ? Number(baseFeeStroops) : 100;

  if (!sim || sim.error) {
    const errMsg = sim?.error || 'Soroban simulation returned an empty response.';
    warnings.push(`Simulation warning: ${errMsg}`);
    return {
      ok: false,
      baseFeeStroops: baseFee,
      minResourceFeeStroops: 0,
      totalFeeStroops: baseFee,
      totalFeeXlm: stroopsToXlm(baseFee),
      cpuInstructions: 0,
      readBytes: 0,
      writeBytes: 0,
      latestLedger: sim?.latestLedger ?? null,
      warnings,
      error: errMsg
    };
  }

  const minResourceFeeStroops = Math.max(0, parseInt(sim.minResourceFee ?? '0', 10) || 0);
  const totalFeeStroops = baseFee + minResourceFeeStroops;

  let cpuInstructions = Number(sim.cost?.cpuInsns ?? 0) || 0;
  let readBytes = Number(sim.cost?.memBytes ?? 0) || 0;
  let writeBytes = Number(sim.cost?.writeBytes ?? 0) || 0;

  // Prefer structured SorobanTransactionData resources when present
  try {
    const txData = typeof sim.transactionData?.build === 'function' ? sim.transactionData.build() : sim.transactionData;
    const resources = typeof txData?.resources === 'function' ? txData.resources() : null;
    if (resources) {
      if (typeof resources.instructions === 'function') {
        cpuInstructions = Number(resources.instructions()) || cpuInstructions;
      }
      if (typeof resources.readBytes === 'function') {
        readBytes = Number(resources.readBytes()) || readBytes;
      }
      if (typeof resources.writeBytes === 'function') {
        writeBytes = Number(resources.writeBytes()) || writeBytes;
      }
    }
  } catch {
    // Keep cost-derived values if XDR resource accessors are unavailable
  }

  if (sim.restorePreamble) {
    const restoreFee = parseInt(sim.restorePreamble.minResourceFee ?? '0', 10) || 0;
    warnings.push(
      `Archived contract state requires restoration before execution (+${restoreFee.toLocaleString()} stroops).`
    );
  }

  if (totalFeeStroops >= HIGH_FEE_WARNING_STROOPS) {
    warnings.push(
      `Estimated total fee (${stroopsToXlm(totalFeeStroops)} XLM) exceeds 0.1 XLM threshold.`
    );
  }

  return {
    ok: true,
    baseFeeStroops: baseFee,
    minResourceFeeStroops,
    totalFeeStroops,
    totalFeeXlm: stroopsToXlm(totalFeeStroops),
    cpuInstructions,
    readBytes,
    writeBytes,
    latestLedger: sim.latestLedger ?? null,
    warnings,
    error: null
  };
}

/**
 * Simulate a Soroban contract call via RPC and return resource & fee estimates before wallet signing.
 */
export async function estimateSorobanFees({
  contractId = KPAY_CONTRACT_ID,
  method = 'get_intent_count',
  args = [],
  sourcePublicKey = DEFAULT_ESTIMATOR_SOURCE,
  rpcUrl = DEFAULT_SOROBAN_RPC_URL,
  baseFeeStroops = 100,
  sdk,
  server = null
} = {}) {
  try {
    if (!sdk) {
      throw new Error('Stellar SDK instance is required for Soroban fee estimation.');
    }

    const rpcServer = server || new sdk.rpc.Server(rpcUrl);
    const validSource =
      sourcePublicKey && sdk.StrKey?.isValidEd25519PublicKey?.(sourcePublicKey)
        ? sourcePublicKey
        : DEFAULT_ESTIMATOR_SOURCE;

    const sourceAccount = new sdk.Account(validSource, '0');
    const contract = new sdk.Contract(contractId);

    const tx = new sdk.TransactionBuilder(sourceAccount, {
      fee: String(baseFeeStroops || sdk.BASE_FEE),
      networkPassphrase: sdk.Networks.TESTNET
    })
      .addOperation(contract.call(method, ...args))
      .setTimeout(30)
      .build();

    const sim = await rpcServer.simulateTransaction(tx);
    if (sdk.rpc?.Api?.isSimulationError?.(sim)) {
      return parseSimulationResources({ error: sim.error, latestLedger: sim.latestLedger }, { baseFeeStroops });
    }

    return parseSimulationResources(sim, { baseFeeStroops });
  } catch (err) {
    const message = err?.message || 'Soroban RPC simulation unavailable';
    return parseSimulationResources({ error: message }, { baseFeeStroops });
  }
}
