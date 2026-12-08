import { useState, useEffect } from 'react';
import stellarService from '../services/stellarService';
import { useToast } from '../contexts/ToastContext';

export const useWallet = () => {
  const toast = useToast();
  const [account, setAccount] = useState(null);
  const [balance, setBalance] = useState('0 XLM');
  const [network, setNetwork] = useState('Stellar Testnet');
  const [walletType, setWalletType] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Connect to Stellar wallet
  const connectWallet = async (preferType = 'auto') => {
    try {
      setIsLoading(true);
      const res = await stellarService.connectWallet(preferType);
      if (res.success) {
        setAccount(res.address);
        setBalance(res.balance);
        setNetwork(res.network);
        setWalletType(res.walletType);
        setIsConnected(true);
        localStorage.setItem('kpay-connected', 'true');
        return res;
      } else {
        toast.error(res.error || 'Failed to connect Stellar wallet');
        return res;
      }
    } catch (error) {
      console.error('Failed to connect Stellar wallet:', error);
      toast.error('Failed to connect wallet. Please try again.');
      return { success: false, error: error.message };
    } finally {
      setIsLoading(false);
    }
  };

  // Disconnect wallet
  const disconnectWallet = () => {
    stellarService.disconnect();
    setAccount(null);
    setBalance('0 XLM');
    setIsConnected(false);
    setWalletType(null);
    localStorage.removeItem('kpay-connected');
  };

  // Check initial connection
  useEffect(() => {
    const checkConnection = async () => {
      if (localStorage.getItem('kpay-connected') === 'true') {
        try {
          const res = await stellarService.connectWallet('auto');
          if (res.success) {
            setAccount(res.address);
            setBalance(res.balance);
            setNetwork(res.network);
            setWalletType(res.walletType);
            setIsConnected(true);
          }
        } catch (error) {
          console.error('Error restoring wallet connection:', error);
        }
      }
      setIsLoading(false);
    };

    checkConnection();
  }, []);

  return {
    account,
    balance,
    network,
    walletType,
    isConnected,
    isLoading,
    connectWallet,
    disconnectWallet,
    fundWithFriendbot: (pubKey) => stellarService.fundWithFriendbot(pubKey || account)
  };
};
