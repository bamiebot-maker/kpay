/**
 * Normalize a Horizon ledger record (from SSE stream or REST response) into
 * KPay's AppContext networkStats shape.
 */
export function normalizeLedgerRecord(record) {
  if (!record || typeof record !== 'object') return null;

  const sequence = Number(record.sequence);
  if (!Number.isFinite(sequence) || sequence <= 0) return null;

  const baseFee = Number(record.base_fee_in_stroops);
  const currentFee = Number.isFinite(baseFee) && baseFee > 0 ? baseFee : 100;
  const txCount = Number(record.successful_transaction_count);
  const opCount = Number(record.operation_count);

  return {
    lastBlock: sequence,
    pendingTransactions: Number.isFinite(txCount) ? txCount : 0,
    operationCount: Number.isFinite(opCount) ? opCount : 0,
    closedAt: record.closed_at || new Date().toISOString(),
    ledgerCloseTime: '5.0s',
    gasPrice: {
      current: currentFee,
      average: currentFee,
      fast: currentFee,
      slow: currentFee,
      unit: 'Stroops'
    }
  };
}

/**
 * Subscribe to a live Horizon SSE ledger stream with automatic fallback to
 * periodic polling (default 15s) if EventSource disconnects or is unavailable.
 * Returns a single idempotent cleanup function that closes the stream and
 * clears any fallback timer.
 */
export function subscribeLedgerStream({
  streamFactory,
  onLedger,
  onStatusChange,
  pollFn,
  pollIntervalMs = 15000,
  setIntervalImpl = setInterval,
  clearIntervalImpl = clearInterval
}) {
  let closed = false;
  let closeStream = null;
  let fallbackTimer = null;

  const stopPolling = () => {
    if (fallbackTimer !== null) {
      clearIntervalImpl(fallbackTimer);
      fallbackTimer = null;
    }
  };

  const startPolling = () => {
    if (closed || fallbackTimer !== null || typeof pollFn !== 'function') return;
    if (typeof onStatusChange === 'function') {
      onStatusChange('polling-fallback');
    }
    fallbackTimer = setIntervalImpl(() => {
      if (!closed) {
        pollFn();
      }
    }, pollIntervalMs);
  };

  if (typeof streamFactory === 'function') {
    try {
      closeStream = streamFactory(
        (rawLedger) => {
          if (closed) return;
          stopPolling();
          const normalized = normalizeLedgerRecord(rawLedger);
          if (normalized && typeof onLedger === 'function') {
            onLedger(normalized);
          }
          if (typeof onStatusChange === 'function') {
            onStatusChange('sse-live');
          }
        },
        () => {
          if (closed) return;
          startPolling();
        }
      );
    } catch (err) {
      startPolling();
    }
  } else {
    startPolling();
  }

  return () => {
    if (closed) return;
    closed = true;
    stopPolling();
    if (typeof closeStream === 'function') {
      try {
        closeStream();
      } catch (e) {
        // Ignore teardown errors from already-closed EventSource
      }
    }
    closeStream = null;
  };
}
