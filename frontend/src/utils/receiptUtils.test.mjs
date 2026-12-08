import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildReceiptPayload,
  serializeReceiptJson,
  generateQrMatrix
} from './receiptUtils.js';

const EXECUTED_INTENT = {
  id: 'kpay-9001',
  status: 'executed',
  onChain: true,
  sender: 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5',
  receiver: 'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34KPA2Y6',
  amount: '250.00',
  token: 'XLM',
  destToken: 'USDC',
  operationType: 'path_payment_strict_send',
  ledger: 581234,
  feeStroops: '120',
  transactionHash: '1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
  swarmAnalysis: { confidence: 95 },
  createdAt: '2026-12-08T10:00:00.000Z',
  executedAt: '2026-12-08T10:01:00.000Z'
};

describe('receiptUtils', () => {
  it('builds a structured proof-of-payment receipt with Stellar.Expert explorer URL', () => {
    const receipt = buildReceiptPayload(EXECUTED_INTENT);
    assert.equal(receipt.schema, 'kpay.receipt.v1');
    assert.equal(receipt.intentId, 'kpay-9001');
    assert.equal(receipt.ledger, 581234);
    assert.equal(receipt.feeStroops, '120');
    assert.equal(receipt.operationType, 'path_payment_strict_send');
    assert.equal(
      receipt.explorerUrl,
      'https://stellar.expert/explorer/testnet/tx/1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef'
    );
  });

  it('serializes receipt payload as valid JSON', () => {
    const json = serializeReceiptJson(EXECUTED_INTENT);
    const parsed = JSON.parse(json);
    assert.equal(parsed.intentId, 'kpay-9001');
    assert.equal(parsed.transactionHash, EXECUTED_INTENT.transactionHash);
  });

  it('generates a deterministic 21x21 QR matrix with finder patterns', () => {
    const url = 'https://stellar.expert/explorer/testnet/tx/abcdef';
    const m1 = generateQrMatrix(url);
    const m2 = generateQrMatrix(url);
    assert.equal(m1.length, 21);
    assert.equal(m1[0].length, 21);
    assert.deepEqual(m1, m2);
    // Top-left finder corner & center
    assert.equal(m1[0][0], true);
    assert.equal(m1[3][3], true);
    assert.equal(m1[1][1], false);
  });

  it('produces distinct QR data regions for different transaction URLs', () => {
    const a = generateQrMatrix('https://stellar.expert/explorer/testnet/tx/aaa');
    const b = generateQrMatrix('https://stellar.expert/explorer/testnet/tx/bbb');
    assert.notDeepEqual(a, b);
  });
});
