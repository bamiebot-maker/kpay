import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as StellarSdk from '@stellar/stellar-sdk';

const freighterMocks = vi.hoisted(() => ({
  isConnected: vi.fn(),
  requestAccess: vi.fn(),
  getAddress: vi.fn(),
  getNetworkDetails: vi.fn(),
  signTransaction: vi.fn(),
}));

const albedoMocks = vi.hoisted(() => ({
  publicKey: vi.fn(),
  tx: vi.fn(),
}));

vi.mock('@stellar/freighter-api', () => freighterMocks);
vi.mock('@albedo-link/intent', () => ({ default: albedoMocks }));

import stellarService from './stellarService.js';

const USDC_ISSUER = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: vi.fn((k) => (store.has(k) ? store.get(k) : null)),
    setItem: vi.fn((k, v) => store.set(k, String(v))),
    removeItem: vi.fn((k) => store.delete(k)),
    clear: vi.fn(() => store.clear()),
  };
}

describe('StellarService', () => {
  const senderKeypair = StellarSdk.Keypair.random();
  const receiverKeypair = StellarSdk.Keypair.random();
  let storage;
  let originalFetch;

  beforeEach(() => {
    storage = createMemoryStorage();
    vi.stubGlobal('localStorage', storage);
    originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn();

    stellarService.disconnect();
    stellarService.network = 'TESTNET';
    stellarService.networkPassphrase = StellarSdk.Networks.TESTNET;
    stellarService.horizonUrl = 'https://horizon-testnet.stellar.org';

    vi.clearAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('connectPublicKey', () => {
    it('rejects missing, empty, or malformed Stellar public keys', async () => {
      for (const bad of ['', '   ', 'NOT_A_KEY', 'S'.padEnd(56, 'A'), 'G12345']) {
        const res = await stellarService.connectPublicKey(bad);
        expect(res.success).toBe(false);
        expect(res.error).toMatch(/valid 56-character Stellar Public Key/i);
      }
    });

    it('connects a valid trimmed G... public key, persists to localStorage, and returns balances', async () => {
      const pk = senderKeypair.publicKey();
      vi.spyOn(stellarService.server, 'loadAccount').mockResolvedValue({
        balances: [
          { asset_type: 'native', balance: '250.5' },
          { asset_type: 'credit_alphanum4', asset_code: 'USDC', asset_issuer: USDC_ISSUER, balance: '42.125' },
        ],
      });

      const res = await stellarService.connectPublicKey(`  ${pk}  `);

      expect(res.success).toBe(true);
      expect(res.address).toBe(pk);
      expect(res.walletType).toBe('Linked Account');
      expect(res.balance).toBe('250.5000 XLM');
      expect(res.balances).toEqual({ XLM: '250.5000', USDC: '42.1250' });
      expect(stellarService.walletType).toBe('linked');
      expect(stellarService.publicKey).toBe(pk);
      expect(storage.setItem).toHaveBeenCalledWith('kpay_wallet_type', 'linked');
      expect(storage.setItem).toHaveBeenCalledWith('kpay_linked_address', pk);
    });

    it('falls back to kpay_linked_address in localStorage when no address argument is passed', async () => {
      const pk = senderKeypair.publicKey();
      storage.setItem('kpay_linked_address', pk);
      vi.spyOn(stellarService.server, 'loadAccount').mockResolvedValue({
        balances: [{ asset_type: 'native', balance: '10.0000000' }],
      });

      const res = await stellarService.connectPublicKey();

      expect(res.success).toBe(true);
      expect(res.address).toBe(pk);
      expect(res.balance).toBe('10.0000 XLM');
    });
  });

  describe('getAccountBalance', () => {
    it('parses native XLM and issued credit assets formatted to 4 decimals', async () => {
      vi.spyOn(stellarService.server, 'loadAccount').mockResolvedValue({
        balances: [
          { asset_type: 'native', balance: '9999.99991' },
          { asset_type: 'credit_alphanum4', asset_code: 'USDC', balance: '123.45678' },
          { asset_type: 'credit_alphanum4', asset_code: 'EURC', balance: '5' },
        ],
      });

      const balances = await stellarService.getAccountBalance(senderKeypair.publicKey());

      expect(balances).toEqual({
        XLM: '9999.9999',
        USDC: '123.4568',
        EURC: '5.0000',
      });
    });

    it('returns zeroed XLM fallback when Horizon loadAccount fails (e.g. unfunded 404)', async () => {
      vi.spyOn(stellarService.server, 'loadAccount').mockRejectedValue(new Error('Not Found'));

      const balances = await stellarService.getAccountBalance(senderKeypair.publicKey());

      expect(balances).toEqual({ XLM: '0.0000' });
    });
  });

  describe('findPaymentPaths', () => {
    it('queries Horizon strict-receive with correct asset params and computes estimatedRate', async () => {
      globalThis.fetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          _embedded: {
            records: [
              {
                source_amount: '85.0000000',
                path: [{ asset_type: 'credit_alphanum4', asset_code: 'EURC' }],
              },
            ],
          },
        }),
      });

      const res = await stellarService.findPaymentPaths('XLM', 'USDC', '10');

      expect(globalThis.fetch).toHaveBeenCalledTimes(1);
      const calledUrl = globalThis.fetch.mock.calls[0][0];
      expect(calledUrl).toContain('/paths/strict-receive?destination_amount=10');
      expect(calledUrl).toContain('destination_asset_type=credit_alphanum4');
      expect(calledUrl).toContain('destination_asset_code=USDC');
      expect(calledUrl).toContain(`destination_asset_issuer=${USDC_ISSUER}`);
      expect(calledUrl).toContain('source_assets=native');

      expect(res.success).toBe(true);
      expect(res.hasLiveLiquidity).toBe(true);
      expect(res.sourceAmount).toBe('85.0000000');
      expect(res.estimatedRate).toBe('8.5000');
      expect(res.path).toHaveLength(1);
      expect(res.route).toContain('1 hops');
    });

    it('handles credit-to-native path queries cleanly', async () => {
      globalThis.fetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          _embedded: {
            records: [{ source_amount: '2.5000000', path: [] }],
          },
        }),
      });

      const res = await stellarService.findPaymentPaths('USDC', 'XLM', '25');
      const calledUrl = globalThis.fetch.mock.calls[0][0];

      expect(calledUrl).toContain('destination_asset_type=native');
      expect(calledUrl).toContain(`source_assets=${encodeURIComponent(`USDC:${USDC_ISSUER}`)}`);
      expect(res.hasLiveLiquidity).toBe(true);
      expect(res.estimatedRate).toBe('0.1000');
    });

    it('returns hasLiveLiquidity: false when Horizon returns empty records or errors', async () => {
      globalThis.fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ _embedded: { records: [] } }),
      });

      const emptyRes = await stellarService.findPaymentPaths('XLM', 'USDC', '10');
      expect(emptyRes.success).toBe(true);
      expect(emptyRes.hasLiveLiquidity).toBe(false);
      expect(emptyRes.sourceAmount).toBeNull();

      globalThis.fetch.mockRejectedValueOnce(new Error('Network down'));
      const errRes = await stellarService.findPaymentPaths('XLM', 'USDC', '10');
      expect(errRes.success).toBe(true);
      expect(errRes.hasLiveLiquidity).toBe(false);
    });
  });

  describe('executeOnChainIntent XDR construction', () => {
    function setupFreighterWallet() {
      stellarService.walletType = 'freighter';
      stellarService.publicKey = senderKeypair.publicKey();
      stellarService.secretKey = null;
      stellarService.networkPassphrase = StellarSdk.Networks.TESTNET;
    }

    function mockFeeStats(baseFee = '100') {
      return {
        ok: true,
        json: async () => ({
          last_ledger_base_fee: baseFee,
          mode_accepted_fee: baseFee,
          p90_accepted_fee: '150',
          min_accepted_fee: '100',
        }),
      };
    }

    it('constructs a valid native XLM payment XDR, signs via Freighter, and submits to Horizon', async () => {
      setupFreighterWallet();
      const sourceAccount = new StellarSdk.Account(senderKeypair.publicKey(), '100');
      const receiverAccount = { balances: [{ asset_type: 'native', balance: '50.0000000' }] };

      vi.spyOn(stellarService.server, 'loadAccount').mockImplementation(async (pk) => {
        if (pk === senderKeypair.publicKey()) return sourceAccount;
        if (pk === receiverKeypair.publicKey()) return receiverAccount;
        throw new Error('Unexpected account');
      });

      globalThis.fetch.mockResolvedValueOnce(mockFeeStats('120'));

      let capturedUnsignedXdr = null;
      freighterMocks.signTransaction.mockImplementation(async (xdr, opts) => {
        capturedUnsignedXdr = xdr;
        expect(opts.networkPassphrase).toBe(StellarSdk.Networks.TESTNET);
        expect(opts.address).toBe(senderKeypair.publicKey());
        const tx = StellarSdk.TransactionBuilder.fromXDR(xdr, StellarSdk.Networks.TESTNET);
        tx.sign(senderKeypair);
        return { signedTxXdr: tx.toXDR() };
      });

      const submitSpy = vi.spyOn(stellarService.server, 'submitTransaction').mockResolvedValue({
        hash: 'txhash_native_payment_123',
        ledger: 424242,
      });

      const res = await stellarService.executeOnChainIntent({
        id: 'intent-native-001',
        receiver: receiverKeypair.publicKey(),
        amount: '12.5',
      });

      expect(res.success).toBe(true);
      expect(res.operationType).toBe('payment');
      expect(res.transactionHash).toBe('txhash_native_payment_123');
      expect(res.ledger).toBe(424242);
      expect(res.explorerUrl).toBe('https://stellar.expert/explorer/testnet/tx/txhash_native_payment_123');
      expect(submitSpy).toHaveBeenCalledTimes(1);

      const parsedTx = StellarSdk.TransactionBuilder.fromXDR(capturedUnsignedXdr, StellarSdk.Networks.TESTNET);
      expect(parsedTx.fee).toBe('120');
      expect(parsedTx.memo.value.toString()).toBe('KPay:ntent-native-001');
      expect(parsedTx.operations).toHaveLength(1);
      expect(parsedTx.operations[0].type).toBe('payment');
      expect(parsedTx.operations[0].destination).toBe(receiverKeypair.publicKey());
      expect(parsedTx.operations[0].asset.isNative()).toBe(true);
      expect(parsedTx.operations[0].amount).toBe('12.5000000');
    });

    it('constructs a pathPaymentStrictReceive XDR with 5% sendMax buffer when receiver trusts USDC and SDEX has liquidity', async () => {
      stellarService.walletType = 'testnet_keypair';
      stellarService.publicKey = senderKeypair.publicKey();
      stellarService.secretKey = senderKeypair.secret();

      const sourceAccount = new StellarSdk.Account(senderKeypair.publicKey(), '200');
      const receiverAccount = {
        balances: [
          { asset_type: 'native', balance: '20.0000000' },
          { asset_type: 'credit_alphanum4', asset_code: 'USDC', asset_issuer: USDC_ISSUER, balance: '10.0000000' },
        ],
      };

      vi.spyOn(stellarService.server, 'loadAccount').mockImplementation(async (pk) => {
        if (pk === senderKeypair.publicKey()) return sourceAccount;
        if (pk === receiverKeypair.publicKey()) return receiverAccount;
        throw new Error('Unexpected account');
      });

      globalThis.fetch
        .mockResolvedValueOnce(mockFeeStats('100'))
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            _embedded: {
              records: [{ source_amount: '100.0000000', path: [] }],
            },
          }),
        });

      let submittedTx = null;
      vi.spyOn(stellarService.server, 'submitTransaction').mockImplementation(async (tx) => {
        submittedTx = tx;
        return { hash: 'txhash_path_payment_456', ledger: 424243 };
      });

      const res = await stellarService.executeOnChainIntent({
        id: 'intent-path-001',
        receiver: receiverKeypair.publicKey(),
        amount: '15',
        token: 'XLM',
        destToken: 'USDC',
        isPathPayment: true,
      });

      expect(res.success).toBe(true);
      expect(res.operationType).toBe('path_payment_strict_receive');
      expect(submittedTx).not.toBeNull();

      const parsedTx = StellarSdk.TransactionBuilder.fromXDR(submittedTx.toXDR(), StellarSdk.Networks.TESTNET);
      expect(parsedTx.operations).toHaveLength(1);
      const op = parsedTx.operations[0];
      expect(op.type).toBe('pathPaymentStrictReceive');
      expect(op.sendAsset.isNative()).toBe(true);
      expect(op.sendMax).toBe('105.0000000');
      expect(op.destination).toBe(receiverKeypair.publicKey());
      expect(op.destAsset.getCode()).toBe('USDC');
      expect(op.destAsset.getIssuer()).toBe(USDC_ISSUER);
      expect(op.destAmount).toBe('15.0000000');
      expect(parsedTx.signatures).toHaveLength(1);
    });

    it('falls back to native payment XDR when path payment receiver lacks destination trustline', async () => {
      stellarService.walletType = 'testnet_keypair';
      stellarService.publicKey = senderKeypair.publicKey();
      stellarService.secretKey = senderKeypair.secret();

      const sourceAccount = new StellarSdk.Account(senderKeypair.publicKey(), '205');
      const receiverAccount = { balances: [{ asset_type: 'native', balance: '5.0000000' }] };

      vi.spyOn(stellarService.server, 'loadAccount').mockImplementation(async (pk) => {
        if (pk === senderKeypair.publicKey()) return sourceAccount;
        return receiverAccount;
      });
      globalThis.fetch.mockResolvedValueOnce(mockFeeStats('100'));

      let submittedTx = null;
      vi.spyOn(stellarService.server, 'submitTransaction').mockImplementation(async (tx) => {
        submittedTx = tx;
        return { hash: 'txhash_fallback_789', ledger: 424244 };
      });

      const res = await stellarService.executeOnChainIntent({
        id: 'intent-fb-001',
        receiver: receiverKeypair.publicKey(),
        amount: '5',
        token: 'XLM',
        destToken: 'USDC',
        isPathPayment: true,
      });

      expect(res.operationType).toBe('payment');
      expect(submittedTx.operations[0].type).toBe('payment');
    });

    it('constructs a createClaimableBalance XDR with unconditional receiver & sender reclaim predicate when isClaimableBalance is true', async () => {
      stellarService.walletType = 'testnet_keypair';
      stellarService.publicKey = senderKeypair.publicKey();
      stellarService.secretKey = senderKeypair.secret();

      const sourceAccount = new StellarSdk.Account(senderKeypair.publicKey(), '300');
      const receiverAccount = { balances: [{ asset_type: 'native', balance: '10.0000000' }] };

      vi.spyOn(stellarService.server, 'loadAccount').mockImplementation(async (pk) => {
        if (pk === senderKeypair.publicKey()) return sourceAccount;
        return receiverAccount;
      });
      globalThis.fetch.mockResolvedValueOnce(mockFeeStats('100'));

      let submittedTx = null;
      vi.spyOn(stellarService.server, 'submitTransaction').mockImplementation(async (tx) => {
        submittedTx = tx;
        return { hash: 'txhash_claimable_001', ledger: 424245 };
      });

      const res = await stellarService.executeOnChainIntent({
        id: 'intent-cb-001',
        receiver: receiverKeypair.publicKey(),
        amount: '25.75',
        isClaimableBalance: true,
        reclaimDays: 7,
      });

      expect(res.success).toBe(true);
      expect(res.operationType).toBe('create_claimable_balance');

      const parsedTx = StellarSdk.TransactionBuilder.fromXDR(submittedTx.toXDR(), StellarSdk.Networks.TESTNET);
      expect(parsedTx.operations).toHaveLength(1);
      const op = parsedTx.operations[0];
      expect(op.type).toBe('createClaimableBalance');
      expect(op.asset.isNative()).toBe(true);
      expect(op.amount).toBe('25.7500000');
      expect(op.claimants).toHaveLength(2);
      expect(op.claimants[0].destination).toBe(receiverKeypair.publicKey());
      expect(op.claimants[0].predicate.switch().name).toBe('claimPredicateUnconditional');
      expect(op.claimants[1].destination).toBe(senderKeypair.publicKey());
      expect(op.claimants[1].predicate.switch().name).toBe('claimPredicateNot');
    });

    it('automatically uses createClaimableBalance XDR when receiver account is unfunded on Horizon', async () => {
      stellarService.walletType = 'testnet_keypair';
      stellarService.publicKey = senderKeypair.publicKey();
      stellarService.secretKey = senderKeypair.secret();

      const sourceAccount = new StellarSdk.Account(senderKeypair.publicKey(), '301');
      vi.spyOn(stellarService.server, 'loadAccount').mockImplementation(async (pk) => {
        if (pk === senderKeypair.publicKey()) return sourceAccount;
        throw new Error('404 Not Found');
      });
      globalThis.fetch.mockResolvedValueOnce(mockFeeStats('100'));

      let submittedTx = null;
      vi.spyOn(stellarService.server, 'submitTransaction').mockImplementation(async (tx) => {
        submittedTx = tx;
        return { hash: 'txhash_unfunded_cb', ledger: 424246 };
      });

      const res = await stellarService.executeOnChainIntent({
        id: 'intent-unfunded',
        receiver: receiverKeypair.publicKey(),
        amount: '3',
      });

      expect(res.operationType).toBe('create_claimable_balance');
      expect(submittedTx.operations[0].type).toBe('createClaimableBalance');
      expect(submittedTx.operations[0].amount).toBe('3.0000000');
    });

    it('enforces validation guards: invalid destination, non-positive amount, fee cap, Freighter rejection, and read-only linked wallet', async () => {
      setupFreighterWallet();

      await expect(
        stellarService.executeOnChainIntent({ receiver: 'BAD_ADDR', amount: '10' })
      ).rejects.toThrow(/Invalid Stellar destination address/i);

      await expect(
        stellarService.executeOnChainIntent({ receiver: receiverKeypair.publicKey(), amount: '0' })
      ).rejects.toThrow(/greater than zero/i);

      const sourceAccount = new StellarSdk.Account(senderKeypair.publicKey(), '400');
      vi.spyOn(stellarService.server, 'loadAccount').mockResolvedValue(sourceAccount);
      globalThis.fetch.mockResolvedValueOnce(mockFeeStats('500'));

      await expect(
        stellarService.executeOnChainIntent({
          receiver: receiverKeypair.publicKey(),
          amount: '10',
          conditionType: 'fee',
          conditionValue: '200',
        })
      ).rejects.toThrow(/exceeds your limit/i);

      globalThis.fetch.mockResolvedValueOnce(mockFeeStats('100'));
      freighterMocks.signTransaction.mockResolvedValueOnce({
        error: { message: 'User declined signing' },
      });

      await expect(
        stellarService.executeOnChainIntent({
          receiver: receiverKeypair.publicKey(),
          amount: '10',
        })
      ).rejects.toThrow(/User declined signing/i);

      stellarService.walletType = 'linked';
      globalThis.fetch.mockResolvedValueOnce(mockFeeStats('100'));
      await expect(
        stellarService.executeOnChainIntent({
          receiver: receiverKeypair.publicKey(),
          amount: '10',
        })
      ).rejects.toThrow(/cannot sign transactions directly/i);
    });
  });
});
