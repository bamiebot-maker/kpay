import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExplorerUrl,
  filterHistoryIntents,
  escapeCsvCell,
  buildHistoryCsv
} from './historyExport.js';

const SAMPLE_INTENTS = [
  {
    id: 'kpay-1001',
    status: 'executed',
    amount: '150.00',
    token: 'XLM',
    destToken: 'USDC',
    receiver: 'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34KPA2Y6',
    sender: 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5',
    conditionType: 'fee',
    conditionValue: '120',
    swarmAnalysis: { confidence: 94 },
    createdAt: '2026-12-08T10:00:00.000Z',
    executedAt: '2026-12-08T10:01:00.000Z',
    transactionHash: 'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789'
  },
  {
    id: 'kpay-1002',
    status: 'cancelled',
    amount: '42.50',
    token: 'EURC',
    destToken: 'EURC',
    receiver: 'GCVR7X2EXAMPLEADDR55555555555555555555555555555555555555',
    sender: 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5',
    conditionType: 'manual',
    conditionValue: 'note, with "quotes"',
    swarmAnalysis: { confidence: 88 },
    createdAt: '2026-12-08T11:00:00.000Z',
    cancelledAt: '2026-12-08T11:05:00.000Z',
    transactionHash: null
  },
  {
    id: 'kpay-1003',
    status: 'pending',
    amount: '10.00',
    token: 'XLM',
    receiver: 'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34KPA2Y6',
    createdAt: '2026-12-08T12:00:00.000Z'
  }
];

describe('historyExport utilities', () => {
  it('excludes pending intents and filters by status', () => {
    const all = filterHistoryIntents(SAMPLE_INTENTS);
    assert.equal(all.length, 2);

    const executed = filterHistoryIntents(SAMPLE_INTENTS, { status: 'executed' });
    assert.equal(executed.length, 1);
    assert.equal(executed[0].id, 'kpay-1001');

    const cancelled = filterHistoryIntents(SAMPLE_INTENTS, { status: 'cancelled' });
    assert.equal(cancelled.length, 1);
    assert.equal(cancelled[0].id, 'kpay-1002');
  });

  it('filters live by recipient address, asset symbol, and txHash substring (case-insensitive)', () => {
    assert.equal(filterHistoryIntents(SAMPLE_INTENTS, { query: 'ga5zsej' }).length, 1);
    assert.equal(filterHistoryIntents(SAMPLE_INTENTS, { query: 'eurc' })[0].id, 'kpay-1002');
    assert.equal(filterHistoryIntents(SAMPLE_INTENTS, { query: 'usdc' })[0].id, 'kpay-1001');
    assert.equal(filterHistoryIntents(SAMPLE_INTENTS, { query: 'ABCDEF0123' })[0].id, 'kpay-1001');
    assert.equal(filterHistoryIntents(SAMPLE_INTENTS, { query: 'no-such-match' }).length, 0);
  });

  it('escapes commas, double quotes, and newlines per RFC 4180', () => {
    assert.equal(escapeCsvCell('plain'), 'plain');
    assert.equal(escapeCsvCell('a,b'), '"a,b"');
    assert.equal(escapeCsvCell('say "hi"'), '"say ""hi"""');
    assert.equal(escapeCsvCell('line1\nline2'), '"line1\nline2"');
  });

  it('generates valid RFC-4180 CSV with Stellar.Expert explorer URLs', () => {
    const filtered = filterHistoryIntents(SAMPLE_INTENTS);
    const csv = buildHistoryCsv(filtered);
    const lines = csv.split('\r\n');
    assert.equal(lines.length, 3);
    assert.match(lines[0], /^Intent ID,Status,Amount,Token,/);
    assert.ok(
      lines[1].includes(
        'https://stellar.expert/explorer/testnet/tx/abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789'
      )
    );
    assert.ok(lines[2].includes('"manual: note, with ""quotes"""'));
  });

  it('returns empty string for missing txHash in buildExplorerUrl', () => {
    assert.equal(buildExplorerUrl(null), '');
    assert.equal(buildExplorerUrl('   '), '');
    assert.equal(
      buildExplorerUrl('abc123'),
      'https://stellar.expert/explorer/testnet/tx/abc123'
    );
  });
});
