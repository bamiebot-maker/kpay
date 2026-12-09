import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as StellarSdk from '@stellar/stellar-sdk';

vi.mock('@albedo-link/intent', () => ({
  default: {
    publicKey: vi.fn(),
    tx: vi.fn(),
  },
}));

vi.mock('@stellar/freighter-api', () => ({
  isConnected: vi.fn(async () => ({ isConnected: false })),
  requestAccess: vi.fn(),
  getAddress: vi.fn(),
  getNetworkDetails: vi.fn(),
  signTransaction: vi.fn(),
}));

import stellarService from './stellarService.js';

const SENDER_KP = StellarSdk.Keypair.random();
const RECEIVER_KP = StellarSdk.Keypair.random();
const USDC_ISSUER = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
}

describe('StellarService', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    globalThis.localStorage = createMemoryStorage();
    stellarService.disconnect();
  });

  it('connectPublicKey validates Stellar G-addresses and loads balances', async () => {
    const invalid = await stellarService.connectPublicKey('0x1234');
    expect(invalid.success).toBe(false);

    vi.spyOn(stellarService.server, 'loadAccount').mockResolvedValue({
      accountId: () => SENDER_KP.publicKey(),
      sequenceNumber: () => '100',
      balances: [
        { asset_type: 'native', balance: '250.5' },
        { asset_type: 'credit_alphanum4', asset_code: 'USDC', balance: '42.125' },
      ],
    });

    const res = await stellarService.connectPublicKey(SENDER_KP.publicKey());
    expect(res.success).toBe(true);
    expect(res.address).toBe(SENDER_KP.publicKey());
    expect(res.balances.XLM).toBe('250.5000');
    expect(res.balances.USDC).toBe('42.1250');
    expect(localStorage.getItem('kpay_linked_address')).toBe(SENDER_KP.publicKey());
  });

  it('getAccountBalance falls back to 0.0000 XLM when Horizon fails', async () => {
    vi.spyOn(stellarService.server, 'loadAccount').mockRejectedValue(new Error('Not Found'));
    const balances = await stellarService.getAccountBalance(SENDER_KP.publicKey());
    expect(balances).toEqual({ XLM: '0.0000' });
  });

  it('findPaymentPaths parses Horizon strict-receive liquidity and handles unavailable paths', async () => {
    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        _embedded: {
          records: [{ source_amount: '125.0000000', path: [] }],
        },
      }),
    });

    const live = await stellarService.findPaymentPaths('XLM', 'USDC', '10');
    expect(live.hasLiveLiquidity).toBe(true);
    expect(live.sourceAmount).toBe('125.0000000');
    expect(live.estimatedRate).toBe('12.5000');

    globalThis.fetch = vi.fn().mockRejectedValueOnce(new Error('Network down'));
    const fallback = await stellarService.findPaymentPaths('XLM', 'USDC', '10');
    expect(fallback.hasLiveLiquidity).toBe(false);
    expect(fallback.sourceAmount).toBeNull();
  });

  it('executeOnChainIntent builds native payment XDR', async () => {
    stellarService.publicKey = SENDER_KP.publicKey();
    const sourceAccount = new StellarSdk.Account(SENDER_KP.publicKey(), '100');

    vi.spyOn(stellarService, 'ensureSourceAccount').mockResolvedValue(sourceAccount);
    vi.spyOn(stellarService.server, 'loadAccount').mockResolvedValue({
      balances: [{ asset_type: 'native', balance: '10.0' }],
    });
    vi.spyOn(stellarService, 'getGasPrice').mockResolvedValue({ current: 100 });

    let capturedTx = null;
    vi.spyOn(stellarService, 'signAndSubmitTransaction').mockImplementation(async (tx) => {
      capturedTx = tx;
      return { hash: 'native_tx_hash', ledger: 555 };
    });

    const result = await stellarService.executeOnChainIntent({
      id: 'intent-native-1',
      receiver: RECEIVER_KP.publicKey(),
      amount: '5',
      token: 'XLM',
    });

    expect(result.success).toBe(true);
    expect(result.operationType).toBe('payment');
    expect(capturedTx).toBeTruthy();
    expect(capturedTx.operations[0].type).toBe('payment');
    expect(capturedTx.operations[0].amount).toBe('5.0000000');
    expect(capturedTx.memo.value.toString()).toBe('KPay:intent-native-1');
  });

  it('executeOnChainIntent builds pathPaymentStrictReceive XDR when receiver trusts destAsset and liquidity exists', async () => {
    stellarService.publicKey = SENDER_KP.publicKey();
    const sourceAccount = new StellarSdk.Account(SENDER_KP.publicKey(), '200');

    vi.spyOn(stellarService, 'ensureSourceAccount').mockResolvedValue(sourceAccount);
    vi.spyOn(stellarService.server, 'loadAccount').mockResolvedValue({
      balances: [
        { asset_type: 'native', balance: '10.0' },
        { asset_code: 'USDC', asset_issuer: USDC_ISSUER, balance: '5.0' },
      ],
    });
    vi.spyOn(stellarService, 'getGasPrice').mockResolvedValue({ current: 100 });
    vi.spyOn(stellarService, 'findPaymentPaths').mockResolvedValue({
      success: true,
      hasLiveLiquidity: true,
      sourceAmount: '50.0000000',
      path: [],
    });

    let capturedTx = null;
    vi.spyOn(stellarService, 'signAndSubmitTransaction').mockImplementation(async (tx) => {
      capturedTx = tx;
      return { hash: 'path_tx_hash', ledger: 556 };
    });

    const result = await stellarService.executeOnChainIntent({
      id: 'intent-path-1',
      receiver: RECEIVER_KP.publicKey(),
      amount: '10',
      token: 'XLM',
      destToken: 'USDC',
      isPathPayment: true,
    });

    expect(result.operationType).toBe('path_payment_strict_receive');
    expect(capturedTx.operations[0].type).toBe('pathPaymentStrictReceive');
    expect(capturedTx.operations[0].destAsset.code).toBe('USDC');
    expect(capturedTx.operations[0].destAmount).toBe('10.0000000');
  });

  it('executeOnChainIntent builds createClaimableBalance XDR when isClaimableBalance is true', async () => {
    stellarService.publicKey = SENDER_KP.publicKey();
    const sourceAccount = new StellarSdk.Account(SENDER_KP.publicKey(), '300');

    vi.spyOn(stellarService, 'ensureSourceAccount').mockResolvedValue(sourceAccount);
    vi.spyOn(stellarService.server, 'loadAccount').mockRejectedValue(new Error('Unfunded'));
    vi.spyOn(stellarService, 'getGasPrice').mockResolvedValue({ current: 100 });

    let capturedTx = null;
    vi.spyOn(stellarService, 'signAndSubmitTransaction').mockImplementation(async (tx) => {
      capturedTx = tx;
      return { hash: 'claimable_tx_hash', ledger: 557 };
    });

    const result = await stellarService.executeOnChainIntent({
      id: 'intent-escrow-1',
      receiver: RECEIVER_KP.publicKey(),
      amount: '25',
      isClaimableBalance: true,
      reclaimDays: 14,
    });

    expect(result.operationType).toBe('create_claimable_balance');
    expect(capturedTx.operations[0].type).toBe('createClaimableBalance');
    expect(capturedTx.operations[0].claimants.length).toBe(2);
    expect(capturedTx.operations[0].amount).toBe('25.0000000');
  });
});
