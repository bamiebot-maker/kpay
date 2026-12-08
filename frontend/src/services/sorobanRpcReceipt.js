/**
 * Protocol 24/25 TransactionMetaV4-safe Soroban RPC receipt & ScVal parser.
 *
 * Avoids `Bad union switch: 4` crashes in @stellar/stellar-sdk v13 when polling
 * `getTransaction` against Stellar Testnet Protocol 24/25 RPC nodes by using raw
 * JSON-RPC status polling combined with pre-submit `simulateTransaction` retval
 * extraction and guarded ScVal decoding.
 */

export const DEFAULT_SOROBAN_RPC_URL = 'https://soroban-testnet.stellar.org';

/**
 * Send a raw JSON-RPC 2.0 request to a Soroban RPC endpoint.
 * Bypasses SDK-level XDR envelope deserialization that fails on TransactionMetaV4.
 */
export async function rawSorobanRpcCall(
  method,
  params,
  { rpcUrl = DEFAULT_SOROBAN_RPC_URL, fetchImpl = globalThis.fetch } = {}
) {
  if (typeof fetchImpl !== 'function') {
    throw new Error('No fetch implementation available for Soroban JSON-RPC call.');
  }

  const res = await fetchImpl(rpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: Date.now(),
      method,
      params
    })
  });

  if (!res.ok) {
    throw new Error(`Soroban RPC ${method} HTTP ${res.status}`);
  }

  const payload = await res.json();
  if (payload?.error) {
    const msg = payload.error.message || JSON.stringify(payload.error);
    throw new Error(`Soroban RPC ${method} error: ${msg}`);
  }

  return payload?.result;
}

/**
 * Safely decode an ScVal (SDK ScVal object or base64 XDR string) into a native JS value.
 * Never throws on Protocol 24/25 union switch errors or malformed XDR.
 */
export function decodeScValSafely(scValOrXdr, sdk) {
  if (scValOrXdr === null || scValOrXdr === undefined) {
    return { ok: true, value: null, raw: null, error: null };
  }

  try {
    let scVal = scValOrXdr;
    if (typeof scValOrXdr === 'string') {
      if (!sdk?.xdr?.ScVal?.fromXDR) {
        return { ok: false, value: null, raw: scValOrXdr, error: 'Stellar SDK xdr.ScVal unavailable' };
      }
      scVal = sdk.xdr.ScVal.fromXDR(scValOrXdr, 'base64');
    }

    if (sdk?.scValToNative) {
      return { ok: true, value: sdk.scValToNative(scVal), raw: scValOrXdr, error: null };
    }

    return { ok: true, value: scVal, raw: scValOrXdr, error: null };
  } catch (err) {
    return {
      ok: false,
      value: null,
      raw: scValOrXdr,
      error: err?.message || String(err)
    };
  }
}

/**
 * Attempt to extract the return ScVal from a raw `getTransaction` JSON-RPC response,
 * gracefully catching Protocol 24/25 `TransactionMetaV4` (`Bad union switch: 4`) errors
 * and falling back to the pre-submit `simulateTransaction` retval when available.
 */
export function extractReturnValueSafely(txResponse, { simulatedRetval = null, sdk = null } = {}) {
  let metaDecodeWarning = null;

  // 1. Direct returnValueXdr field (when RPC exposes it directly)
  if (txResponse?.returnValueXdr) {
    const decoded = decodeScValSafely(txResponse.returnValueXdr, sdk);
    if (decoded.ok) {
      return {
        returnValue: decoded.value,
        returnValueSource: 'rpc_return_value_xdr',
        protocolMetaFallback: false,
        warning: null
      };
    }
    metaDecodeWarning = decoded.error;
  }

  // 2. Attempt TransactionMeta XDR parsing guarded against Bad union switch: 4 (Protocol 24/25 v4)
  if (txResponse?.resultMetaXdr && sdk?.xdr?.TransactionMeta?.fromXDR) {
    try {
      const meta = sdk.xdr.TransactionMeta.fromXDR(txResponse.resultMetaXdr, 'base64');
      const v3 = typeof meta.v3 === 'function' ? meta.v3() : null;
      const sorobanMeta = v3 && typeof v3.sorobanMeta === 'function' ? v3.sorobanMeta() : null;
      const retval = sorobanMeta && typeof sorobanMeta.returnValue === 'function'
        ? sorobanMeta.returnValue()
        : null;
      if (retval) {
        const decoded = decodeScValSafely(retval, sdk);
        if (decoded.ok) {
          return {
            returnValue: decoded.value,
            returnValueSource: 'result_meta_xdr',
            protocolMetaFallback: false,
            warning: null
          };
        }
      }
    } catch (err) {
      metaDecodeWarning = err?.message || String(err);
    }
  }

  // 3. Fallback to pre-submit simulateTransaction retval (safe across Protocol 24/25)
  if (simulatedRetval !== null && simulatedRetval !== undefined) {
    const decoded = decodeScValSafely(simulatedRetval, sdk);
    if (decoded.ok) {
      return {
        returnValue: decoded.value,
        returnValueSource: 'simulated_retval',
        protocolMetaFallback: Boolean(metaDecodeWarning || txResponse?.resultMetaXdr),
        warning: metaDecodeWarning
      };
    }
    metaDecodeWarning = metaDecodeWarning || decoded.error;
  }

  return {
    returnValue: null,
    returnValueSource: 'none',
    protocolMetaFallback: Boolean(metaDecodeWarning),
    warning: metaDecodeWarning
  };
}

/**
 * Poll raw JSON-RPC `getTransaction` until confirmed SUCCESS or FAILED, returning
 * a normalized receipt with Protocol 24/25 TransactionMetaV4-safe return value parsing.
 */
export async function pollSorobanTransaction(
  txHash,
  {
    rpcUrl = DEFAULT_SOROBAN_RPC_URL,
    fetchImpl = globalThis.fetch,
    maxAttempts = 30,
    intervalMs = 2000,
    simulatedRetval = null,
    sdk = null
  } = {}
) {
  if (!txHash || typeof txHash !== 'string') {
    throw new Error('Transaction hash is required to poll Soroban RPC.');
  }

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const res = await rawSorobanRpcCall('getTransaction', { hash: txHash }, { rpcUrl, fetchImpl });

    if (res?.status === 'SUCCESS') {
      const extracted = extractReturnValueSafely(res, { simulatedRetval, sdk });
      return {
        status: 'SUCCESS',
        txHash,
        ledger: res.ledger ?? null,
        createdAt: res.createdAt ?? null,
        latestLedger: res.latestLedger ?? null,
        returnValue: extracted.returnValue,
        returnValueSource: extracted.returnValueSource,
        protocolMetaFallback: extracted.protocolMetaFallback,
        warning: extracted.warning,
        raw: res
      };
    }

    if (res?.status === 'FAILED') {
      throw new Error(`Soroban transaction ${txHash} failed on-chain (ledger ${res.ledger ?? 'unknown'}).`);
    }

    if (attempt < maxAttempts && intervalMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, intervalMs));
    }
  }

  throw new Error(`Timed out waiting for Soroban transaction ${txHash} after ${maxAttempts} attempts.`);
}
