import React, { createContext, useReducer, useEffect, useCallback } from 'react';
import stellarService from '../services/stellarService';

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
    network: 'Stellar Testnet',
    walletType: null,
    secretKey: null
  },
  analytics: {
    totalIntents: 2,
    executedIntents: 1,
    cancelledIntents: 0,
    totalVolume: 300,
    averageConfidence: 91,
    gasSaved: '42,000 Stroops (~0.0042 XLM)'
  },
  recentIntents: [
    {
      id: 'stellar-sample-1',
      sender: 'GD5J2HQNWQO7RXZVXY74H7M6J6P4J2Q235VAY7BQQM3K35N7XG7K6D4W',
      receiver: 'GCEZWKCA5VLDNRLN3RPRJMRZOX3Z6G5CHCGSNFHEYVXM3XOJMDS674JZ',
      amount: '250',
      token: 'XLM',
      conditionType: 'time',
      conditionValue: new Date(Date.now() - 3600000).toISOString(),
      status: 'executed',
      createdAt: new Date(Date.now() - 7200000).toISOString(),
      executedAt: new Date(Date.now() - 3600000).toISOString(),
      transactionHash: '5e7a9c148f3b20d75a3e14f826354b9d0e1a84f3c7d2b6e159a408c3d2e1b4f7',
      feeStroops: '100',
      swarmAnalysis: {
        confidence: 94,
        reason: 'Stellar base fee 100 stroops (0.00001 XLM)'
      }
    },
    {
      id: 'stellar-sample-2',
      sender: 'GD5J2HQNWQO7RXZVXY74H7M6J6P4J2Q235VAY7BQQM3K35N7XG7K6D4W',
      receiver: 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5',
      amount: '50',
      token: 'USDC',
      conditionType: 'fee',
      conditionValue: '120',
      status: 'pending',
      createdAt: new Date(Date.now() - 1800000).toISOString(),
      transactionHash: null,
      feeStroops: '100',
      swarmAnalysis: {
        confidence: 89,
        reason: 'Stellar ledger capacity <20% - optimal inclusion window'
      }
    }
  ],
  networkStats: {
    gasPrice: {
      current: 100,
      average: 100,
      fast: 120,
      slow: 100,
      unit: 'Stroops'
    },
    pendingTransactions: 56,
    lastBlock: 49839420,
    ledgerCloseTime: '5.0s'
  },
  isConnected: false,
  isContractInitialized: true,
  contractAddress: 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC',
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
        recentIntents: state.recentIntents,
        isConnected: false,
        user: {
          address: null,
          balance: '0 XLM',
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

  // Load live Stellar network stats from Horizon
  const loadNetworkStats = useCallback(async () => {
    try {
      const [gasPrice, networkStats] = await Promise.all([
        stellarService.getGasPrice(),
        stellarService.getNetworkStats()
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
    } catch (error) {
      console.warn('Network stats loading notice:', error);
    }
  }, []);

  // Load account balance from Horizon
  const refreshAccountBalance = useCallback(async (address = state.user.address) => {
    if (!address) return;
    try {
      const balances = await stellarService.getAccountBalance(address);
      if (balances.XLM) {
        dispatch({
          type: 'SET_USER',
          payload: { balance: `${balances.XLM} XLM` }
        });
      }
    } catch (e) {
      console.warn('Balance refresh error:', e);
    }
  }, [state.user.address]);

  // Connect Stellar wallet
  const connectWallet = useCallback(async (preferType = 'auto') => {
    try {
      dispatch({ type: 'SET_LOADING', payload: { wallet: true } });
      const result = await stellarService.connectWallet(preferType);
      
      if (result.success) {
        dispatch({
          type: 'SET_USER',
          payload: {
            address: result.address,
            balance: result.balance,
            network: result.network,
            walletType: result.walletType,
            secretKey: result.secretKey || null
          }
        });
        
        localStorage.setItem('kpay-connected', 'true');
        loadNetworkStats();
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
  }, [loadNetworkStats]);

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
      // First try sending to backend API if available
      let backendSaved = false;
      try {
        const response = await fetch('http://localhost:3001/api/intents/create', {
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
            conditionType: intentData.conditionType,
            conditionValue: intentData.conditionValue,
            status: 'pending',
            createdAt: new Date().toISOString(),
            transactionHash: result.transactionHash,
            feeStroops: '100',
            swarmAnalysis: intentData.swarmAnalysis || {
              confidence: Math.floor(Math.random() * 15) + 85,
              reason: 'Stellar base fee 100 stroops (~0.00001 XLM)'
            }
          };
          
          dispatch({ type: 'ADD_INTENT', payload: newIntent });
          return { success: true, intent: newIntent };
        }
      }
    } catch (error) {
      console.error('Error creating intent:', error);
      return { success: false, error: error.message };
    }
  };

  // Execute intent
  const executeIntent = async (intentId) => {
    try {
      // Try backend first
      try {
        const response = await fetch(`http://localhost:3001/api/intents/execute/${intentId}`, {
          method: 'POST'
        });
        if (response.ok) {
          const data = await response.json();
          if (data.success) {
            dispatch({
              type: 'UPDATE_INTENT',
              payload: {
                id: intentId,
                status: 'executed',
                executedAt: new Date().toISOString(),
                transactionHash: data.transactionHash
              }
            });
            refreshAccountBalance();
            return data;
          }
        }
      } catch (e) {
        // Fallback
      }

      // Local fallback
      const result = await stellarService.executeIntent(intentId);
      if (result.success) {
        dispatch({
          type: 'UPDATE_INTENT',
          payload: {
            id: intentId,
            status: 'executed',
            executedAt: result.executedAt,
            transactionHash: result.transactionHash
          }
        });
        refreshAccountBalance();
        return result;
      }
      return { success: false, error: 'Execution failed' };
    } catch (error) {
      console.error('Execute intent error:', error);
      return { success: false, error: error.message };
    }
  };

  // Cancel intent
  const cancelIntent = async (intentId) => {
    try {
      // Try backend
      try {
        const response = await fetch(`http://localhost:3001/api/intents/cancel/${intentId}`, {
          method: 'POST'
        });
        if (response.ok) {
          const data = await response.json();
          if (data.success) {
            dispatch({
              type: 'UPDATE_INTENT',
              payload: {
                id: intentId,
                status: 'cancelled',
                cancelledAt: new Date().toISOString()
              }
            });
            return data;
          }
        }
      } catch (e) {}

      const result = await stellarService.cancelIntent(intentId);
      if (result.success) {
        dispatch({
          type: 'UPDATE_INTENT',
          payload: {
            id: intentId,
            status: 'cancelled',
            cancelledAt: result.cancelledAt
          }
        });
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

  // Auto-connect and polling on start
  useEffect(() => {
    loadNetworkStats();
    if (localStorage.getItem('kpay-connected') === 'true') {
      connectWallet('auto');
    }

    const interval = setInterval(() => {
      loadNetworkStats();
      if (state.isConnected && state.user.address) {
        refreshAccountBalance();
      }
    }, 20000);

    return () => clearInterval(interval);
  }, []);

  const value = {
    state,
    dispatch,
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
