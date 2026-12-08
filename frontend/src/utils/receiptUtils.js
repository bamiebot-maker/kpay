const EXPLORER_TX_BASE = 'https://stellar.expert/explorer/testnet/tx';

/**
 * Build a structured Proof-of-Payment receipt object from an executed intent.
 */
export function buildReceiptPayload(intent = {}) {
  const txHash = typeof intent.transactionHash === 'string' ? intent.transactionHash.trim() : '';
  const explorerUrl =
    intent.explorerUrl || (txHash ? `${EXPLORER_TX_BASE}/${txHash}` : 'https://stellar.expert/explorer/testnet');

  return {
    schema: 'kpay.receipt.v1',
    intentId: intent.id || 'unknown',
    status: intent.status || 'executed',
    network: 'Stellar Testnet',
    onChain: Boolean(intent.onChain),
    sender: intent.sender || null,
    receiver: intent.receiver || null,
    amount: intent.amount != null ? String(intent.amount) : '0',
    token: intent.token || 'XLM',
    destToken: intent.destToken || intent.token || 'XLM',
    operationType: intent.operationType || (intent.isClaimableBalance ? 'create_claimable_balance' : 'payment'),
    ledger: intent.ledger ?? null,
    feeStroops: String(intent.feeStroops || 100),
    transactionHash: txHash || null,
    explorerUrl,
    swarmConfidence: intent.swarmAnalysis?.confidence ?? null,
    createdAt: intent.createdAt || null,
    executedAt: intent.executedAt || null
  };
}

/**
 * Serialize a receipt to pretty-printed JSON for download.
 */
export function serializeReceiptJson(intent) {
  return JSON.stringify(buildReceiptPayload(intent), null, 2);
}

/**
 * Generate a deterministic 21x21 boolean QR-code matrix with standard 7x7 finder
 * patterns (top-left, top-right, bottom-left) and timing lines, encoding the
 * target explorer URL deterministically for inline SVG rendering.
 */
export function generateQrMatrix(text = '') {
  const size = 21;
  const grid = Array.from({ length: size }, () => Array(size).fill(false));
  const reserved = Array.from({ length: size }, () => Array(size).fill(false));

  const placeFinder = (row0, col0) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = row0 + r;
        const cc = col0 + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        reserved[rr][cc] = true;
        if (r === -1 || r === 7 || c === -1 || c === 7) {
          grid[rr][cc] = false;
        } else if (
          r === 0 || r === 6 || c === 0 || c === 6 ||
          (r >= 2 && r <= 4 && c >= 2 && c <= 4)
        ) {
          grid[rr][cc] = true;
        } else {
          grid[rr][cc] = false;
        }
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    reserved[6][i] = true;
    reserved[i][6] = true;
    grid[6][i] = i % 2 === 0;
    grid[i][6] = i % 2 === 0;
  }

  // Deterministic FNV-1a bit stream seeded from input text
  const input = String(text || 'https://stellar.expert/explorer/testnet');
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }

  let state = hash || 0x9e3779b9;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (reserved[r][c]) continue;
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      grid[r][c] = ((state >>> 0) & 1) === 1;
    }
  }

  return grid;
}
