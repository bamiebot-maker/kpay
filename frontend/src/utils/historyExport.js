const STELLAR_EXPLORER_TX_BASE = 'https://stellar.expert/explorer/testnet/tx';

/**
 * Build a Stellar.Expert explorer URL for a transaction hash, or empty string if absent.
 */
export function buildExplorerUrl(txHash) {
  if (!txHash || typeof txHash !== 'string') return '';
  const trimmed = txHash.trim();
  if (!trimmed) return '';
  return `${STELLAR_EXPLORER_TX_BASE}/${trimmed}`;
}

/**
 * Filter non-pending execution history intents by status ('all' | 'executed' | 'cancelled')
 * and live case-insensitive substring search across receiver, sender, token, destToken,
 * intent id, or transactionHash.
 */
export function filterHistoryIntents(intents, { query = '', status = 'all' } = {}) {
  if (!Array.isArray(intents)) return [];
  const normalizedStatus = String(status || 'all').toLowerCase();
  const needle = String(query || '').trim().toLowerCase();

  return intents.filter((intent) => {
    if (!intent || intent.status === 'pending') return false;

    if (normalizedStatus !== 'all' && String(intent.status || '').toLowerCase() !== normalizedStatus) {
      return false;
    }

    if (!needle) return true;

    const haystacks = [
      intent.receiver,
      intent.sender,
      intent.token,
      intent.destToken,
      intent.transactionHash,
      intent.id
    ];

    return haystacks.some(
      (field) => typeof field === 'string' && field.toLowerCase().includes(needle)
    );
  });
}

/**
 * Escape a single CSV cell according to RFC 4180.
 */
export function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Serialize filtered history intents into an RFC-4180 CSV document including
 * Stellar.Expert explorer links.
 */
export function buildHistoryCsv(intents) {
  const headers = [
    'Intent ID',
    'Status',
    'Amount',
    'Token',
    'Destination Token',
    'Recipient',
    'Sender',
    'Condition',
    'Swarm Confidence (%)',
    'Created At',
    'Settled At',
    'Transaction Hash',
    'Explorer URL'
  ];

  const rows = (Array.isArray(intents) ? intents : []).map((intent) => {
    const txHash = intent.transactionHash || '';
    const settledAt = intent.executedAt || intent.cancelledAt || '';
    const confidence =
      intent.swarmAnalysis && typeof intent.swarmAnalysis.confidence === 'number'
        ? intent.swarmAnalysis.confidence
        : '';
    const condition = intent.conditionValue
      ? `${intent.conditionType || ''}: ${intent.conditionValue}`
      : intent.conditionType || '';

    return [
      intent.id || '',
      intent.status || '',
      intent.amount ?? '',
      intent.token || 'XLM',
      intent.destToken || intent.token || 'XLM',
      intent.receiver || '',
      intent.sender || '',
      condition,
      confidence,
      intent.createdAt || '',
      settledAt,
      txHash,
      buildExplorerUrl(txHash)
    ].map(escapeCsvCell).join(',');
  });

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
}
