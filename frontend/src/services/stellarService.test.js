import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as StellarSdk from '@stellar/stellar-sdk';

vi.mock('@stellar/freighter-api', () => ({
  isConnected: vi.fn(),
  requestAccess: vi.fn(),
  getAddress: vi.fn(),
  getNetworkDetails: vi.fn(),
  signTransaction: vi.fn()
}));

vi.mock('@albedo-link/intent', () => ({
  default: {
    publicKey: vi.fn(),
    tx: vi.fn()
  }
}));

import { signTransaction as signFreighterTx } from '@stellar/freighter-api';
import stellarService from './stellarService.js';

const USDC_ISSUER = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => {
      store.set(key, String(value));
    },
    removeItem: (key) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    }
  };
}

describe('StellarService', () => {
  const senderKeypair = StellarSdk.Keypair.random();
  const receiverKeypair = StellarSdk.Keypair.random();
  const senderPublicKey = senderKeypair.publicKey();
  const receiverPublicKey = receiverKeypair.publicKey();

  beforeEach(() => {
    vi.clearAllMocks();
    globalThis.localStorage = createMemoryStorage();
    globalThis.fetch = vi.fn();

    stellarService.walletType = null;
    stellarService.publicKey = null;
    stellarService.secretKey = null;
    stellarService.network = 'TESTNET';
    stellarService.networkPassphrase = StellarSdk.Networks.TESTNET;
    stellarService.server = {
      loadAccount: vi.fn(),
      submitTransaction: vi.fn()
    };
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('connectPublicKey', () => {
    it('rejects empty or invalid Stellar public keys', async () => {
      const emptyRes = await stellarService.connectPublicKey('');
      expect(emptyRes.success).toBe(false);
      expect(emptyRes.error).toMatch(/valid 56-character Stellar Public Key/i);

      const badRes = await stellarService.connectPublicKey('INVALID_KEY_123');
      expect(badRes.success).toBe(false);
      expect(stellarService.publicKey).toBeNull();
    });

    it('links a valid public key, persists it, and loads Horizon balances', async () => {
      stellarService.server.loadAccount.mockResolvedValue({
        balances: [
          { asset_type: 'native', balance: '250.5' },
          { asset_type: 'credit_alphanum4', asset_code: 'USDC', balance: '42.125' }
        ]
      });

      const res = await stellarService.connectPublicKey(`  ${senderPublicKey}  `);

      expect(res.success).toBe(true);
      expect(res.address).toBe(senderPublicKey);
      expect(res.walletType).toBe('Linked Account');
      expect(res.balance).toBe('250.5000 XLM');
      expect(res.balances).toEqual({ XLM: '250.5000', USDC: '42.1250' });
      expect(stellarService.walletType).toBe('linked');
      expect(localStorage.getItem('kpay_wallet_type')).toBe('linked');
      expect(localStorage.getItem('kpay_linked_address')).toBe(senderPublicKey);
    });

    it('falls back to saved localStorage address when rawAddress is omitted', async () => {
      localStorage.setItem('kpay_linked_address', senderPublicKey);
      stellarService.server.loadAccount.mockResolvedValue({
        balances: [{ asset_type: 'native', balance: '10' }]
      });

      const res = await stellarService.connectPublicKey();

      expect(res.success).toBe(true);
      expect(res.address).toBe(senderPublicKey);
      expect(res.balance).toBe('10.0000 XLM');
    });
  });

  describe('getAccountBalance', () => {
    it('parses native XLM and issued assets to 4 decimal places', async () => {
      stellarService.server.loadAccount.mockResolvedValue({
        balances: [
          { asset_type: 'native', balance: '1000.1234567' },
          { asset_type: 'credit_alphanum4', asset_code: 'USDC', balance: '15.5' },
          { asset_type: 'credit_alphanum4', asset_code: 'EURC', balance: '0.00421' }
        ]
      });

      const balances = await stellarService.getAccountBalance(senderPublicKey);

      expect(stellarService.server.loadAccount).toHaveBeenCalledWith(senderPublicKey);
      expect(balances).toEqual({
        XLM: '1000.1235',
        USDC: '15.5000',
        EURC: '0.0042'
      });
    });

    it('returns default zero XLM balance when Horizon loadAccount fails', async () => {
      stellarService.server.loadAccount.mockRejectedValue(new Error('404 Not Found'));

      const balances = await stellarService.getAccountBalance(senderPublicKey);
      expect(balances).toEqual({ XLM: '0.0000' });
    });
  });

  describe('findPaymentPaths', () => {
    it('queries Horizon strict-receive endpoint and parses live SDEX liquidity', async () => {
      globalThis.fetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          _embedded: {
            records: [
              {
                source_amount: '85.2500000',
                path: [{ asset_type: 'credit_alphanum4', asset_code: 'EURC' }]
              }
            ]
          }
        })
      });

      const res = await stellarService.findPaymentPaths('XLM', 'USDC', '10');

      expect(globalThis.fetch).toHaveBeenCalledTimes(1);
      const calledUrl = globalThis.fetch.mock.calls[0][0];
      expect(calledUrl).toContain('/paths/strict-receive?destination_amount=10');
      expect(calledUrl).toContain('destination_asset_type=credit_alphanum4');
      expect(calledUrl).toContain('destination_asset_code=USDC');
      expect(calledUrl).toContain(`destination_asset_issuer=${USDC_ISSUER}`);
      expect(calledUrl).toContain('source_assets=native');

      expect(res).toEqual({
        success: true,
        hasLiveLiquidity: true,
        sourceAmount: '85.2500000',
        path: [{ asset_type: 'credit_alphanum4', asset_code: 'EURC' }],
        estimatedRate: '8.5250',
        route: 'XLM ➔ Live SDEX (1 hops) ➔ USDC'
      });
    });

    it('returns unavailable route when Horizon returns no records or errors', async () => {
      globalThis.fetch.mockResolvedValue({
        ok: true,
        json: async () => ({ _embedded: { records: [] } })
      });

      const emptyRes = await stellarService.findPaymentPaths('USDC', 'XLM', '25');
      expect(emptyRes.success).toBe(true);
      expect(emptyRes.hasLiveLiquidity).toBe(false);
      expect(emptyRes.sourceAmount).toBeNull();
      expect(emptyRes.estimatedRate).toBeNull();

      globalThis.fetch.mockRejectedValue(new Error('Network error'));
      const errRes = await stellarService.findPaymentPaths('XLM', 'USDC', '10');
      expect(errRes.hasLiveLiquidity).toBe(false);
    });
  });

  describe('executeOnChainIntent XDR builders', () => {
    function setupFreighterWallet() {
      stellarService.walletType = 'freighter';
      stellarService.publicKey = senderPublicKey;
      stellarService.networkPassphrase = StellarSdk.Networks.TESTNET;

      signFreighterTx.mockImplementation(async (unsignedXdr) => {
        const tx = StellarSdk.TransactionBuilder.fromXDR(unsignedXdr, StellarSdk.Networks.TESTNET);
        tx.sign(senderKeypair);
        return { signedTxXdr: tx.toXDR() };
      });

      stellarService.server.submitTransaction.mockResolvedValue({
        hash: 'abc123def456',
        ledger: 987654
      });
    }

    function mockFeeStats(baseFee = '150') {
      return {
        ok: true,
        json: async () => ({
          last_ledger_base_fee: baseFee,
          mode_accepted_fee: baseFee,
          p90_accepted_fee: '200',
          min_accepted_fee: '100'
        })
      };
    }

    it('builds valid native XLM payment XDR and submits via Freighter', async () => {
      setupFreighterWallet();
      stellarService.server.loadAccount.mockImplementation(async (pubKey) => {
        if (pubKey === senderPublicKey) {
          return new StellarSdk.Account(senderPublicKey, '100');
        }
        return {
          account_id: receiverPublicKey,
          balances: [{ asset_type: 'native', balance: '50.0000000' }]
        };
      });
      globalThis.fetch.mockResolvedValue(mockFeeStats('150'));

      const result = await stellarService.executeOnChainIntent({
        id: 'intent-native-001',
        receiver: receiverPublicKey,
        amount: '12.5',
        token: 'XLM'
      });

      expect(result.success).toBe(true);
      expect(result.operationType).toBe('payment');
      expect(result.transactionHash).toBe('abc123def456');
      expect(result.ledger).toBe(987654);

      expect(signFreighterTx).toHaveBeenCalledTimes(1);
      const [unsignedXdr, signOpts] = signFreighterTx.mock.calls[0];
      expect(signOpts).toEqual({
        networkPassphrase: StellarSdk.Networks.TESTNET,
        address: senderPublicKey
      });

      const tx = StellarSdk.TransactionBuilder.fromXDR(unsignedXdr, StellarSdk.Networks.TESTNET);
      expect(tx.source).toBe(senderPublicKey);
      expect(tx.fee).toBe('150');
      expect(tx.memo.value.toString()).toBe('KPay:ntent-native-001');
      expect(tx.operations).toHaveLength(1);
      expect(tx.operations[0].type).toBe('payment');
      expect(tx.operations[0].destination).toBe(receiverPublicKey);
      expect(tx.operations[0].asset.isNative()).toBe(true);
      expect(tx.operations[0].amount).toBe('12.5000000');
    });

    it('builds pathPaymentStrictReceive XDR when receiver trusts destination asset and SDEX has liquidity', async () => {
      setupFreighterWallet();
      stellarService.server.loadAccount.mockImplementation(async (pubKey) => {
        if (pubKey === senderPublicKey) {
          return new StellarSdk.Account(senderPublicKey, '200');
        }
        return {
          account_id: receiverPublicKey,
          balances: [
            { asset_type: 'native', balance: '20.0000000' },
            { asset_type: 'credit_alphanum4', asset_code: 'USDC', asset_issuer: USDC_ISSUER, balance: '5.0000000' }
          ]
        };
      });

      globalThis.fetch.mockImplementation(async (url) => {
        if (url.includes('/fee_stats')) {
          return mockFeeStats('100');
        }
        if (url.includes('/paths/strict-receive')) {
          return {
            ok: true,
            json: async () => ({
              _embedded: {
                records: [{ source_amount: '100.0000000', path: [] }]
              }
            })
          };
        }
        throw new Error(`Unexpected fetch URL: ${url}`);
      });

      const result = await stellarService.executeOnChainIntent({
        id: 'intent-path-002',
        receiver: receiverPublicKey,
        amount: '10',
        token: 'XLM',
        destToken: 'USDC',
        isPathPayment: true
      });

      expect(result.success).toBe(true);
      expect(result.operationType).toBe('path_payment_strict_receive');

      const [unsignedXdr] = signFreighterTx.mock.calls[0];
      const tx = StellarSdk.TransactionBuilder.fromXDR(unsignedXdr, StellarSdk.Networks.TESTNET);
      expect(tx.operations).toHaveLength(1);

      const op = tx.operations[0];
      expect(op.type).toBe('pathPaymentStrictReceive');
      expect(op.sendAsset.isNative()).toBe(true);
      expect(op.sendMax).toBe('105.0000000'); // 100 * 1.05 slippage buffer
      expect(op.destination).toBe(receiverPublicKey);
      expect(op.destAsset.getCode()).toBe('USDC');
      expect(op.destAsset.getIssuer()).toBe(USDC_ISSUER);
      expect(op.destAmount).toBe('10.0000000');
    });

    it('falls back to native XLM payment XDR when receiver has no trustline for path payment', async () => {
      setupFreighterWallet();
      stellarService.server.loadAccount.mockImplementation(async (pubKey) => {
        if (pubKey === senderPublicKey) {
          return new StellarSdk.Account(senderPublicKey, '250');
        }
        return {
          account_id: receiverPublicKey,
          balances: [{ asset_type: 'native', balance: '20.0000000' }]
        };
      });
      globalThis.fetch.mockResolvedValue(mockFeeStats('100'));

      const result = await stellarService.executeOnChainIntent({
        id: 'intent-fallback',
        receiver: receiverPublicKey,
        amount: '5',
        token: 'XLM',
        destToken: 'USDC',
        isPathPayment: true
      });

      expect(result.operationType).toBe('payment');
      const [unsignedXdr] = signFreighterTx.mock.calls[0];
      const tx = StellarSdk.TransactionBuilder.fromXDR(unsignedXdr, StellarSdk.Networks.TESTNET);
      expect(tx.operations[0].type).toBe('payment');
      expect(tx.operations[0].amount).toBe('5.0000000');
    });

    it('builds createClaimableBalance XDR when isClaimableBalance is true', async () => {
      setupFreighterWallet();
      stellarService.server.loadAccount.mockImplementation(async (pubKey) => {
        if (pubKey === senderPublicKey) {
          return new StellarSdk.Account(senderPublicKey, '300');
        }
        return {
          account_id: receiverPublicKey,
          balances: [{ asset_type: 'native', balance: '10.0000000' }]
        };
      });
      globalThis.fetch.mockResolvedValue(mockFeeStats('100'));

      const result = await stellarService.executeOnChainIntent({
        id: 'intent-claim-003',
        receiver: receiverPublicKey,
        amount: '25',
        isClaimableBalance: true,
        reclaimDays: 7
      });

      expect(result.success).toBe(true);
      expect(result.operationType).toBe('create_claimable_balance');

      const [unsignedXdr] = signFreighterTx.mock.calls[0];
      const tx = StellarSdk.TransactionBuilder.fromXDR(unsignedXdr, StellarSdk.Networks.TESTNET);
      expect(tx.operations).toHaveLength(1);

      const op = tx.operations[0];
      expect(op.type).toBe('createClaimableBalance');
      expect(op.asset.isNative()).toBe(true);
      expect(op.amount).toBe('25.0000000');
      expect(op.claimants).toHaveLength(2);
      expect(op.claimants[0].destination).toBe(receiverPublicKey);
      expect(op.claimants[1].destination).toBe(senderPublicKey);
      expect(op.claimants[1].predicate.notPredicate().relBefore().toString()).toBe(String(7 * 86400));
    });

    it('automatically uses createClaimableBalance XDR when receiver account is unfunded on Horizon', async () => {
      setupFreighterWallet();
      stellarService.server.loadAccount.mockImplementation(async (pubKey) => {
        if (pubKey === senderPublicKey) {
          return new StellarSdk.Account(senderPublicKey, '400');
        }
        throw new Error('404 Account Not Found');
      });
      globalThis.fetch.mockResolvedValue(mockFeeStats('100'));

      const result = await stellarService.executeOnChainIntent({
        id: 'intent-unfunded',
        receiver: receiverPublicKey,
        amount: '3.25',
        isClaimableBalance: false
      });

      expect(result.operationType).toBe('create_claimable_balance');
      const [unsignedXdr] = signFreighterTx.mock.calls[0];
      const tx = StellarSdk.TransactionBuilder.fromXDR(unsignedXdr, StellarSdk.Networks.TESTNET);
      expect(tx.operations[0].type).toBe('createClaimableBalance');
      expect(tx.operations[0].amount).toBe('3.2500000');
      // Default reclaimDays = 30
      expect(tx.operations[0].claimants[1].predicate.notPredicate().relBefore().toString()).toBe(String(30 * 86400));
    });

    it('enforces input validation and max stroop fee conditions', async () => {
      setupFreighterWallet();

      await expect(
        stellarService.executeOnChainIntent({ receiver: 'BAD_ADDRESS', amount: '10' })
      ).rejects.toThrow(/Invalid Stellar destination address/i);

      await expect(
        stellarService.executeOnChainIntent({ receiver: receiverPublicKey, amount: '0' })
      ).rejects.toThrow(/greater than zero/i);

      stellarService.server.loadAccount.mockResolvedValue(new StellarSdk.Account(senderPublicKey, '500'));
      globalThis.fetch.mockResolvedValue(mockFeeStats('500'));

      await expect(
        stellarService.executeOnChainIntent({
          receiver: receiverPublicKey,
          amount: '10',
          conditionType: 'fee',
          conditionValue: '200'
        })
      ).rejects.toThrow(/exceeds your limit/i);
    });
  });
});
