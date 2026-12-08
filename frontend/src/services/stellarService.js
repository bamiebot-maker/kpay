import * as StellarSdk from '@stellar/stellar-sdk';
import albedo from '@albedo-link/intent';
import {
  isConnected as isFreighterConnected,
  requestAccess as requestFreighterAccess,
  getAddress as getFreighterAddress,
  getNetworkDetails as getFreighterNetworkDetails,
  signTransaction as signFreighterTx
} from '@stellar/freighter-api';

// Well-known Stellar Testnet USDC issuer (Circle / Stellar Development Foundation testnet faucet)
const TESTNET_ASSETS = {
  XLM: StellarSdk.Asset.native(),
  USDC: new StellarSdk.Asset('USDC', 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5'),
  EURC: new StellarSdk.Asset('EURC', 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5')
};

class StellarService {
  constructor() {
    const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};
    const primaryHorizon = (env.VITE_STELLAR_HORIZON_URL || 'https://horizon-testnet.stellar.org').replace(/\/$/, '');
    const fallbackHorizon = (env.VITE_STELLAR_HORIZON_FALLBACK_URL || '').replace(/\/$/, '');
    const primaryRpc = (env.VITE_STELLAR_RPC_URL || 'https://soroban-testnet.stellar.org').replace(/\/$/, '');
    const fallbackRpc = (env.VITE_STELLAR_RPC_FALLBACK_URL || '').replace(/\/$/, '');

    this.horizonUrl = primaryHorizon;
    this.horizonEndpoints = fallbackHorizon && fallbackHorizon !== primaryHorizon
      ? [primaryHorizon, fallbackHorizon]
      : [primaryHorizon];
    this.rpcEndpoints = fallbackRpc && fallbackRpc !== primaryRpc
      ? [primaryRpc, fallbackRpc]
      : [primaryRpc];
    this.activeRpcUrl = primaryRpc;
    this.endpointMetrics = {
      horizon: { active: primaryHorizon, latencyMs: null, failoverCount: 0, status: 'unknown' },
      sorobanRpc: { active: primaryRpc, latencyMs: null, failoverCount: 0, status: 'unknown' }
    };

    this.server = new StellarSdk.Horizon.Server(this.horizonUrl);
    this.networkPassphrase = StellarSdk.Networks.TESTNET;
    this.walletType = null; // 'freighter' | 'testnet_keypair'
    this.publicKey = null;
    this.secretKey = null; // Stored locally only for ephemeral Testnet Sandbox keypair
    this.network = 'TESTNET';
  }

  /**
   * Fetch against primary Horizon or Soroban RPC endpoint, retrying once
   * against the configured fallback mirror on timeout, network error, or 5xx.
   */
  async fetchEndpointWithFailover(kind, pathOrEmpty = '', init = {}, timeoutMs = 4000) {
    const endpoints = kind === 'sorobanRpc' ? this.rpcEndpoints : this.horizonEndpoints;
    const metrics = this.endpointMetrics[kind];
    let lastError = null;

    for (let i = 0; i < endpoints.length; i++) {
      const base = endpoints[i];
      const url = pathOrEmpty ? `${base}${pathOrEmpty}` : base;
      const started = Date.now();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(url, { ...init, signal: controller.signal });
        clearTimeout(timer);
        if (res.status >= 500 && i + 1 < endpoints.length) {
          metrics.failoverCount += 1;
          continue;
        }
        metrics.active = base;
        metrics.latencyMs = Date.now() - started;
        metrics.status = res.ok ? (i === 0 ? 'healthy' : 'failover_active') : 'degraded';
        if (kind === 'horizon' && base !== this.horizonUrl) {
          this.horizonUrl = base;
          this.server = new StellarSdk.Horizon.Server(base);
        }
        if (kind === 'sorobanRpc') {
          this.activeRpcUrl = base;
        }
        return res;
      } catch (err) {
        clearTimeout(timer);
        lastError = err;
        if (i + 1 < endpoints.length) {
          metrics.failoverCount += 1;
          continue;
        }
      }
    }
    metrics.status = 'down';
    throw lastError || new Error(`All ${kind} endpoints failed`);
  }

  getEndpointMetrics() {
    return {
      horizon: { ...this.endpointMetrics.horizon },
      sorobanRpc: { ...this.endpointMetrics.sorobanRpc }
    };
  }

  // Check if Freighter extension is installed (supports @stellar/freighter-api v6 object return)
  async isFreighterAvailable() {
    try {
      const res = await isFreighterConnected();
      if (typeof res === 'boolean') return res;
      return !!(res && res.isConnected && !res.error);
    } catch (e) {
      return false;
    }
  }

  isMobile() {
    return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  }

  // Connect via Freighter Wallet (@stellar/freighter-api v6+)
  async connectFreighter() {
    try {
      const isAvailable = await this.isFreighterAvailable();
      if (!isAvailable) {
        return {
          success: false,
          error: 'Freighter wallet extension not detected. Install Freighter or use 1-Click Instant Testnet Sandbox.'
        };
      }

      const accessRes = await requestFreighterAccess();
      if (accessRes?.error) {
        return {
          success: false,
          error: accessRes.error.message || 'Freighter access denied by user.'
        };
      }

      let publicKey = accessRes?.address;
      if (!publicKey) {
        const addrRes = await getFreighterAddress();
        publicKey = addrRes?.address;
      }

      if (!publicKey || !StellarSdk.StrKey.isValidEd25519PublicKey(publicKey)) {
        return {
          success: false,
          error: 'No valid Stellar public key returned from Freighter.'
        };
      }

      this.walletType = 'freighter';
      this.publicKey = publicKey;
      this.secretKey = null;

      let networkName = 'TESTNET';
      try {
        const netDetails = await getFreighterNetworkDetails();
        if (netDetails?.network) {
          networkName = netDetails.network;
        }
        if (netDetails?.networkPassphrase) {
          this.networkPassphrase = netDetails.networkPassphrase;
        }
      } catch (e) {
        this.networkPassphrase = StellarSdk.Networks.TESTNET;
      }

      this.network = networkName;

      const balances = await this.getAccountBalance(this.publicKey);

      localStorage.setItem('kpay_wallet_type', 'freighter');

      return {
        success: true,
        address: this.publicKey,
        balance: `${balances.XLM} XLM`,
        balances,
        network: `Stellar ${networkName}`,
        walletType: 'Freighter'
      };
    } catch (error) {
      console.error('Freighter connection error:', error);
      return {
        success: false,
        error: error.message || 'Failed to connect Freighter wallet'
      };
    }
  }

  // 1-Click Instant Testnet Wallet (generates & funds a real Stellar Testnet keypair via Friendbot)
  async connectInstantTestnetWallet(existingSecret = null) {
    try {
      let keypair;
      if (existingSecret) {
        try {
          keypair = StellarSdk.Keypair.fromSecret(existingSecret);
        } catch (e) {
          keypair = StellarSdk.Keypair.random();
        }
      } else {
        const savedSecret = localStorage.getItem('kpay_stellar_secret');
        if (savedSecret) {
          try {
            keypair = StellarSdk.Keypair.fromSecret(savedSecret);
          } catch (e) {
            keypair = StellarSdk.Keypair.random();
          }
        } else {
          keypair = StellarSdk.Keypair.random();
        }
      }

      this.walletType = 'testnet_keypair';
      this.publicKey = keypair.publicKey();
      this.secretKey = keypair.secret();
      this.network = 'TESTNET';
      this.networkPassphrase = StellarSdk.Networks.TESTNET;

      localStorage.setItem('kpay_stellar_secret', this.secretKey);
      localStorage.setItem('kpay_stellar_public', this.publicKey);

      let balance = '0.0000';
      let balances = { XLM: '0.0000', USDC: '0.0000', EURC: '0.0000' };
      try {
        balances = await this.getAccountBalance(this.publicKey);
        if (parseFloat(balances.XLM) <= 0) {
          const funded = await this.fundWithFriendbot(this.publicKey);
          if (funded) {
            balances = await this.getAccountBalance(this.publicKey);
          }
        }
        balance = balances.XLM || '0.0000';
      } catch (e) {
        const funded = await this.fundWithFriendbot(this.publicKey);
        if (funded) {
          balances = await this.getAccountBalance(this.publicKey);
          balance = balances.XLM || '0.0000';
        }
      }

      localStorage.setItem('kpay_wallet_type', 'sandbox');

      return {
        success: true,
        address: this.publicKey,
        secretKey: this.secretKey,
        balance: `${balance} XLM`,
        balances,
        network: 'Stellar Testnet',
        walletType: 'Testnet Sandbox'
      };
    } catch (error) {
      console.error('Instant testnet wallet error:', error);
      return {
        success: false,
        error: error.message || 'Failed to generate instant testnet wallet'
      };
    }
  }

  // Link any existing Stellar Public Key (G...) directly (watch/read or Freighter signing)
  async connectPublicKey(rawAddress = null) {
    try {
      const address = (rawAddress || localStorage.getItem('kpay_linked_address') || '').trim();
      if (!address || !StellarSdk.StrKey.isValidEd25519PublicKey(address)) {
        return {
          success: false,
          error: 'Please enter a valid 56-character Stellar Public Key starting with "G".'
        };
      }

      this.walletType = 'linked';
      this.publicKey = address;
      this.secretKey = null;
      this.network = 'TESTNET';
      this.networkPassphrase = StellarSdk.Networks.TESTNET;

      localStorage.setItem('kpay_wallet_type', 'linked');
      localStorage.setItem('kpay_linked_address', address);

      const balances = await this.getAccountBalance(address);
      return {
        success: true,
        address: this.publicKey,
        balance: `${balances.XLM || '0.0000'} XLM`,
        balances,
        network: 'Stellar Testnet',
        walletType: 'Linked Account'
      };
    } catch (error) {
      return {
        success: false,
        error: error.message || 'Failed to load Stellar account from Horizon.'
      };
    }
  }

  // Request Friendbot testnet funds
  async fundWithFriendbot(publicKey) {
    try {
      const response = await fetch(`https://friendbot.stellar.org?addr=${encodeURIComponent(publicKey)}`);
      return response.ok;
    } catch (e) {
      console.warn('Friendbot error:', e);
      return false;
    }
  }

  // Check if xBull extension is available
  isXBullAvailable() {
    return typeof window !== 'undefined' && !!window.xBullSDK;
  }

  // Connect via xBull Wallet browser extension
  async connectXBull() {
    try {
      if (!this.isXBullAvailable()) {
        return {
          success: false,
          error: 'xBull wallet extension not detected. Install xBull from xbull.app or select another wallet.'
        };
      }

      await window.xBullSDK.connect({
        canRequestPublicKey: true,
        canRequestSign: true
      });
      const publicKey = await window.xBullSDK.getPublicKey();
      if (!publicKey || !StellarSdk.StrKey.isValidEd25519PublicKey(publicKey)) {
        return {
          success: false,
          error: 'No valid Stellar public key returned from xBull.'
        };
      }

      this.walletType = 'xbull';
      this.publicKey = publicKey;
      this.secretKey = null;
      this.network = 'TESTNET';
      this.networkPassphrase = StellarSdk.Networks.TESTNET;
      localStorage.setItem('kpay_wallet_type', 'xbull');

      const balances = await this.getAccountBalance(this.publicKey);
      return {
        success: true,
        address: this.publicKey,
        balance: `${balances.XLM} XLM`,
        balances,
        network: 'Stellar Testnet',
        walletType: 'xBull'
      };
    } catch (error) {
      return {
        success: false,
        error: error.message || 'Failed to connect xBull wallet.'
      };
    }
  }

  // Connect via Albedo Web/Mobile Cryptographic Signer (no browser extension required)
  async connectAlbedo() {
    try {
      const res = await albedo.publicKey({
        token: `kpay-${Date.now()}`
      });
      const publicKey = res?.pubkey;
      if (!publicKey || !StellarSdk.StrKey.isValidEd25519PublicKey(publicKey)) {
        return {
          success: false,
          error: 'No valid Stellar public key returned from Albedo.'
        };
      }

      this.walletType = 'albedo';
      this.publicKey = publicKey;
      this.secretKey = null;
      this.network = 'TESTNET';
      this.networkPassphrase = StellarSdk.Networks.TESTNET;
      localStorage.setItem('kpay_wallet_type', 'albedo');

      const balances = await this.getAccountBalance(this.publicKey);
      return {
        success: true,
        address: this.publicKey,
        balance: `${balances.XLM} XLM`,
        balances,
        network: 'Stellar Testnet',
        walletType: 'Albedo'
      };
    } catch (error) {
      return {
        success: false,
        error: error?.message || 'Albedo authentication cancelled or failed.'
      };
    }
  }

  // Primary Connect Method — strictly honors user selection (never silently creates a fake wallet)
  async connectWallet(preferType = 'freighter', customAddress = null) {
    if (preferType === 'instant' || preferType === 'sandbox') {
      return this.connectInstantTestnetWallet();
    }

    if (preferType === 'linked') {
      return this.connectPublicKey(customAddress);
    }

    if (preferType === 'xbull') {
      return this.connectXBull();
    }

    if (preferType === 'albedo') {
      return this.connectAlbedo();
    }

    if (preferType === 'freighter') {
      return this.connectFreighter();
    }

    return { success: false, error: 'Please select a wallet provider.' };
  }

  // Fetch multi-asset balances from Stellar Horizon
  async getAccountBalance(publicKey) {
    try {
      const account = await this.server.loadAccount(publicKey);
      const balances = { XLM: '0.0000' };
      for (const b of account.balances) {
        if (b.asset_type === 'native') {
          balances.XLM = parseFloat(b.balance).toFixed(4);
        } else if (b.asset_code) {
          balances[b.asset_code] = parseFloat(b.balance).toFixed(4);
        }
      }
      return balances;
    } catch (e) {
      return { XLM: '0.0000' };
    }
  }

  // Backward-compatible string balance getter
  async getBalance(publicKey) {
    const balances = await this.getAccountBalance(publicKey);
    return balances.XLM || '0.0000';
  }

  // Get live Stellar fee stats (in stroops)
  async getGasPrice() {
    try {
      const res = await fetch(`${this.horizonUrl}/fee_stats`);
      if (res.ok) {
        const data = await res.json();
        const base = parseInt(data.last_ledger_base_fee, 10) || 100;
        return {
          current: base,
          average: parseInt(data.mode_accepted_fee, 10) || 100,
          fast: parseInt(data.p90_accepted_fee, 10) || 120,
          slow: parseInt(data.min_accepted_fee, 10) || 100,
          unit: 'Stroops'
        };
      }
    } catch (e) {}
    return {
      current: 100,
      average: 100,
      fast: 120,
      slow: 100,
      unit: 'Stroops'
    };
  }

  // Get live Stellar ledger network stats
  async getNetworkStats() {
    try {
      const res = await fetch(`${this.horizonUrl}/ledgers?order=desc&limit=1`);
      if (res.ok) {
        const data = await res.json();
        const latest = data._embedded?.records?.[0];
        if (latest) {
          return {
            pendingTransactions: latest.successful_transaction_count || 0,
            baseFee: latest.base_fee_in_stroops || 100,
            lastBlock: latest.sequence,
            avgCloseTime: '5.0s',
            gasLimit: latest.max_tx_set_size || 1000
          };
        }
      }
    } catch (e) {}
    return {
      pendingTransactions: 0,
      baseFee: 100,
      lastBlock: 0,
      avgCloseTime: '5.0s',
      gasLimit: 1000
    };
  }

  // Fetch real-time market prices & 24h change (CoinGecko public API)
  async getMarketData() {
    try {
      const res = await fetch(
        'https://api.coingecko.com/api/v3/simple/price?ids=stellar,usd-coin,euro-coin&vs_currencies=usd&include_24hr_change=true'
      );
      if (res.ok) {
        const data = await res.json();
        return {
          success: true,
          xlmUsd: data.stellar?.usd ?? null,
          xlmChange24h: data.stellar?.usd_24h_change ?? null,
          usdcUsd: data['usd-coin']?.usd ?? 1.0,
          usdcChange24h: data['usd-coin']?.usd_24h_change ?? 0,
          eurcUsd: data['euro-coin']?.usd ?? null,
          eurcChange24h: data['euro-coin']?.usd_24h_change ?? null,
          updatedAt: new Date().toISOString()
        };
      }
    } catch (e) {}
    return {
      success: false,
      xlmUsd: null,
      xlmChange24h: null,
      usdcUsd: 1.0,
      usdcChange24h: null,
      eurcUsd: null,
      eurcChange24h: null,
      updatedAt: null
    };
  }

  // Query live SDEX orderbook paths on Stellar Horizon
  async findPaymentPaths(sourceAssetCode = 'XLM', destAssetCode = 'USDC', destAmount = '10') {
    try {
      const destAsset = TESTNET_ASSETS[destAssetCode] || TESTNET_ASSETS.XLM;
      const srcAsset = TESTNET_ASSETS[sourceAssetCode] || TESTNET_ASSETS.XLM;

      const destParams = destAsset.isNative()
        ? 'destination_asset_type=native'
        : `destination_asset_type=credit_alphanum4&destination_asset_code=${destAsset.getCode()}&destination_asset_issuer=${destAsset.getIssuer()}`;

      const srcParam = srcAsset.isNative()
        ? 'native'
        : `${srcAsset.getCode()}:${srcAsset.getIssuer()}`;

      const url = `${this.horizonUrl}/paths/strict-receive?destination_amount=${encodeURIComponent(destAmount)}&${destParams}&source_assets=${encodeURIComponent(srcParam)}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        const records = data._embedded?.records || [];
        if (records.length > 0) {
          const parsedAmt = parseFloat(destAmount) || 1;
          return {
            success: true,
            hasLiveLiquidity: true,
            sourceAmount: records[0].source_amount,
            path: records[0].path || [],
            estimatedRate: (parseFloat(records[0].source_amount) / parsedAmt).toFixed(4),
            route: `${sourceAssetCode} ➔ Live SDEX (${records[0].path.length} hops) ➔ ${destAssetCode}`
          };
        }
      }
    } catch (e) {}
    return {
      success: true,
      hasLiveLiquidity: false,
      sourceAmount: null,
      path: [],
      estimatedRate: null,
      route: `${sourceAssetCode} ➔ Live SDEX lookup unavailable ➔ ${destAssetCode}`
    };
  }

  // Ensure sender account is loaded (auto-fund Sandbox account if needed)
  async ensureSourceAccount() {
    if (!this.publicKey) {
      throw new Error('No Stellar wallet connected. Connect Freighter or Launch 1-Click Sandbox first.');
    }

    try {
      return await this.server.loadAccount(this.publicKey);
    } catch (err) {
      if (this.walletType === 'testnet_keypair') {
        const funded = await this.fundWithFriendbot(this.publicKey);
        if (funded) {
          return await this.server.loadAccount(this.publicKey);
        }
      }
      throw new Error('Sender account is not yet funded on Stellar Testnet.');
    }
  }

  // Sign & submit a built Stellar Transaction via Freighter or Sandbox Keypair
  async signAndSubmitTransaction(transaction) {
    if (this.walletType === 'freighter') {
      const signed = await signFreighterTx(transaction.toXDR(), {
        networkPassphrase: this.networkPassphrase,
        address: this.publicKey
      });
      if (signed?.error) {
        throw new Error(signed.error.message || 'Freighter signature cancelled or failed.');
      }
      const signedTx = StellarSdk.TransactionBuilder.fromXDR(signed.signedTxXdr, this.networkPassphrase);
      return await this.server.submitTransaction(signedTx);
    }

    if (this.walletType === 'xbull' && this.isXBullAvailable()) {
      const signedXdr = await window.xBullSDK.sign({
        xdr: transaction.toXDR(),
        network: this.networkPassphrase
      });
      const signedTx = StellarSdk.TransactionBuilder.fromXDR(signedXdr, this.networkPassphrase);
      return await this.server.submitTransaction(signedTx);
    }

    if (this.walletType === 'albedo') {
      const signed = await albedo.tx({
        xdr: transaction.toXDR(),
        network: 'testnet',
        pubkey: this.publicKey
      });
      if (!signed?.signed_envelope_xdr) {
        throw new Error('Albedo signature cancelled or failed.');
      }
      const signedTx = StellarSdk.TransactionBuilder.fromXDR(signed.signed_envelope_xdr, this.networkPassphrase);
      return await this.server.submitTransaction(signedTx);
    }

    if (this.walletType === 'testnet_keypair' && this.secretKey) {
      const keypair = StellarSdk.Keypair.fromSecret(this.secretKey);
      transaction.sign(keypair);
      return await this.server.submitTransaction(transaction);
    }

    if (this.walletType === 'linked') {
      throw new Error('Linked public-key accounts cannot sign transactions directly. Connect Freighter or launch Testnet Sandbox to sign and submit.');
    }

    throw new Error('Active wallet cannot sign transactions.');
  }

  // Build, sign, and submit a REAL verifiable transaction on Stellar Testnet
  async executeOnChainIntent(intentData) {
    if (!this.publicKey) {
      const savedType = localStorage.getItem('kpay_wallet_type');
      const savedSecret = localStorage.getItem('kpay_stellar_secret');
      if (savedType === 'sandbox' && savedSecret) {
        await this.connectInstantTestnetWallet(savedSecret);
      } else {
        throw new Error('Please connect Freighter or Launch 1-Click Sandbox before executing on-chain.');
      }
    }

    const receiver = intentData.receiver;
    if (!receiver || !StellarSdk.StrKey.isValidEd25519PublicKey(receiver)) {
      throw new Error('Invalid Stellar destination address (must be a valid G... public key).');
    }

    const numericAmount = parseFloat(intentData.amount);
    if (!numericAmount || numericAmount <= 0) {
      throw new Error('Payment amount must be greater than zero.');
    }
    const formattedAmount = numericAmount.toFixed(7);

    const sourceAccount = await this.ensureSourceAccount();

    // Check if receiver account exists on Testnet Horizon
    let receiverAccount = null;
    try {
      receiverAccount = await this.server.loadAccount(receiver);
    } catch (e) {
      receiverAccount = null;
    }

    const feeStats = await this.getGasPrice();
    const baseFee = Math.max(parseInt(StellarSdk.BASE_FEE, 10) || 100, feeStats.current || 100);

    // Honor max stroop fee condition if user set a fee-gated intent
    if (intentData.conditionType === 'fee' && intentData.conditionValue) {
      const maxAllowed = parseInt(intentData.conditionValue, 10);
      if (maxAllowed > 0 && baseFee > maxAllowed) {
        throw new Error(`Current Stellar base fee (${baseFee} stroops) exceeds your limit (${maxAllowed} stroops).`);
      }
    }

    const txBuilder = new StellarSdk.TransactionBuilder(sourceAccount, {
      fee: String(baseFee),
      networkPassphrase: this.networkPassphrase
    });

    let operationType = 'payment';

    // 1. Stellar Claimable Balance Escrow (used explicitly OR safely when recipient is unfunded)
    if (intentData.isClaimableBalance || !receiverAccount) {
      const reclaimDays = parseInt(intentData.reclaimDays, 10) || 30;
      const reclaimSeconds = String(reclaimDays * 86400);

      const receiverClaimant = new StellarSdk.Claimant(
        receiver,
        StellarSdk.Claimant.predicateUnconditional()
      );
      const senderReclaimClaimant = new StellarSdk.Claimant(
        this.publicKey,
        StellarSdk.Claimant.predicateNot(
          StellarSdk.Claimant.predicateBeforeRelativeTime(reclaimSeconds)
        )
      );

      txBuilder.addOperation(
        StellarSdk.Operation.createClaimableBalance({
          asset: StellarSdk.Asset.native(),
          amount: formattedAmount,
          claimants: [receiverClaimant, senderReclaimClaimant]
        })
      );
      operationType = 'create_claimable_balance';
    } else if (
      intentData.isPathPayment &&
      intentData.destToken &&
      intentData.destToken !== (intentData.token || 'XLM')
    ) {
      // 2. Check if recipient trusts the destination asset on Testnet for real SDEX Path Payment
      const destAsset = TESTNET_ASSETS[intentData.destToken];
      const receiverTrustsDest =
        destAsset &&
        !destAsset.isNative() &&
        receiverAccount.balances.some(
          (b) => b.asset_code === destAsset.getCode() && b.asset_issuer === destAsset.getIssuer()
        );

      if (receiverTrustsDest) {
        const pathLookup = await this.findPaymentPaths(
          intentData.token || 'XLM',
          intentData.destToken,
          formattedAmount
        );
        if (pathLookup.hasLiveLiquidity) {
          const maxSend = (parseFloat(pathLookup.sourceAmount) * 1.05).toFixed(7);
          txBuilder.addOperation(
            StellarSdk.Operation.pathPaymentStrictReceive({
              sendAsset: StellarSdk.Asset.native(),
              sendMax: maxSend,
              destination: receiver,
              destAsset,
              destAmount: formattedAmount,
              path: []
            })
          );
          operationType = 'path_payment_strict_receive';
        }
      }

      // If destination has no Testnet trustline or no active SDEX orderbook pair, settle native XLM directly
      if (operationType === 'payment') {
        txBuilder.addOperation(
          StellarSdk.Operation.payment({
            destination: receiver,
            asset: StellarSdk.Asset.native(),
            amount: formattedAmount
          })
        );
        operationType = 'payment';
      }
    } else {
      // 3. Direct Stellar Payment
      txBuilder.addOperation(
        StellarSdk.Operation.payment({
          destination: receiver,
          asset: StellarSdk.Asset.native(),
          amount: formattedAmount
        })
      );
      operationType = 'payment';
    }

    const shortId = (intentData.id || `kpay-${Date.now()}`).slice(-16);
    txBuilder.addMemo(StellarSdk.Memo.text(`KPay:${shortId}`));

    const transaction = txBuilder.setTimeout(60).build();
    const result = await this.signAndSubmitTransaction(transaction);

    return {
      success: true,
      intentId: intentData.id,
      transactionHash: result.hash,
      ledger: result.ledger,
      onChain: true,
      operationType,
      executedAt: new Date().toISOString(),
      gasUsed: `${baseFee} Stroops (${(baseFee / 10000000).toFixed(7)} XLM)`,
      explorerUrl: `https://stellar.expert/explorer/testnet/tx/${result.hash}`
    };
  }

  // Register declarative payment intent (pending execution until conditions & trigger)
  async createPaymentIntent(intentData) {
    const intentId = `kpay-${Date.now()}`;
    return {
      success: true,
      intentId,
      transactionHash: null,
      gasUsed: '100 Stroops (0.00001 XLM)',
      isPathPayment: !!intentData.isPathPayment,
      isClaimableBalance: !!intentData.isClaimableBalance,
      status: 'pending'
    };
  }

  // Execute an intent on-chain on Stellar Testnet
  async executeIntent(intentOrId) {
    if (typeof intentOrId === 'object' && intentOrId !== null) {
      return await this.executeOnChainIntent(intentOrId);
    }
    throw new Error('Full intent object is required to submit a signed Stellar Testnet transaction.');
  }

  // Cancel a pending off-chain intent (no fake tx hash emitted)
  async cancelIntent(intentId) {
    return {
      success: true,
      intentId,
      transactionHash: null,
      cancelledAt: new Date().toISOString(),
      gasUsed: '0 Stroops (Cancelled pre-settlement)'
    };
  }

  // Get user intents from backend API
  async getUserIntents(address) {
    try {
      const response = await fetch(`/api/intents/user/${address || ''}`);
      if (response.ok) {
        const data = await response.json();
        return {
          success: true,
          intents: data.intents || []
        };
      }
    } catch (e) {}

    return {
      success: true,
      intents: []
    };
  }

  disconnect() {
    this.walletType = null;
    this.publicKey = null;
    this.secretKey = null;
    localStorage.removeItem('kpay_wallet_type');
    localStorage.removeItem('kpay_linked_address');
    localStorage.removeItem('kpay_stellar_secret');
    localStorage.removeItem('kpay_stellar_public');
    localStorage.removeItem('kpay-connected');
  }

  isMockMode() {
    return false;
  }

  isContractInitialized() {
    return true;
  }
}

export default new StellarService();
