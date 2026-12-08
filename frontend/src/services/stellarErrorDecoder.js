/**
 * Maps Horizon result codes and Soroban contract traps/panics to concise,
 * human-readable UI messages.
 */

export const HORIZON_ERROR_MAP = {
  // Operation-level codes
  op_underfunded:
    'Insufficient balance to complete this payment. Fund your wallet or reduce the amount.',
  op_no_destination:
    'Recipient Stellar account does not exist yet on this network. Send via Claimable Balance escrow or fund the destination first.',
  op_no_trust:
    'Recipient account does not have an active trustline for this asset.',
  op_line_full:
    'Recipient account has reached its trustline limit for this asset.',
  op_not_authorized:
    'Account is not authorized to hold or transfer this asset.',
  op_over_sendmax:
    'SDEX path payment exceeded the maximum send amount due to price movement. Please retry.',
  op_too_few_offers:
    'Not enough SDEX liquidity is available to complete this path payment.',
  op_malformed:
    'Transaction operation is malformed. Verify the recipient address and amount.',
  op_src_no_trust:
    'Your wallet does not have a trustline for the selected asset.',
  // Transaction-level codes
  tx_bad_seq:
    'Transaction sequence number is out of date. Refresh your wallet state and try again.',
  tx_insufficient_fee:
    'Network fee is too low for current Stellar ledger congestion. Retry with a higher fee.',
  tx_insufficient_balance:
    'XLM balance is too low to cover the transaction fee and minimum Stellar account reserve.',
  tx_too_late:
    'Transaction timed out before inclusion in a Stellar ledger. Please submit again.',
  tx_too_early:
    'Transaction time bounds have not started yet. Wait briefly and retry.',
  tx_bad_auth:
    'Transaction signature is invalid or does not match the source account.',
  tx_bad_auth_extra:
    'Transaction contains unused extra signatures.',
  tx_no_source_account:
    'Source Stellar account was not found on this network. Fund it with Friendbot first.',
};

export const SOROBAN_TRAP_PATTERNS = [
  {
    pattern: /time condition not yet satisfied/i,
    message:
      'Time lock condition has not been reached yet. Wait until the scheduled unlock time before executing.',
  },
  {
    pattern: /fee condition not (?:yet )?satisfied|base fee.*exceeds/i,
    message:
      'Network fee condition is not met yet. Wait for lower ledger fees or raise your fee cap.',
  },
  {
    pattern: /intent.*already executed|already_executed/i,
    message: 'This payment intent has already been executed on-chain.',
  },
  {
    pattern: /intent.*cancel(?:led|ed)|already_cancel(?:led|ed)/i,
    message: 'This payment intent has already been cancelled.',
  },
  {
    pattern: /insufficient (?:balance|funds|allowance)/i,
    message:
      'Insufficient token balance or allowance to complete the Soroban contract call.',
  },
  {
    pattern: /Error\(Auth,\s*InvalidAction\)|unauthorized|require_auth/i,
    message:
      'Authorization failed: the connected wallet is not permitted to perform this contract action.',
  },
  {
    pattern: /Error\(Budget,\s*ExceededLimit\)|budget.*exceeded/i,
    message:
      'Soroban contract execution exceeded the network resource budget. Please retry.',
  },
  {
    pattern: /Error\(Storage,\s*MissingValue\)/i,
    message:
      'Requested Soroban contract state or intent record was not found on-chain.',
  },
  {
    pattern: /Error\(WasmVm,\s*UnreachableCodeReached\)/i,
    message:
      'Soroban smart contract panicked during execution. Verify intent parameters and contract state.',
  },
];

function extractResultCodes(err) {
  const resultCodes =
    err?.response?.data?.extras?.result_codes ||
    err?.data?.extras?.result_codes ||
    err?.extras?.result_codes ||
    err?.result_codes ||
    null;

  if (!resultCodes || typeof resultCodes !== 'object') {
    return [];
  }

  const codes = [];
  if (Array.isArray(resultCodes.operations)) {
    for (const opCode of resultCodes.operations) {
      if (typeof opCode === 'string' && opCode && opCode !== 'op_success') {
        codes.push(opCode);
      }
    }
  }
  if (typeof resultCodes.transaction === 'string' && resultCodes.transaction) {
    codes.push(resultCodes.transaction);
  }
  return codes;
}

function collectRawText(err) {
  if (!err) return '';
  if (typeof err === 'string') return err;
  const parts = [
    err.message,
    err.error,
    err.detail,
    err.response?.data?.detail,
    err.response?.data?.title,
    err.simulationResponse?.error,
  ].filter((v) => typeof v === 'string' && v.trim().length > 0);
  return parts.join(' | ');
}

/**
 * Decode a Horizon / Soroban / wallet error into a clear user-facing message.
 * @param {unknown} err
 * @returns {string}
 */
export function formatStellarError(err) {
  if (!err) {
    return 'An unexpected Stellar network error occurred.';
  }

  // 1. Structured Horizon result_codes (operation codes take priority over tx_failed)
  const codes = extractResultCodes(err);
  for (const code of codes) {
    if (HORIZON_ERROR_MAP[code]) {
      return HORIZON_ERROR_MAP[code];
    }
  }

  // 2. Inspect message / simulation error text for Horizon codes or Soroban traps
  const raw = collectRawText(err);

  for (const [code, friendly] of Object.entries(HORIZON_ERROR_MAP)) {
    if (raw.includes(code)) {
      return friendly;
    }
  }

  for (const { pattern, message } of SOROBAN_TRAP_PATTERNS) {
    if (pattern.test(raw)) {
      return message;
    }
  }

  // 3. Generic Soroban contract numeric error code: Error(Contract, #N)
  const contractCodeMatch = raw.match(/Error\(Contract,\s*#(\d+)\)/i);
  if (contractCodeMatch) {
    return `Soroban smart contract rejected the call (Contract Error #${contractCodeMatch[1]}). Please verify the intent state and parameters.`;
  }

  // 4. Generic Soroban HostError fallback
  if (/HostError/i.test(raw)) {
    return 'Soroban contract execution failed on-chain. Please verify parameters and try again.';
  }

  if (raw) {
    return raw;
  }

  return 'An unexpected Stellar network error occurred.';
}
