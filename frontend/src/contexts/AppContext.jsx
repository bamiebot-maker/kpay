import React, { createContext, useReducer, useEffect, useCallback } from 'react';
import stellarService from '../services/stellarService';
import firebaseService from '../services/firebaseService';

const AppContext = createContext();

// Stellar Networks Configuration
const STELLAR_NETWORKS = {
  testnet: {
    name: 'Stellar Testnet',
    horizonUrl: 'https://horizon-testnet.stellar.org',
    explorer: 'https://stellar.expert/explorer/testnet'
  },
  public: {
    name: 'Stellar Public Network',
    horizonUrl: 'https://horizon.stellar.org',
    explorer: 'https://stellar.expert/explorer/public'
  }
};

const initialState = {
  user: {
    address: null,
    balance: '0 XLM',
    balances: { XLM: '0.0000', USDC: '0.0000', EURC: '0.0000' },
    network: 'Stellar Testnet',
    walletType: null,
    secretKey: null
  },
  analytics: {
    totalIntents: 0,
    executedIntents: 0,
    cancelledIntents: 0,
    totalVolume: 0,
    averageConfidence: 0,
    gasSaved: '0 Stroops'
  },
  marketData: {
    xlmUsd: null,
    xlmChange24h: null,
    usdcUsd: 1.0,
    usdcChange24h: 0,
    eurcUsd: null,
    eurcChange24h: null,
    updatedAt: null
  },
  recentIntents: [],
  networkStats: {
    gasPrice: {
      current: 100,
      average: 100,
      fast: 100,
      slow: 100,
      unit: 'Stroops'
    },
    pendingTransactions: 0,
    lastBlock: 0,
    ledgerCloseTime: '5.0s'
  },
  isConnected: false,
  isContractInitialized: true,
  contractAddress: 'CDNA7D5BA2POANAVGA4B6EMZYIGFCHCUFOZOOX2BNPWP5SAOY6JBHFDC',
  loading: {
    userIntents: false,
    networkStats: false,
    funding: false
  }
};

function appReducer(state, action) {
  switch (action.type) {
    case 'SET_USER':
      return {
        ...state,
        user: { ...state.user, ...action.payload },
        isConnected: !!action.payload.address
      };
    
    case 'ADD_INTENT': {
      const newIntents = [action.payload, ...state.recentIntents];
      return {
        ...state,
        recentIntents: newIntents,
        analytics: {
          ...state.analytics,
          totalIntents: state.analytics.totalIntents + 1,
          totalVolume: state.analytics.totalVolume + parseFloat(action.payload.amount || 0)
        }
      };
    }
    
    case 'UPDATE_INTENT': {
      const updatedIntents = state.recentIntents.map(intent =>
        intent.id === action.payload.id ? { ...intent, ...action.payload } : intent
      );
      
      const executedIntents = updatedIntents.filter(i => i.status === 'executed').length;
      const cancelledIntents = updatedIntents.filter(i => i.status === 'cancelled').length;
      
      return {
        ...state,
        recentIntents: updatedIntents,
        analytics: {
          ...state.analytics,
          executedIntents,
          cancelledIntents
        }
      };
    }
    
    case 'SET_NETWORK_STATS':
      return {
        ...state,
        networkStats: { ...state.networkStats, ...action.payload }
      };

    case 'SET_MARKET_DATA':
      return {
        ...state,
        marketData: { ...state.marketData, ...action.payload }
      };
    
    case 'SET_INTENTS':
      return {
        ...state,
        recentIntents: action.payload
      };
    
    case 'SET_ANALYTICS':
      return {
        ...state,
        analytics: { ...state.analytics, ...action.payload }
      };
    
    case 'SET_LOADING':
      return {
        ...state,
        loading: { ...state.loading, ...action.payload }
      };
    
    case 'DISCONNECT_WALLET':
      return {
        ...initialState,
        networkStats: state.networkStats,
        marketData: state.marketData,
        recentIntents: [],
        isConnected: false,
        user: {
          address: null,
          balance: '0 XLM',
          balances: { XLM: '0.0000', USDC: '0.0000', EURC: '0.0000' },
          network: 'Stellar Testnet',
          walletType: null,
          secretKey: null
        }
      };
    
    default:
      return state;
  }
}

export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(appReducer, initialState);
  const [isWalletModalOpen, setIsWalletModalOpen] = React.useState(false);
  const [isOnline, setIsOnline] = React.useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [horizonReachable, setHorizonReachable] = React.useState(true);

  const openWalletModal = useCallback(() => setIsWalletModalOpen(true), []);
  const closeWalletModal = useCallback(() => setIsWalletModalOpen(false), []);

  // Load live Stellar network stats & real-time market data
  const loadNetworkStats = useCallback(async () => {
    try {
      const [gasPrice, networkStats, marketData] = await Promise.all([
        stellarService.getGasPrice(),
        stellarService.getNetworkStats(),
        stellarService.getMarketData()
      ]);
      
      dispatch({
        type: 'SET_NETWORK_STATS',
        payload: {
          gasPrice,
          pendingTransactions: networkStats.pendingTransactions,
          lastBlock: networkStats.lastBlock,
          ledgerCloseTime: networkStats.ledgerCloseTime || '5.0s'
        }
      });

      if (marketData && marketData.xlmUsd !== null) {
        dispatch({
          type: 'SET_MARKET_DATA',
          payload: marketData
        });
      }
    } catch (error) {
      console.warn('Network stats loading notice:', error);
    }
  }, []);

  // Load multi-asset balances from Stellar Horizon
  const refreshAccountBalance = useCallback(async (address = state.user.address) => {
    if (!address) return;
    try {
      const balances = await stellarService.getAccountBalance(address);
      if (balances) {
        dispatch({
          type: 'SET_USER',
          payload: {
            balance: `${balances.XLM || '0.0000'} XLM`,
            balances: {
              XLM: balances.XLM || '0.0000',
              USDC: balances.USDC || '0.0000',
              EURC: balances.EURC || '0.0000',
              ...balances
            }
          }
        });
      }
    } catch (e) {
      console.warn('Balance refresh error:', e);
    }
  }, [state.user.address]);

  // Load real user intents and analytics from backend (only when connected)
  const loadUserIntents = useCallback(async (address = state.user.address) => {
    if (!address) {
      dispatch({ type: 'SET_INTENTS', payload: [] });
      return;
    }
    try {
      const [intentsRes, analyticsRes] = await Promise.all([
        fetch(`/api/intents/user/${address}`),
        fetch('/api/intents/analytics/overview')
      ]);

      if (intentsRes.ok) {
        const intentsData = await intentsRes.json();
        if (intentsData.success && intentsData.intents) {
          dispatch({ type: 'SET_INTENTS', payload: intentsData.intents });
        }
      }

      if (analyticsRes.ok) {
        const analyticsData = await analyticsRes.json();
        if (analyticsData.success && analyticsData.analytics) {
          dispatch({ type: 'SET_ANALYTICS', payload: analyticsData.analytics });
        }
      }
    } catch (e) {
      // Backend polling notice
    }
  }, [state.user.address]);

  // Connect Stellar wallet
  const connectWallet = useCallback(async (preferType = 'freighter', customAddress = null) => {
    try {
      dispatch({ type: 'SET_LOADING', payload: { wallet: true } });
      const result = await stellarService.connectWallet(preferType, customAddress);
      
      if (result.success) {
        dispatch({
          type: 'SET_USER',
          payload: {
            address: result.address,
            balance: result.balance,
            balances: result.balances || { XLM: parseFloat(result.balance || 0).toFixed(4), USDC: '0.0000', EURC: '0.0000' },
            network: result.network,
            walletType: result.walletType,
            secretKey: result.secretKey || null
          }
        });
        
        localStorage.setItem('kpay-connected', 'true');
        loadNetworkStats();
        loadUserIntents(result.address);
        return result;
      } else {
        return result;
      }
    } catch (error) {
      console.error('Wallet connection error:', error);
      return { success: false, error: error.message };
    } finally {
      dispatch({ type: 'SET_LOADING', payload: { wallet: false } });
    }
  }, [loadNetworkStats, loadUserIntents]);

  // Request testnet funds via Stellar Friendbot
  const fundWithFriendbot = async () => {
    if (!state.user.address) return;
    try {
      dispatch({ type: 'SET_LOADING', payload: { funding: true } });
      const res = await stellarService.fundWithFriendbot(state.user.address);
      await refreshAccountBalance();
      dispatch({ type: 'SET_LOADING', payload: { funding: false } });
      return res;
    } catch (e) {
      dispatch({ type: 'SET_LOADING', payload: { funding: false } });
      return { success: false, error: e.message };
    }
  };

  // Create payment intent
  const createIntent = async (intentData) => {
    try {
      // First try sending to backend API
      let backendSaved = false;
      try {
        const response = await fetch('/api/intents/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...intentData,
            sender: state.user.address
          })
        });
        if (response.ok) {
          const apiData = await response.json();
          if (apiData.success && apiData.intent) {
            dispatch({ type: 'ADD_INTENT', payload: apiData.intent });
            firebaseService.saveIntent(apiData.intent);
            backendSaved = true;
            return { success: true, intent: apiData.intent };
          }
        }
      } catch (e) {
        // Fallback to local Stellar service
      }

      if (!backendSaved) {
        const result = await stellarService.createPaymentIntent(intentData);
        if (result.success) {
          const newIntent = {
            id: result.intentId,
            sender: state.user.address || 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5',
            receiver: intentData.receiver,
            amount: intentData.amount,
            token: intentData.token || 'XLM',
            destToken: intentData.destToken || intentData.token || 'XLM',
            isPathPayment: !!intentData.isPathPayment,
            isClaimableBalance: !!intentData.isClaimableBalance,
            reclaimDays: intentData.reclaimDays || '30',
            conditionType: intentData.conditionType,
            conditionValue: intentData.conditionValue,
            status: 'pending',
            onChain: false,
            createdAt: new Date().toISOString(),
            transactionHash: null,
            feeStroops: String(state.networkStats?.gasPrice?.current || 100),
            swarmAnalysis: intentData.swarmAnalysis || {
              confidence: 92,
              reason: `Stellar base fee ${state.networkStats?.gasPrice?.current || 100} stroops (~0.00001 XLM)`
            }
          };
          
          dispatch({ type: 'ADD_INTENT', payload: newIntent });
          firebaseService.saveIntent(newIntent);
          return { success: true, intent: newIntent };
        }
      }
    } catch (error) {
      console.error('Error creating intent:', error);
      return { success: false, error: error.message };
    }
  };

  // Execute intent on real Stellar Testnet first, then persist verified hash to backend & Firestore
  const executeIntent = async (intentId) => {
    try {
      const targetIntent = state.recentIntents.find((i) => i.id === intentId);
      if (!targetIntent) {
        return { success: false, error: 'Intent not found in active queue.' };
      }

      // 1. Build, sign (Freighter or Sandbox Keypair), and submit real tx to Stellar Testnet
      const onChainResult = await stellarService.executeOnChainIntent(targetIntent);
      if (!onChainResult.success || !onChainResult.transactionHash) {
        return { success: false, error: onChainResult.error || 'On-chain Stellar execution failed.' };
      }

      const updates = {
        status: 'executed',
        executedAt: onChainResult.executedAt || new Date().toISOString(),
        transactionHash: onChainResult.transactionHash,
        ledger: onChainResult.ledger || null,
        onChain: true,
        operationType: onChainResult.operationType || 'payment',
        explorerUrl: onChainResult.explorerUrl
      };

      // 2. Notify backend API with verified on-chain hash (best-effort)
      try {
        await fetch(`/api/intents/execute/${intentId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updates)
        });
      } catch (e) {
        // Backend optional in pure static hosting mode
      }

      // 3. Update local state & Firestore real-time store
      dispatch({
        type: 'UPDATE_INTENT',
        payload: { id: intentId, ...updates }
      });
      await firebaseService.updateIntent(intentId, updates);
      refreshAccountBalance();

      return {
        ...onChainResult,
        intent: { ...targetIntent, ...updates }
      };
    } catch (error) {
      console.error('Execute intent error:', error);
      return { success: false, error: error.message || 'Stellar Testnet execution failed' };
    }
  };

  // Cancel intent
  const cancelIntent = async (intentId) => {
    try {
      // Try backend
      try {
        const response = await fetch(`/api/intents/cancel/${intentId}`, {
          method: 'POST'
        });
        if (response.ok) {
          const data = await response.json();
          if (data.success) {
            const updates = {
              status: 'cancelled',
              cancelledAt: new Date().toISOString()
            };
            dispatch({
              type: 'UPDATE_INTENT',
              payload: { id: intentId, ...updates }
            });
            firebaseService.updateIntent(intentId, updates);
            return data;
          }
        }
      } catch (e) {}

      const result = await stellarService.cancelIntent(intentId);
      if (result.success) {
        const updates = {
          status: 'cancelled',
          cancelledAt: result.cancelledAt
        };
        dispatch({
          type: 'UPDATE_INTENT',
          payload: { id: intentId, ...updates }
        });
        firebaseService.updateIntent(intentId, updates);
        return result;
      }
      return { success: false, error: 'Cancel failed' };
    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  // Disconnect
  const disconnectWallet = () => {
    stellarService.disconnect();
    localStorage.removeItem('kpay-connected');
    dispatch({ type: 'DISCONNECT_WALLET' });
  };

  // Stellar Expert Explorer URL helper
  const getExplorerUrl = (hash, type = 'tx') => {
    return `https://stellar.expert/explorer/testnet/${type}/${hash}`;
  };

  // Browser online/offline & Horizon health tracking
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    let cancelled = false;
    const checkHorizon = async () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        if (!cancelled) setHorizonReachable(false);
        return;
      }
      try {
        const res = await fetch(`${STELLAR_NETWORKS.testnet.horizonUrl}/`, { method: 'GET' });
        if (!cancelled) setHorizonReachable(res.ok);
      } catch {
        if (!cancelled) setHorizonReachable(false);
      }
    };

    checkHorizon();
    const healthTimer = setInterval(checkHorizon, 30000);
    return () => {
      cancelled = true;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(healthTimer);
    };
  }, []);

  // Network telemetry polling
  useEffect(() => {
    loadNetworkStats();
    const interval = setInterval(() => {
      loadNetworkStats();
    }, 15000);

    return () => clearInterval(interval);
  }, [loadNetworkStats]);

  // Wallet-scoped Firestore subscription & Horizon balance polling
  useEffect(() => {
    if (!state.isConnected || !state.user.address) {
      dispatch({ type: 'SET_INTENTS', payload: [] });
      dispatch({
        type: 'SET_ANALYTICS',
        payload: { totalIntents: 0, executedIntents: 0, cancelledIntents: 0, totalVolume: 0, averageConfidence: 0 }
      });
      return;
    }

    loadUserIntents(state.user.address);
    const unsubFirestore = firebaseService.subscribeToIntents(state.user.address, (realtimeIntents) => {
      if (Array.isArray(realtimeIntents)) {
        dispatch({ type: 'SET_INTENTS', payload: realtimeIntents });
        const executed = realtimeIntents.filter(i => i.status === 'executed').length;
        const cancelled = realtimeIntents.filter(i => i.status === 'cancelled').length;
        const totalVol = realtimeIntents.reduce((sum, i) => sum + (parseFloat(i.amount) || 0), 0);
        const withConfidence = realtimeIntents.filter(i => i.swarmAnalysis && i.swarmAnalysis.confidence);
        const avgConf = withConfidence.length > 0
          ? Math.round(withConfidence.reduce((s, i) => s + i.swarmAnalysis.confidence, 0) / withConfidence.length)
          : 0;
        dispatch({
          type: 'SET_ANALYTICS',
          payload: {
            totalIntents: realtimeIntents.length,
            executedIntents: executed,
            cancelledIntents: cancelled,
            totalVolume: totalVol,
            averageConfidence: avgConf
          }
        });
      }
    });

    const balanceInterval = setInterval(() => {
      refreshAccountBalance(state.user.address);
      loadUserIntents(state.user.address);
    }, 15000);

    return () => {
      if (unsubFirestore) unsubFirestore();
      clearInterval(balanceInterval);
    };
  }, [state.isConnected, state.user.address, refreshAccountBalance, loadUserIntents]);

  const value = {
    state,
    dispatch,
    isOnline,
    horizonReachable,
    isWalletModalOpen,
    openWalletModal,
    closeWalletModal,
    connectWallet,
    disconnectWallet,
    fundWithFriendbot,
    createIntent,
    executeIntent,
    cancelIntent,
    refreshAccountBalance,
    getExplorerUrl,
    networks: STELLAR_NETWORKS
  };

  return (
    <AppContext.Provider value={value}>
      {children}
    </AppContext.Provider>
  );
}

export { AppContext };
